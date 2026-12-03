/**
 * @file Builds a DepthResult from pool reserves.
 * Included constant-product pools at the same price behave like one pool
 * with the reserves added, so the engine prices that virtual pool.
 * Concentrated pools use the reported reserve as if it were full range.
 * That overstates cost near the price, which is the safe direction.
 */

import { selectPools } from "@/lib/depth/aggregate";
import {
  assertSizeUsd,
  exitCostBps,
  exitCurveSizes,
} from "@/lib/depth/exit-cost";
import { manipulationCostUsd } from "@/lib/depth/manipulation";
import { modelFor } from "@/lib/depth/pool-models";
import {
  NoLiquidityError,
  type DepthPoolInput,
  type DepthResult,
  type TradeSide,
} from "@/lib/depth/types";

/**
 * Prices a sized trade across every usable pool.
 *
 * @param pools Pools for one mint. Each price is that mint's USD price.
 * @param query.sizeUsd Trade size in USD.
 * @param query.side `buy` or `sell`. Both sides use the same curve: the virtual pool is balanced, so a USD buy and a USD sell have the same impact.
 * @returns Costs, the curve, and which pools were included.
 * @throws {RangeError} When `sizeUsd` is not a positive finite number, or `side` is not buy or sell.
 * @throws {NoLiquidityError} When no pool survives the filters.
 */
export function computeDepth(
  pools: readonly DepthPoolInput[],
  query: { sizeUsd: number; side: TradeSide },
): DepthResult {
  assertSizeUsd(query.sizeUsd);
  if (query.side !== "buy" && query.side !== "sell") {
    throw new RangeError("side must be buy or sell");
  }
  const selected = selectPools(pools);
  if (selected.included.length === 0) {
    throw new NoLiquidityError();
  }
  const totalLiquidityUsd = selected.included.reduce(
    (sum, pool) => sum + pool.reserveUsd,
    0,
  );
  const exitCurve = exitCurveSizes(query.sizeUsd).map((sizeUsd) => ({
    sizeUsd,
    costBps: exitCostBps(totalLiquidityUsd, sizeUsd),
  }));
  const priceUsd = selected.priceUsd;
  const priceDispersionPct = selected.included.reduce((max, pool) => {
    const deviation = (Math.abs(pool.priceUsd - priceUsd) / priceUsd) * 100;
    return Math.max(max, deviation);
  }, 0);
  const isApproximate = selected.included.some(
    (pool) => modelFor(pool.dexId).approximate,
  );
  return {
    priceUsd,
    priceDispersionPct,
    totalLiquidityUsd,
    exitCostBps: exitCostBps(totalLiquidityUsd, query.sizeUsd),
    exitCurve,
    manipulationCostUsd: manipulationCostUsd(totalLiquidityUsd),
    pools: selected.results,
    isApproximate,
  };
}
