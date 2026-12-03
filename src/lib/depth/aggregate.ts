/**
 * @file Filters pools and builds the reserve-weighted price.
 * Pools under $500, or more than 5% from the median, stay in the result as excluded.
 */

import { modelFor } from "@/lib/depth/pool-models";
import type { DepthPoolInput, DepthPoolResult } from "@/lib/depth/types";

/** Pools smaller than this are noise and are excluded. */
export const MIN_POOL_RESERVE_USD = 500;

/** Pools farther than this from the median price are excluded. */
export const MAX_PRICE_DEVIATION_PCT = 5;

type PricedPool = DepthPoolInput & { index: number };

/**
 * Reports whether a reserve can be used as liquidity.
 *
 * @param reserveUsd The pool reserve.
 * @returns True when the reserve is a positive finite number.
 */
function isUsableReserve(reserveUsd: number): boolean {
  return Number.isFinite(reserveUsd) && reserveUsd > 0;
}

/**
 * Reports whether a price can be used in the median.
 *
 * @param priceUsd The pool price.
 * @returns True when the price is a positive finite number.
 */
function isUsablePrice(priceUsd: number): boolean {
  return Number.isFinite(priceUsd) && priceUsd > 0;
}

/**
 * Reserve-weighted median. Pools are sorted by price, then the price where
 * cumulative reserve first reaches half the total is the median.
 *
 * @param pools Pools that already passed the reserve filter.
 * @returns The median price.
 */
export function weightedMedianPrice(
  pools: readonly { priceUsd: number; reserveUsd: number }[],
): number {
  const sorted = [...pools].sort(
    (left, right) => left.priceUsd - right.priceUsd,
  );
  const total = sorted.reduce((sum, pool) => sum + pool.reserveUsd, 0);
  const half = total / 2;
  let cumulative = 0;
  for (const pool of sorted) {
    cumulative += pool.reserveUsd;
    if (cumulative >= half) {
      return pool.priceUsd;
    }
  }
  return sorted[sorted.length - 1]?.priceUsd ?? 0;
}

/**
 * Splits pools into included and excluded.
 * The median used for the price filter ignores pools that are already too small
 * or not finite, then the included set gets a fresh median.
 *
 * @param pools Raw pools from the client.
 * @returns Per-pool decisions in input order, the included pools, and the final median.
 */
export function selectPools(pools: readonly DepthPoolInput[]): {
  results: DepthPoolResult[];
  included: PricedPool[];
  priceUsd: number;
} {
  const priced: PricedPool[] = [];
  const results: DepthPoolResult[] = pools.map((pool, index) => {
    const { model } = modelFor(pool.dexId);
    const base = {
      address: pool.address,
      dexId: pool.dexId,
      model,
      reserveUsd: pool.reserveUsd,
    };
    if (!isUsableReserve(pool.reserveUsd) || !isUsablePrice(pool.priceUsd)) {
      return {
        ...base,
        included: false,
        excludedReason: "INVALID_RESERVE" as const,
      };
    }
    if (pool.reserveUsd < MIN_POOL_RESERVE_USD) {
      return {
        ...base,
        included: false,
        excludedReason: "LOW_RESERVE" as const,
      };
    }
    priced.push({ ...pool, index });
    return { ...base, included: true };
  });

  if (priced.length === 0) {
    return { results, included: [], priceUsd: 0 };
  }

  const screeningMedian = weightedMedianPrice(priced);
  const included = priced.filter((pool) => {
    const deviationPct =
      (Math.abs(pool.priceUsd - screeningMedian) / screeningMedian) * 100;
    if (deviationPct > MAX_PRICE_DEVIATION_PCT) {
      results[pool.index] = {
        address: pool.address,
        dexId: pool.dexId,
        model: modelFor(pool.dexId).model,
        reserveUsd: pool.reserveUsd,
        included: false,
        excludedReason: "PRICE_DEVIATION",
      };
      return false;
    }
    return true;
  });
  const priceUsd = included.length === 0 ? 0 : weightedMedianPrice(included);
  return { results, included, priceUsd };
}
