/**
 * @file Exit cost for one virtual constant-product pool.
 * Buy and sell match because both sides of the virtual pool are half the reserve.
 */

/** Fee taken before the constant-product swap, in basis points. */
export const DEFAULT_FEE_BPS = 25;

/** Sizes, in USD, published for every curve through $100,000. */
export const EXIT_CURVE_SIZES_USD = [
  100, 500, 1_000, 5_000, 10_000, 50_000, 100_000,
] as const;

/** Round sizes added once the requested trade passes $100,000. */
const EXTENDED_CURVE_SIZES_USD = [250_000, 500_000, 1_000_000] as const;

const CURVE_FLOOR_USD = 100_000;

const BPS_SCALE = 10_000;
const MAX_COST_BPS = 9_999;

/**
 * Returns the round-trip cost of trading `sizeUsd` against `totalLiquidityUsd`.
 * The cost stays below 10,000 bps so a drained pool cannot report a negative output.
 *
 * @param totalLiquidityUsd Included reserve, in USD.
 * @param sizeUsd Trade size, in USD. Must be a positive finite number.
 * @returns Cost in basis points, including the default fee.
 * @throws {RangeError} When `sizeUsd` is not a positive finite number.
 */
export function exitCostBps(
  totalLiquidityUsd: number,
  sizeUsd: number,
): number {
  assertSizeUsd(sizeUsd);
  if (!Number.isFinite(totalLiquidityUsd) || totalLiquidityUsd <= 0) {
    return MAX_COST_BPS;
  }
  const fee = DEFAULT_FEE_BPS / BPS_SCALE;
  const reserveSide = totalLiquidityUsd / 2;
  const amountIn = sizeUsd * (1 - fee);
  const amountOut = (reserveSide * amountIn) / (reserveSide + amountIn);
  const rawBps = Math.round((1 - amountOut / sizeUsd) * BPS_SCALE);
  if (!Number.isFinite(rawBps)) {
    return MAX_COST_BPS;
  }
  return Math.min(MAX_COST_BPS, Math.max(0, rawBps));
}

/**
 * Builds the curve sizes for one query.
 * Queries at or below $100,000 keep the standard grid.
 * Larger queries add the round steps up to that size, then the exact size
 * when it is not already a step. The point at `sizeUsd` is priced with
 * `exitCostBps`, so the chart and the headline match.
 *
 * @param sizeUsd Requested trade size in USD.
 * @returns Sizes in ascending order, with no duplicates.
 * @throws {RangeError} When `sizeUsd` is not a positive finite number.
 */
export function exitCurveSizes(sizeUsd: number): number[] {
  assertSizeUsd(sizeUsd);
  const cover = Math.max(sizeUsd, CURVE_FLOOR_USD);
  const sizes = new Set<number>(
    [...EXIT_CURVE_SIZES_USD, ...EXTENDED_CURVE_SIZES_USD].filter(
      (size) => size <= cover,
    ),
  );
  sizes.add(sizeUsd);
  return [...sizes].sort((left, right) => left - right);
}

/**
 * Rejects a trade size the curve cannot price.
 *
 * @param sizeUsd The requested size.
 * @throws {RangeError} When the size is zero, negative, NaN, or infinite.
 */
export function assertSizeUsd(sizeUsd: number): void {
  if (!Number.isFinite(sizeUsd) || sizeUsd <= 0) {
    throw new RangeError("sizeUsd must be a positive finite number");
  }
}
