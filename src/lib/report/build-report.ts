/**
 * @file Builds a DepthReport from CoinGecko for one mint and trade size.
 */

import { enforceRateLimitForCurrentRequest } from "@/lib/http/rate-limit";
import { decodePayload } from "@/lib/attestation/layout";
import { signReport } from "@/lib/attestation/sign";
import { getPoolTrades, getTokenInfo, getTokenPools } from "@/lib/coingecko";
import { CoinGeckoError } from "@/lib/coingecko/errors";
import type { Trade } from "@/lib/coingecko/types";
import { computeDepth } from "@/lib/depth/compute-depth";
import { NoLiquidityError } from "@/lib/depth/types";
import {
  depthReportSchema,
  ReportError,
  sanitizeSymbol,
  type DepthReport,
} from "@/lib/report/types";
import { assessToken } from "@/lib/signals/assess-token";

const UPSTREAM_RETRY_SECONDS = 30;

/**
 * Builds the report for one query.
 *
 * @param input.mint Token address.
 * @param input.sizeUsd Trade size in USD.
 * @param input.side Buy or sell.
 * @param input.nowMs Clock for age and generatedAt. Defaults to the current time.
 * @param input.countRateLimit When false, this call does not use the free-surface limiter. The paid route sets it.
 * @returns A report that matches the schema.
 * @throws {ReportError} When the token is missing, has no liquidity, or CoinGecko fails.
 * @throws {RateLimitError} When the free-surface limiter rejects the call.
 */
export async function buildReport(input: {
  mint: string;
  sizeUsd: number;
  side: "buy" | "sell";
  nowMs?: number;
  countRateLimit?: boolean;
}): Promise<DepthReport> {
  const nowMs = input.nowMs ?? Date.now();
  if (input.countRateLimit !== false) {
    await enforceRateLimitForCurrentRequest();
  }
  const [poolsResult, infoResult] = await Promise.allSettled([
    getTokenPools(input.mint),
    getTokenInfo(input.mint),
  ]);
  if (poolsResult.status === "rejected") {
    throw toReportError(poolsResult.reason);
  }
  if (infoResult.status === "rejected") {
    throw toReportError(infoResult.reason);
  }
  const pools = poolsResult.value;
  const info = infoResult.value;
  let depth;
  try {
    depth = computeDepth(
      pools.map((pool) => ({
        address: pool.address,
        dexId: pool.dexId,
        reserveUsd: pool.reserveUsd,
        priceUsd: pool.tokenPriceUsd,
      })),
      { sizeUsd: input.sizeUsd, side: input.side },
    );
  } catch (error) {
    if (error instanceof NoLiquidityError) {
      throw new ReportError(422, "NO_LIQUIDITY", "No usable pool liquidity.");
    }
    throw error;
  }
  const included = [...depth.pools]
    .filter((pool) => pool.included)
    .sort((left, right) => right.reserveUsd - left.reserveUsd)
    .slice(0, 3);
  const trades = (
    await Promise.all(included.map((pool) => loadTrades(pool.address)))
  ).flat();
  const created = pools
    .map((pool) => Date.parse(pool.poolCreatedAt))
    .filter((value) => Number.isFinite(value));
  const assessment = assessToken({
    depth,
    trades,
    tokenInfo: info,
    nowMs,
    oldestPoolCreatedAtMs: created.length === 0 ? null : Math.min(...created),
    sizeUsd: input.sizeUsd,
    side: input.side,
  });
  const attestation = signReport({
    mint: input.mint,
    issuedAtSeconds: Math.trunc(nowMs / 1000),
    sizeUsd: input.sizeUsd,
    side: input.side,
    exitCostBps: depth.exitCostBps,
    manipulationCostUsd: depth.manipulationCostUsd,
    confidence: assessment.confidence,
    verdict: assessment.verdict,
  });
  const decoded = decodePayload(Buffer.from(attestation.payload, "base64"));
  if (decoded.mint !== input.mint) {
    throw new ReportError(
      503,
      "UPSTREAM_UNAVAILABLE",
      "The report could not be built.",
    );
  }
  const report = {
    version: "1" as const,
    attestation,
    token: { mint: input.mint, symbol: sanitizeSymbol(info.symbol) },
    query: { sizeUsd: input.sizeUsd, side: input.side },
    generatedAt: new Date(nowMs).toISOString(),
    priceUsd: depth.priceUsd,
    priceDispersionPct: depth.priceDispersionPct,
    totalLiquidityUsd: depth.totalLiquidityUsd,
    exitCostBps: depth.exitCostBps,
    exitCurve: depth.exitCurve,
    manipulationCostUsd: depth.manipulationCostUsd,
    pools: depth.pools,
    isApproximate: depth.isApproximate,
    confidence: assessment.confidence,
    verdict: assessment.verdict,
    organicVolumeRatio: assessment.organicVolumeRatio,
    top10HolderPct: assessment.top10HolderPct,
    reasons: assessment.reasons,
  };
  const parsed = depthReportSchema.safeParse(report);
  if (!parsed.success) {
    throw new ReportError(
      503,
      "UPSTREAM_UNAVAILABLE",
      "The report could not be built.",
    );
  }
  return parsed.data;
}

/**
 * Loads trades for one pool. A missing pool is an empty list.
 *
 * @param poolAddress The pool address.
 * @returns Trades.
 * @throws {ReportError} When CoinGecko fails for a reason other than not found.
 */
async function loadTrades(poolAddress: string): Promise<Trade[]> {
  try {
    return await getPoolTrades(poolAddress);
  } catch (error) {
    if (error instanceof CoinGeckoError && error.kind === "not_found") {
      return [];
    }
    throw toReportError(error);
  }
}

/**
 * Maps a CoinGecko failure to a report error. The upstream body is not copied.
 *
 * @param error The thrown value.
 * @returns A report error.
 */
function toReportError(error: unknown): ReportError {
  if (error instanceof ReportError) {
    return error;
  }
  if (error instanceof CoinGeckoError && error.kind === "not_found") {
    return new ReportError(404, "TOKEN_NOT_FOUND", "Token was not found.");
  }
  return new ReportError(
    503,
    "UPSTREAM_UNAVAILABLE",
    "CoinGecko is unavailable.",
    UPSTREAM_RETRY_SECONDS,
  );
}
