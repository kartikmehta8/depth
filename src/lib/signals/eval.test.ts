/**
 * @file The fixture eval must keep collapsed tokens below established ones.
 */

import { expect, test } from "vitest";

import { labelsSeparate, scoreFixtures } from "../../../scripts/eval";

test("every collapsed fixture scores below every established fixture", () => {
  const rows = scoreFixtures();

  expect(rows).toHaveLength(20);
  expect(labelsSeparate(rows)).toBe(true);
});
