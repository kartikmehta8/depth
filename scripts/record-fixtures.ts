/**
 * @file Records CoinGecko fixtures for the eval set.
 * Exits 1 before creating files when COINGECKO_API_KEY is missing.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ESTABLISHED_TOKENS,
  MANIFEST_NOTE,
  MIN_COLLAPSED_TOKENS,
  type CandleRow,
  assertApiSymbol,
  collapsedReason,
  isCollapsedCandidate,
  shouldSkipExisting,
  tooFewCollapsedMessage,
} from "./fixture-rules";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const QUOTE_MINTS = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
]);

type ManifestToken = {
  mint: string;
  symbol: string;
  label: "established" | "collapsed";
  reason: string;
  recordedAt: string;
};

type Manifest = {
  note: string;
  tokens: ManifestToken[];
};

type RawClient = {
  fetchCoinGeckoRaw(
    requestPath: string,
    revalidateSeconds: number,
  ): Promise<unknown>;
};

/**
 * Reads CLI flags.
 *
 * @param argv Arguments after the script name.
 * @returns The output directory and whether existing tokens are refreshed.
 */
function readArgs(argv: readonly string[]): { outDir: string; force: boolean } {
  let outDir = path.join(ROOT, "fixtures", "coingecko");
  let force = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--force") {
      force = true;
      continue;
    }
    if (arg === "--out") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("Missing value for --out");
      }
      outDir = path.resolve(value);
      index += 1;
    }
  }
  return { outDir, force };
}

/**
 * Returns an object when the value is a plain object.
 *
 * @param value Any JSON value.
 * @returns The object, or undefined.
 */
function asObject(value: unknown): Record<string, unknown> | undefined {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

/**
 * Reads the pool list from a pools payload.
 *
 * @param payload The raw pools response.
 * @returns Pool objects, or an empty list.
 */
function poolRows(payload: unknown): Record<string, unknown>[] {
  const data = asObject(payload)?.data;
  if (!Array.isArray(data)) {
    return [];
  }
  return data.flatMap((row) => {
    const record = asObject(row);
    return record === undefined ? [] : [record];
  });
}

/**
 * Reads a pool reserve in USD.
 *
 * @param pool A raw pool object.
 * @returns The reserve, or 0 when it is missing.
 */
function reserveUsd(pool: Record<string, unknown>): number {
  const attributes = asObject(pool.attributes);
  const value = Number(attributes?.reserve_in_usd);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Reads a relationship address, without the solana_ prefix.
 *
 * @param pool A raw pool object.
 * @param side `base_token` or `quote_token`.
 * @returns The address, or an empty string.
 */
function relatedAddress(pool: Record<string, unknown>, side: string): string {
  const relationships = asObject(pool.relationships);
  const relation = asObject(relationships?.[side]);
  const data = asObject(relation?.data);
  const id = data?.id;
  if (typeof id !== "string") {
    return "";
  }
  return id.startsWith("solana_") ? id.slice("solana_".length) : id;
}

/**
 * Reads the symbol from a token info payload.
 *
 * @param payload The raw info response.
 * @returns The symbol, or an empty string.
 */
function infoSymbol(payload: unknown): string {
  const data = asObject(asObject(payload)?.data);
  const attributes = asObject(data?.attributes);
  return typeof attributes?.symbol === "string" ? attributes.symbol : "";
}

/**
 * Reads hourly candles from an OHLCV payload.
 *
 * @param payload The raw OHLCV response.
 * @returns Candles of six numbers. Other rows are dropped.
 */
function candlesOf(payload: unknown): CandleRow[] {
  const data = asObject(asObject(payload)?.data);
  const attributes = asObject(data?.attributes);
  const list = attributes?.ohlcv_list;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.flatMap((row) => {
    if (!Array.isArray(row) || row.length < 6) {
      return [];
    }
    const numbers = row.slice(0, 6).map((value) => Number(value));
    if (numbers.some((value) => !Number.isFinite(value))) {
      return [];
    }
    return [numbers as unknown as CandleRow];
  });
}

/**
 * Writes one JSON file.
 *
 * @param file The destination.
 * @param value The raw response.
 */
async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

/**
 * Reports whether a file exists.
 *
 * @param file The path.
 * @returns True when the file is present.
 */
async function fileExists(file: string): Promise<boolean> {
  try {
    await readFile(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Records pools, info, top-three trades, and the top pool's hourly candles.
 *
 * @param client The CoinGecko raw client.
 * @param outDir The fixture root.
 * @param mint The token address.
 * @param expectedSymbol The symbol the info payload must have.
 * @param recordedAt The manifest timestamp.
 * @param label The eval label.
 * @param reason The manifest reason.
 * @returns The manifest row.
 */
async function recordToken(
  client: RawClient,
  outDir: string,
  mint: string,
  expectedSymbol: string,
  recordedAt: string,
  label: ManifestToken["label"],
  reason: string,
): Promise<ManifestToken> {
  const pools = await client.fetchCoinGeckoRaw(
    `/onchain/networks/solana/tokens/${mint}/pools?include=dex,base_token,quote_token`,
    60,
  );
  const info = await client.fetchCoinGeckoRaw(
    `/onchain/networks/solana/tokens/${mint}/info`,
    3_600,
  );
  assertApiSymbol(mint, expectedSymbol, infoSymbol(info));
  const ranked = [...poolRows(pools)].sort(
    (left, right) => reserveUsd(right) - reserveUsd(left),
  );
  const dir = path.join(outDir, mint);
  await writeJson(path.join(dir, "pools.json"), pools);
  await writeJson(path.join(dir, "info.json"), info);
  for (const pool of ranked.slice(0, 3)) {
    const poolAddress = asObject(pool.attributes)?.address;
    if (typeof poolAddress !== "string") {
      continue;
    }
    let trades: unknown = { data: [] };
    try {
      trades = await client.fetchCoinGeckoRaw(
        `/onchain/networks/solana/pools/${poolAddress}/trades`,
        60,
      );
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes("not_found")) {
        throw error;
      }
    }
    await writeJson(path.join(dir, `trades-${poolAddress}.json`), trades);
  }
  const topAddress = asObject(ranked[0]?.attributes)?.address;
  if (typeof topAddress === "string") {
    const ohlcv = await client.fetchCoinGeckoRaw(
      `/onchain/networks/solana/pools/${topAddress}/ohlcv/hour?limit=100`,
      3_600,
    );
    await writeJson(path.join(dir, `ohlcv-${topAddress}.json`), ohlcv);
  }
  return { mint, symbol: expectedSymbol, label, reason, recordedAt };
}

/**
 * Loads collapsed candidates from new pools, trending pools, and the override file.
 *
 * @param client The CoinGecko raw client.
 * @returns Mints that match the drawdown rule, with their measured drop.
 */
async function findCollapsed(
  client: RawClient,
): Promise<{ mint: string; symbol: string; drop: number }[]> {
  const seen = new Set<string>(ESTABLISHED_TOKENS.map((token) => token.mint));
  const pools: Record<string, unknown>[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const body = await client.fetchCoinGeckoRaw(
      `/onchain/networks/solana/new_pools?page=${page}`,
      60,
    );
    pools.push(...poolRows(body));
  }
  const trending = await client.fetchCoinGeckoRaw(
    "/onchain/networks/solana/trending_pools",
    60,
  );
  pools.push(...poolRows(trending));
  const overridePath = path.join(ROOT, "scripts", "fixture-candidates.json");
  const override = JSON.parse(await readFile(overridePath, "utf8")) as unknown;
  if (Array.isArray(override)) {
    for (const mint of override) {
      if (typeof mint === "string") {
        seen.delete(mint);
        pools.push({
          attributes: { address: "", reserve_in_usd: "1000" },
          relationships: {
            base_token: { data: { id: `solana_${mint}` } },
            quote_token: { data: { id: `solana_${[...QUOTE_MINTS][0]}` } },
          },
        });
      }
    }
  }
  const picked: { mint: string; symbol: string; drop: number }[] = [];
  for (const pool of pools) {
    if (picked.length >= MIN_COLLAPSED_TOKENS) {
      break;
    }
    const base = relatedAddress(pool, "base_token");
    const quote = relatedAddress(pool, "quote_token");
    const mint = QUOTE_MINTS.has(base) ? quote : base;
    if (mint === "" || seen.has(mint) || QUOTE_MINTS.has(mint)) {
      continue;
    }
    seen.add(mint);
    const tokenPools = await client.fetchCoinGeckoRaw(
      `/onchain/networks/solana/tokens/${mint}/pools?include=dex,base_token,quote_token`,
      60,
    );
    const ranked = [...poolRows(tokenPools)].sort(
      (left, right) => reserveUsd(right) - reserveUsd(left),
    );
    const top = ranked[0];
    const topAddress =
      top === undefined ? undefined : asObject(top.attributes)?.address;
    if (top === undefined || typeof topAddress !== "string") {
      continue;
    }
    const ohlcv = await client.fetchCoinGeckoRaw(
      `/onchain/networks/solana/pools/${topAddress}/ohlcv/hour?limit=100`,
      3_600,
    );
    const candles = candlesOf(ohlcv);
    if (!isCollapsedCandidate(reserveUsd(top), candles)) {
      continue;
    }
    const info = await client.fetchCoinGeckoRaw(
      `/onchain/networks/solana/tokens/${mint}/info`,
      3_600,
    );
    const sorted = [...candles].sort((left, right) => left[0] - right[0]);
    const maxHigh = Math.max(...sorted.map((candle) => candle[2]));
    const latestClose = sorted[sorted.length - 1]?.[4] ?? 0;
    const drop = ((maxHigh - latestClose) / maxHigh) * 100;
    picked.push({ mint, symbol: infoSymbol(info), drop });
  }
  return picked;
}

/**
 * Records the eval fixtures.
 *
 * @param argv CLI arguments.
 * @returns The process exit code.
 */
export async function recordFixtures(argv: readonly string[]): Promise<number> {
  const key = process.env.COINGECKO_API_KEY?.trim() ?? "";
  if (key === "") {
    console.error("Missing environment variable COINGECKO_API_KEY");
    return 1;
  }
  const { outDir, force } = readArgs(argv);
  const client = (await import("../src/lib/coingecko/client")) as RawClient;
  const recordedAt = new Date().toISOString();
  const manifestPath = path.join(outDir, "manifest.json");
  const existing = (await fileExists(manifestPath))
    ? (JSON.parse(await readFile(manifestPath, "utf8")) as Manifest)
    : { note: MANIFEST_NOTE, tokens: [] };
  const tokens = existing.tokens.filter((token) => token.label !== undefined);
  for (const token of ESTABLISHED_TOKENS) {
    const poolsFile = path.join(outDir, token.mint, "pools.json");
    if (shouldSkipExisting(await fileExists(poolsFile), force)) {
      continue;
    }
    const row = await recordToken(
      client,
      outDir,
      token.mint,
      token.apiSymbol,
      recordedAt,
      "established",
      "Established Solana token in the eval set.",
    );
    const without = tokens.filter((item) => item.mint !== token.mint);
    without.push(row);
    tokens.length = 0;
    tokens.push(...without);
  }
  const collapsed = await findCollapsed(client);
  if (collapsed.length < MIN_COLLAPSED_TOKENS) {
    console.error(tooFewCollapsedMessage(collapsed.length));
    return 1;
  }
  for (const token of collapsed) {
    const poolsFile = path.join(outDir, token.mint, "pools.json");
    if (shouldSkipExisting(await fileExists(poolsFile), force)) {
      continue;
    }
    const row = await recordToken(
      client,
      outDir,
      token.mint,
      token.symbol,
      recordedAt,
      "collapsed",
      collapsedReason(token.drop),
    );
    const without = tokens.filter((item) => item.mint !== token.mint);
    without.push(row);
    tokens.length = 0;
    tokens.push(...without);
  }
  await writeJson(manifestPath, { note: MANIFEST_NOTE, tokens });
  return 0;
}

const isDirect =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  recordFixtures(process.argv.slice(2))
    .then((code) => {
      process.exit(code);
    })
    .catch((error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Fixture recording failed";
      console.error(message);
      process.exit(1);
    });
}
