/**
 * @file Runs the engine over every recorded fixture.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vitest";

import { parsePools } from "@/lib/coingecko/schemas";
import { computeDepth } from "@/lib/depth/compute-depth";
import type { DepthPoolInput } from "@/lib/depth/types";

const FIXTURE_ROOT = path.resolve(process.cwd(), "fixtures/coingecko");

type Manifest = {
  tokens: { mint: string; symbol: string }[];
};

test("every recorded token has a finite, non-decreasing exit curve", () => {
  const manifest = JSON.parse(
    readFileSync(path.join(FIXTURE_ROOT, "manifest.json"), "utf8"),
  ) as Manifest;

  expect(manifest.tokens).toHaveLength(20);
  for (const token of manifest.tokens) {
    const poolsPayload = JSON.parse(
      readFileSync(path.join(FIXTURE_ROOT, token.mint, "pools.json"), "utf8"),
    ) as unknown;
    const parsed = parsePools(poolsPayload, token.mint, token.mint);
    const inputs: DepthPoolInput[] = parsed.map((pool) => ({
      address: pool.address,
      dexId: pool.dexId,
      reserveUsd: pool.reserveUsd,
      priceUsd: pool.tokenPriceUsd,
    }));
    const result = computeDepth(inputs, { sizeUsd: 1_000, side: "sell" });

    expect(Number.isFinite(result.priceUsd), token.symbol).toBe(true);
    expect(Number.isFinite(result.exitCostBps), token.symbol).toBe(true);
    expect(Number.isFinite(result.manipulationCostUsd), token.symbol).toBe(
      true,
    );
    expect(result.exitCostBps).toBeGreaterThanOrEqual(0);
    expect(result.exitCostBps).toBeLessThan(10_000);
    const costs = result.exitCurve.map((point) => point.costBps);
    for (let index = 1; index < costs.length; index += 1) {
      expect(costs[index]).toBeGreaterThanOrEqual(costs[index - 1] ?? 0);
    }
  }
});

test("JUP buy and sell curves match because the virtual pool is balanced", () => {
  const mint = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
  const poolsPayload = JSON.parse(
    readFileSync(path.join(FIXTURE_ROOT, mint, "pools.json"), "utf8"),
  ) as unknown;
  const inputs: DepthPoolInput[] = parsePools(poolsPayload, mint, mint).map(
    (pool) => ({
      address: pool.address,
      dexId: pool.dexId,
      reserveUsd: pool.reserveUsd,
      priceUsd: pool.tokenPriceUsd,
    }),
  );
  const sell = computeDepth(inputs, { sizeUsd: 250_000, side: "sell" });
  const buy = computeDepth(inputs, { sizeUsd: 250_000, side: "buy" });
  const sellPoint = sell.exitCurve.find((point) => point.sizeUsd === 250_000);

  expect(buy.exitCostBps).toBe(sell.exitCostBps);
  expect(buy.exitCurve).toEqual(sell.exitCurve);
  expect(sellPoint?.costBps).toBe(sell.exitCostBps);
  expect(sellPoint?.costBps).toBeGreaterThan(
    sell.exitCurve.find((point) => point.sizeUsd === 100_000)?.costBps ?? 0,
  );
});
