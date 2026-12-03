/**
 * @file Capital required to move the aggregate price by 10%.
 */

import { DEFAULT_FEE_BPS } from "@/lib/depth/exit-cost";

/** Target price move, in percent. */
export const MANIPULATION_MOVE_PCT = 10;

/**
 * Returns the USD that lifts the virtual pool's price by 10%.
 * The fee is paid on the way in, so the figure is a bit above the no-fee amount.
 *
 * @param totalLiquidityUsd Included reserve, in USD.
 * @returns Capital in USD. Zero when there is no reserve.
 */
export function manipulationCostUsd(totalLiquidityUsd: number): number {
  if (!Number.isFinite(totalLiquidityUsd) || totalLiquidityUsd <= 0) {
    return 0;
  }
  const reserveSide = totalLiquidityUsd / 2;
  const fee = DEFAULT_FEE_BPS / 10_000;
  const move = Math.sqrt(1 + MANIPULATION_MOVE_PCT / 100) - 1;
  return (reserveSide * move) / (1 - fee);
}
