/**
 * @file Typed mock reports for the page.
 * Numbers are fixtures, not prices from the engine. loadReportPage is the
 * only swap point: delete this module's use when buildReport lands.
 */

import { EXAMPLE_MINTS } from "@/lib/example-mints";
import { edgeReports } from "@/lib/report/edge-fixtures";
import { excluded, pool, reason, report } from "@/lib/report/report-shell";

import type { DepthReport } from "@/lib/report/types";

/**
 * Returns the mock catalog keyed by mint.
 * Missing keys are unknown tokens, except the edge mints handled by the adapter.
 *
 * @returns A fresh map so a caller cannot mutate the next request's data.
 */
export function mockReports(): Map<string, DepthReport> {
  const [jup, bonk, wif, jto] = EXAMPLE_MINTS;
  if (
    jup === undefined ||
    bonk === undefined ||
    wif === undefined ||
    jto === undefined
  ) {
    return new Map();
  }
  const entries = [
    report({
      token: { mint: jup.mint, symbol: jup.symbol },
      priceUsd: 0.85,
      priceDispersionPct: 0.4,
      totalLiquidityUsd: 1_200_000_000,
      manipulationCostUsd: 12500,
      pools: [
        pool("jup-pool-orca", "Orca", 800_000_000, "clmm"),
        pool("jup-pool-raydium", "Raydium", 350_000_000),
        excluded(pool("jup-pool-thin", "Tiny Venue", 400), "LOW_RESERVE"),
      ],
      isApproximate: true,
      confidence: 0.74,
      verdict: "ok",
      organicVolumeRatio: 0.62,
      top10HolderPct: 18.5,
      reasons: [
        reason(
          "EXIT_COST_MODERATE",
          "info",
          "Selling $50,000 moves the price by under 2%.",
        ),
      ],
    }),
    report({
      token: { mint: bonk.mint, symbol: bonk.symbol },
      priceUsd: 0.00000123,
      priceDispersionPct: 3.2,
      totalLiquidityUsd: 1_200_000,
      manipulationCostUsd: 840,
      pools: [
        pool("bonk-pool-1", "Orca", 700_000),
        pool("bonk-pool-2", "Raydium", 500_000),
      ],
      confidence: 0.61,
      verdict: "caution",
      organicVolumeRatio: 0.41,
      top10HolderPct: 33,
      reasons: [
        reason(
          "THIN_BOOK",
          "medium",
          "A $50,000 trade is a large share of visible liquidity.",
        ),
      ],
    }),
    report({
      token: { mint: wif.mint, symbol: wif.symbol },
      priceUsd: 1.23,
      priceDispersionPct: 0.2,
      totalLiquidityUsd: 4_200_000,
      manipulationCostUsd: 2200,
      pools: [pool("wif-pool-1", "Orca", 4_200_000, "clmm")],
      confidence: 0.7,
      verdict: "ok",
      organicVolumeRatio: 0.55,
      top10HolderPct: 22,
      reasons: [
        reason(
          "SINGLE_POOL",
          "low",
          "Only one pool is deep enough to include.",
        ),
      ],
    }),
    report({
      token: { mint: jto.mint, symbol: jto.symbol },
      priceUsd: 2.4,
      priceDispersionPct: 8.5,
      totalLiquidityUsd: 90_000,
      manipulationCostUsd: 1500,
      pools: [
        pool("jto-pool-1", "Raydium", 70_000),
        excluded(
          pool("jto-pool-2", "Meteora", 20_000, "dlmm"),
          "PRICE_DEVIATION",
        ),
      ],
      isApproximate: true,
      confidence: 0.28,
      verdict: "avoid",
      organicVolumeRatio: 0.12,
      top10HolderPct: 71,
      reasons: [
        reason(
          "HOLDER_CONCENTRATION",
          "critical",
          "The top 10 holders control most of the supply.",
        ),
        reason(
          "PRICE_DISPERSION",
          "high",
          "Pool prices disagree by more than a few percent.",
        ),
      ],
    }),
    ...edgeReports(),
  ];
  return new Map(entries.map((entry) => [entry.token.mint, entry]));
}
