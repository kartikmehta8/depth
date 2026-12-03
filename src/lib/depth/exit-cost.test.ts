/**
 * @file Exit-cost checks against the hand-calculated constant-product case.
 */

import { expect, test } from "vitest";

import { computeDepth } from "@/lib/depth/compute-depth";
import { exitCostBps } from "@/lib/depth/exit-cost";

test("selling $10,000 against $200,000 of reserve costs 930 bps", () => {
  expect(exitCostBps(200_000, 10_000)).toBe(930);
});

test("buy and sell share the cost because the virtual pool is symmetric", () => {
  const pool = [
    { address: "a", dexId: "raydium", reserveUsd: 200_000, priceUsd: 1 },
  ];
  const sell = computeDepth(pool, { sizeUsd: 10_000, side: "sell" });
  const buy = computeDepth(pool, { sizeUsd: 10_000, side: "buy" });

  expect(buy.exitCostBps).toBe(sell.exitCostBps);
});

test("a size far above the pool stays finite and below 10,000 bps", () => {
  const cost = exitCostBps(200_000, 1_000_000_000);
  expect(Number.isFinite(cost)).toBe(true);
  expect(cost).toBeLessThan(10_000);
  expect(cost).toBeGreaterThan(930);
});

test("rejects zero, negative, NaN, and infinite sizes", () => {
  for (const size of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() => exitCostBps(200_000, size)).toThrow(RangeError);
  }
});
