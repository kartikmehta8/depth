/**
 * @file Exit-cost checks against the hand-calculated constant-product case.
 */

import { expect, test } from "vitest";

import { computeDepth } from "@/lib/depth/compute-depth";
import { exitCostBps, exitCurveSizes } from "@/lib/depth/exit-cost";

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

test("a query at or below $100,000 keeps the standard curve", () => {
  expect(exitCurveSizes(1_000)).toEqual([
    100, 500, 1_000, 5_000, 10_000, 50_000, 100_000,
  ]);
  expect(exitCurveSizes(100_000)).toEqual(exitCurveSizes(1_000));
});

test("a larger query adds round steps and the exact size once", () => {
  expect(exitCurveSizes(250_000)).toEqual([
    100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 250_000,
  ]);
  expect(exitCurveSizes(150_000)).toEqual([
    100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 150_000,
  ]);
  expect(exitCurveSizes(1_000_000)).toEqual([
    100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 250_000, 500_000,
    1_000_000,
  ]);
});

test("the curve point at the requested size matches exitCostBps", () => {
  const sell = computeDepth(
    [{ address: "a", dexId: "raydium", reserveUsd: 2_000_000, priceUsd: 1 }],
    { sizeUsd: 250_000, side: "sell" },
  );
  const point = sell.exitCurve.find((entry) => entry.sizeUsd === 250_000);

  expect(point?.costBps).toBe(sell.exitCostBps);
  expect(sell.exitCurve.at(-1)?.sizeUsd).toBeGreaterThanOrEqual(250_000);
  expect(point?.costBps).toBeGreaterThan(
    sell.exitCurve.find((entry) => entry.sizeUsd === 100_000)?.costBps ?? 0,
  );
});

test("rejects zero, negative, NaN, and infinite sizes", () => {
  for (const size of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() => exitCostBps(200_000, size)).toThrow(RangeError);
  }
});
