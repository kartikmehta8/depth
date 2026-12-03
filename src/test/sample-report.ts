/**
 * @file A DepthReport factory for component tests.
 * Fields the test does not care about use fixed stand-ins.
 */

import type { DepthReport, ReportPool } from "@/lib/report/types";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

/**
 * Builds one pool row.
 *
 * @param patch Fields that differ from the included Orca row.
 * @returns A pool.
 */
export function samplePool(patch: Partial<ReportPool> = {}): ReportPool {
  return {
    address: "pool-1",
    dexId: "Orca",
    model: "clmm",
    reserveUsd: 1_000,
    included: true,
    ...patch,
  };
}

/**
 * Builds a report a component can render without the network.
 *
 * @param patch Nested fields are replaced as a whole when provided.
 * @returns A schema-shaped report.
 */
export function sampleReport(
  patch: Partial<Omit<DepthReport, "token" | "query">> & {
    token?: Partial<DepthReport["token"]>;
    query?: Partial<DepthReport["query"]>;
  } = {},
): DepthReport {
  const { token, query, ...rest } = patch;
  return {
    version: "1",
    token: { mint: MINT, symbol: "JUP", ...token },
    query: { sizeUsd: 1_000, side: "sell", ...query },
    generatedAt: "2026-12-03T18:00:00.000Z",
    priceUsd: 0.85,
    priceDispersionPct: 0.4,
    totalLiquidityUsd: 1_000,
    exitCostBps: 186,
    exitCurve: [
      { sizeUsd: 100, costBps: 12 },
      { sizeUsd: 100_000, costBps: 260 },
    ],
    manipulationCostUsd: 12_500,
    pools: [samplePool()],
    isApproximate: false,
    confidence: 74,
    verdict: "ok",
    organicVolumeRatio: 0.62,
    top10HolderPct: 18.5,
    reasons: [],
    attestation: {
      layout: "depth-v1",
      payload: "payload",
      signature: "signature",
      signer: MINT,
      issuedAt: "2026-12-03T18:00:00.000Z",
    },
    ...rest,
  };
}
