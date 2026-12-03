/**
 * @file CoinGecko Pro onchain client.
 * Retries outages, times out each attempt, and never puts the API key in the URL or a log line.
 */

import "server-only";

import { isAddress } from "@solana/kit";

import { retryClock } from "@/lib/coingecko/clock";
import { CoinGeckoError } from "@/lib/coingecko/errors";
import {
  parseOhlcv,
  parsePools,
  parseTokenInfo,
  parseTrades,
} from "@/lib/coingecko/schemas";
import type {
  OhlcvCandle,
  OhlcvTimeframe,
  Pool,
  TokenInfo,
  Trade,
} from "@/lib/coingecko/types";
import { getCoinGeckoEnv } from "@/lib/env";
import { log } from "@/lib/log";

const BASE_URL = "https://pro-api.coingecko.com/api/v3";
const MAX_ATTEMPTS = 3;
const BACKOFF_BASE_MS = 250;
const MAX_RETRY_AFTER_MS = 5_000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_CHARS = 2_000_000;
const POOLS_REVALIDATE_SECONDS = 60;
const TRADES_REVALIDATE_SECONDS = 60;
const INFO_REVALIDATE_SECONDS = 3_600;
const OHLCV_REVALIDATE_SECONDS = 3_600;
const PLAN_RESTRICTED_CODE = 10_005;
const TIMEFRAMES = new Set<OhlcvTimeframe>(["minute", "hour", "day"]);
const MAX_OHLCV_LIMIT = 1_000;

type ReadResult =
  | { kind: "json"; value: unknown }
  | { kind: "empty" }
  | { kind: "unreadable" }
  | { kind: "too_large" };

/**
 * Rejects a mint or pool address before any network call.
 *
 * @param value The address to check.
 * @param label Which argument failed, used in the error.
 * @throws {Error} When the value is not a base58 32-byte Solana address.
 * The message does not include the value.
 */
function assertSolanaAddress(value: string, label: "mint" | "pool"): void {
  if (!isAddress(value)) {
    throw new Error(`Invalid Solana address for ${label}`);
  }
}

/**
 * Rejects a path that could escape the onchain API or carry a secret.
 *
 * @param path A path beginning with `/onchain/networks/solana/`.
 * @throws {Error} When the path is absolute, relative, or not onchain Solana.
 */
function assertOnchainPath(path: string): void {
  if (
    !path.startsWith("/onchain/networks/solana/") ||
    path.includes("://") ||
    path.includes("..") ||
    path.includes("\\") ||
    path.includes("@")
  ) {
    throw new Error("Invalid CoinGecko path");
  }
}

/**
 * Reads a Retry-After delay, capped at 5 seconds.
 *
 * @param response The upstream response.
 * @returns Milliseconds to wait, or undefined when the header is absent or not a delay.
 */
function retryAfterMs(response: Response): number | undefined {
  const header = response.headers.get("retry-after");
  if (header === null) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1_000, MAX_RETRY_AFTER_MS);
  }
  const dateMs = Date.parse(header);
  if (Number.isNaN(dateMs)) {
    return undefined;
  }
  return Math.min(Math.max(0, dateMs - Date.now()), MAX_RETRY_AFTER_MS);
}

/**
 * Reads the CoinGecko plan-restriction code when the body has one.
 *
 * @param value A JSON body.
 * @returns The numeric error code, or undefined.
 */
function errorCode(value: unknown): number | undefined {
  if (value === null || typeof value !== "object") {
    return undefined;
  }
  const status = (value as { status?: unknown }).status;
  if (status === null || typeof status !== "object") {
    return undefined;
  }
  const code = (status as { error_code?: unknown }).error_code;
  return typeof code === "number" ? code : undefined;
}

/**
 * Reads a response body without keeping an oversized payload.
 *
 * @param response The upstream response.
 * @returns A small classification of the body. The raw text is not returned.
 */
async function readBody(response: Response): Promise<ReadResult> {
  const text = await response.text();
  if (text.length > MAX_RESPONSE_CHARS) {
    return { kind: "too_large" };
  }
  if (text.trim() === "") {
    return { kind: "empty" };
  }
  try {
    return { kind: "json", value: JSON.parse(text) as unknown };
  } catch {
    return { kind: "unreadable" };
  }
}

/**
 * Turns an HTTP result into JSON or a typed error.
 *
 * @param response The upstream response.
 * @param body The classified body.
 * @param endpoint The path named in errors.
 * @returns The JSON value for a successful response.
 * @throws {CoinGeckoError} For not found, plan limits, outages, and bad bodies.
 */
function classify(
  response: Response,
  body: ReadResult,
  endpoint: string,
): unknown {
  const delay = retryAfterMs(response);
  if (body.kind === "too_large") {
    throw new CoinGeckoError("invalid_response", endpoint, {
      retryable: false,
    });
  }
  if (body.kind === "json" && errorCode(body.value) === PLAN_RESTRICTED_CODE) {
    throw new CoinGeckoError("plan_restricted", endpoint, { retryable: false });
  }
  if (response.status === 404) {
    throw new CoinGeckoError("not_found", endpoint, { retryable: false });
  }
  if (response.status === 429) {
    throw new CoinGeckoError("rate_limited", endpoint, { retryAfterMs: delay });
  }
  if (response.status >= 500) {
    throw new CoinGeckoError("unavailable", endpoint, { retryAfterMs: delay });
  }
  if (!response.ok || body.kind !== "json") {
    throw new CoinGeckoError(
      body.kind === "json" ? "unavailable" : "invalid_response",
      endpoint,
      {
        retryable: false,
      },
    );
  }
  return body.value;
}

/**
 * Full-jitter delay after a failed attempt. The first retry is based on 250ms.
 *
 * @param attempt The attempt that just failed, starting at 1.
 * @returns Milliseconds to wait.
 */
function backoffMs(attempt: number): number {
  return retryClock.random() * BACKOFF_BASE_MS * 2 ** (attempt - 1);
}

/**
 * Fetches one CoinGecko path with retries.
 * 429, 5xx, timeouts, and network errors are retried up to 3 attempts.
 * 404 and plan error 10005 are not retried.
 *
 * @param path The path and query, under `/onchain/networks/solana/`.
 * @param revalidateSeconds The Next.js fetch cache lifetime.
 * @returns The JSON body.
 * @throws {CoinGeckoError} When the call fails or the body is not JSON.
 * @throws {Error} When the path is not an onchain Solana path.
 */
export async function fetchCoinGeckoRaw(
  path: string,
  revalidateSeconds: number,
): Promise<unknown> {
  assertOnchainPath(path);
  const endpoint = path.split("?")[0] ?? path;
  const apiKey = getCoinGeckoEnv().apiKey;
  let lastError = new CoinGeckoError("unavailable", endpoint);

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${BASE_URL}${path}`, {
        headers: {
          accept: "application/json",
          "x-cg-pro-api-key": apiKey,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: revalidateSeconds },
      });
      const body = await readBody(response);
      return classify(response, body, endpoint);
    } catch (error) {
      const typed =
        error instanceof CoinGeckoError
          ? error
          : new CoinGeckoError("unavailable", endpoint);
      lastError = typed;
      if (!typed.retryable || attempt === MAX_ATTEMPTS) {
        log("warn", "CoinGecko request failed", { endpoint, kind: typed.kind });
        throw typed;
      }
      await retryClock.wait(typed.retryAfterMs ?? backoffMs(attempt));
    }
  }

  throw lastError;
}

/**
 * Returns the first page of pools for a mint, at most 20.
 *
 * @param mint The Solana token address.
 * @returns Typed pools. An empty page is an empty array.
 * @throws {Error} When `mint` is not a Solana address. No request is sent.
 * @throws {CoinGeckoError} When CoinGecko fails or the body is invalid.
 */
export async function getTokenPools(mint: string): Promise<Pool[]> {
  assertSolanaAddress(mint, "mint");
  const path = `/onchain/networks/solana/tokens/${mint}/pools?include=dex,base_token,quote_token`;
  const endpoint = `/onchain/networks/solana/tokens/${mint}/pools`;
  const payload = await fetchCoinGeckoRaw(path, POOLS_REVALIDATE_SECONDS);
  return parsePools(payload, mint, endpoint);
}

/**
 * Returns recent trades for a pool.
 *
 * @param poolAddress The pool address.
 * @returns Typed trades from the last 24 hours, as CoinGecko pages them.
 * @throws {Error} When `poolAddress` is not a Solana address. No request is sent.
 * @throws {CoinGeckoError} When CoinGecko fails or the body is invalid.
 */
export async function getPoolTrades(poolAddress: string): Promise<Trade[]> {
  assertSolanaAddress(poolAddress, "pool");
  const endpoint = `/onchain/networks/solana/pools/${poolAddress}/trades`;
  const payload = await fetchCoinGeckoRaw(endpoint, TRADES_REVALIDATE_SECONDS);
  return parseTrades(payload, endpoint);
}

/**
 * Returns token metadata, holder bands, and authority flags.
 *
 * @param mint The Solana token address.
 * @returns Typed token info.
 * @throws {Error} When `mint` is not a Solana address. No request is sent.
 * @throws {CoinGeckoError} When CoinGecko fails or the body is invalid.
 */
export async function getTokenInfo(mint: string): Promise<TokenInfo> {
  assertSolanaAddress(mint, "mint");
  const endpoint = `/onchain/networks/solana/tokens/${mint}/info`;
  const payload = await fetchCoinGeckoRaw(endpoint, INFO_REVALIDATE_SECONDS);
  return parseTokenInfo(payload, endpoint);
}

/**
 * Returns OHLCV candles for a pool.
 *
 * @param poolAddress The pool address.
 * @param options.timeframe `minute`, `hour`, or `day`.
 * @param options.limit How many candles to ask for, from 1 to 1000.
 * @returns Typed candles.
 * @throws {Error} When the address, timeframe, or limit is invalid. No request is sent.
 * @throws {CoinGeckoError} When CoinGecko fails or the body is invalid.
 */
export async function getPoolOhlcv(
  poolAddress: string,
  options: { timeframe: OhlcvTimeframe; limit: number },
): Promise<OhlcvCandle[]> {
  assertSolanaAddress(poolAddress, "pool");
  if (!TIMEFRAMES.has(options.timeframe)) {
    throw new Error("Invalid OHLCV timeframe");
  }
  if (
    !Number.isInteger(options.limit) ||
    options.limit < 1 ||
    options.limit > MAX_OHLCV_LIMIT
  ) {
    throw new Error("Invalid OHLCV limit");
  }
  const endpoint = `/onchain/networks/solana/pools/${poolAddress}/ohlcv/${options.timeframe}`;
  const payload = await fetchCoinGeckoRaw(
    `${endpoint}?limit=${options.limit}`,
    OHLCV_REVALIDATE_SECONDS,
  );
  return parseOhlcv(payload, endpoint);
}
