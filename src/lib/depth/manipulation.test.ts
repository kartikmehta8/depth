/**
 * @file Manipulation-cost checks against the hand-calculated 10% move.
 */

import { expect, test } from "vitest";

import { manipulationCostUsd } from "@/lib/depth/manipulation";

test("moving a $200,000 pool by 10% costs $4,893 plus or minus $1", () => {
  const cost = manipulationCostUsd(200_000);
  expect(Math.abs(cost - 4_893)).toBeLessThanOrEqual(1);
});

test("returns zero when there is no reserve", () => {
  expect(manipulationCostUsd(0)).toBe(0);
});
