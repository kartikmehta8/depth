/**
 * @file Organic volume from recent trades.
 * Matched buy and sell volume on the same wallet is treated as wash.
 */

import type { Trade } from "@/lib/coingecko/types";

/**
 * Returns the share of volume that is not matched buy/sell wash.
 * Anomalous trades are dropped first. No remaining trades returns null.
 *
 * @param trades Trades for the pools under review.
 * @returns A ratio from 0 to 1, or null when there is no usable trade.
 */
export function organicVolumeRatio(trades: readonly Trade[]): number | null {
  const usable = trades.filter(
    (trade) =>
      trade.isAnomalous !== true &&
      Number.isFinite(trade.volumeUsd) &&
      trade.volumeUsd > 0,
  );
  if (usable.length === 0) {
    return null;
  }
  const totals = new Map<string, { buyUsd: number; sellUsd: number }>();
  let volumeUsd = 0;
  for (const trade of usable) {
    volumeUsd += trade.volumeUsd;
    const current = totals.get(trade.txFromAddress) ?? {
      buyUsd: 0,
      sellUsd: 0,
    };
    if (trade.kind === "buy") {
      current.buyUsd += trade.volumeUsd;
    } else {
      current.sellUsd += trade.volumeUsd;
    }
    totals.set(trade.txFromAddress, current);
  }
  let matchedUsd = 0;
  for (const wallet of totals.values()) {
    matchedUsd += 2 * Math.min(wallet.buyUsd, wallet.sellUsd);
  }
  return 1 - matchedUsd / volumeUsd;
}
