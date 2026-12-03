/**
 * @file Filtering, median, and the two-pools-equal-one case.
 */

import { expect, test } from "vitest";

import { computeDepth } from "@/lib/depth/compute-depth";
import { NoLiquidityError, type DepthPoolInput } from "@/lib/depth/types";

/**
 * Builds a constant-product pool input.
 *
 * @param address Pool address.
 * @param reserveUsd Reserve in USD.
 * @param priceUsd Mint price.
 * @param dexId Dex id. Defaults to Raydium constant-product.
 * @returns A pool input.
 */
function pool(
  address: string,
  reserveUsd: number,
  priceUsd: number,
  dexId = "raydium",
): DepthPoolInput {
  return { address, dexId, reserveUsd, priceUsd };
}

test("two $100,000 pools cost the same to exit as one $200,000 pool", () => {
  const one = computeDepth([pool("a", 200_000, 1)], {
    sizeUsd: 10_000,
    side: "sell",
  });
  const two = computeDepth([pool("a", 100_000, 1), pool("b", 100_000, 1)], {
    sizeUsd: 10_000,
    side: "sell",
  });

  expect(two.exitCostBps).toBe(one.exitCostBps);
  expect(two.exitCostBps).toBe(930);
  expect(two.totalLiquidityUsd).toBe(200_000);
});

test("drops pools under $500 and pools more than 5% from the median", () => {
  const result = computeDepth(
    [
      pool("main", 200_000, 1),
      pool("dust", 100, 1),
      pool("outlier", 10_000, 3),
    ],
    { sizeUsd: 1_000, side: "sell" },
  );

  expect(
    result.pools.find((item) => item.address === "dust")?.excludedReason,
  ).toBe("LOW_RESERVE");
  expect(
    result.pools.find((item) => item.address === "outlier")?.excludedReason,
  ).toBe("PRICE_DEVIATION");
  expect(result.priceUsd).toBe(1);
  expect(result.totalLiquidityUsd).toBe(200_000);
});

test("a single pool uses its own price and has no dispersion", () => {
  const result = computeDepth([pool("only", 50_000, 2.5)], {
    sizeUsd: 100,
    side: "buy",
  });

  expect(result.priceUsd).toBe(2.5);
  expect(result.priceDispersionPct).toBe(0);
});

test("an outlier at 3x the price does not move the weighted price", () => {
  const result = computeDepth(
    [pool("spot", 200_000, 1), pool("outlier", 1_000, 3)],
    { sizeUsd: 1_000, side: "sell" },
  );

  expect(result.priceUsd).toBe(1);
  expect(
    result.pools.find((item) => item.address === "outlier")?.included,
  ).toBe(false);
});

test("excludes a non-finite reserve", () => {
  const result = computeDepth(
    [
      pool("good", 20_000, 1),
      pool("bad", Number.NaN, 1),
      pool("huge", Number.POSITIVE_INFINITY, 1),
    ],
    { sizeUsd: 100, side: "sell" },
  );

  expect(
    result.pools.filter((item) => item.excludedReason === "INVALID_RESERVE"),
  ).toHaveLength(2);
  expect(result.totalLiquidityUsd).toBe(20_000);
});

test("throws when every pool is excluded", () => {
  expect(() =>
    computeDepth([pool("dust", 10, 1)], { sizeUsd: 100, side: "sell" }),
  ).toThrow(NoLiquidityError);
  expect(() => computeDepth([], { sizeUsd: 100, side: "sell" })).toThrow(
    NoLiquidityError,
  );
});

test("marks an unknown dex as approximate constant-product", () => {
  const result = computeDepth([pool("mystery", 20_000, 1, "some-new-dex")], {
    sizeUsd: 100,
    side: "sell",
  });

  expect(result.pools[0]).toMatchObject({ model: "cpmm", included: true });
  expect(result.isApproximate).toBe(true);
});

test("marks a concentrated pool as approximate", () => {
  const result = computeDepth([pool("clmm", 20_000, 1, "raydium-clmm")], {
    sizeUsd: 100,
    side: "sell",
  });

  expect(result.isApproximate).toBe(true);
  expect(result.pools[0]?.model).toBe("clmm");
});

test("a known constant-product dex is not approximate", () => {
  const result = computeDepth([pool("cp", 20_000, 1, "raydium")], {
    sizeUsd: 100,
    side: "sell",
  });

  expect(result.isApproximate).toBe(false);
});
