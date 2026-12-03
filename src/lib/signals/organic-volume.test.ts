/**
 * @file Organic-volume checks for wash, missing trades, and one-sided wallets.
 */

import { expect, test } from "vitest";

import type { Trade } from "@/lib/coingecko/types";
import { organicVolumeRatio } from "@/lib/signals/organic-volume";

/**
 * Builds a trade.
 *
 * @param overrides Fields that differ from a plain buy.
 * @returns A trade.
 */
function trade(overrides: Partial<Trade> = {}): Trade {
  return {
    kind: "buy",
    volumeUsd: 10,
    txFromAddress: "wallet-a",
    blockTimestamp: "2026-01-01T00:00:00Z",
    isAnomalous: false,
    ...overrides,
  };
}

test("returns null when there are no trades", () => {
  expect(organicVolumeRatio([])).toBeNull();
});

test("treats a window of only anomalous trades as no trades", () => {
  expect(organicVolumeRatio([trade({ isAnomalous: true })])).toBeNull();
});

test("a wallet with only buys adds no matched volume", () => {
  expect(
    organicVolumeRatio([trade({ volumeUsd: 40 }), trade({ volumeUsd: 10 })]),
  ).toBe(1);
});

test("matched buy and sell volume lowers the organic ratio", () => {
  const ratio = organicVolumeRatio([
    trade({ kind: "buy", volumeUsd: 50 }),
    trade({ kind: "sell", volumeUsd: 50 }),
  ]);

  expect(ratio).toBe(0);
});
