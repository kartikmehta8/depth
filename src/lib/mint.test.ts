/**
 * @file Tests for Solana mint checks.
 */

import { expect, test } from "vitest";

import { EXAMPLE_MINTS } from "@/lib/example-mints";
import { isSolanaMint } from "@/lib/mint";

test("accepts the example mints", () => {
  for (const example of EXAMPLE_MINTS) {
    expect(isSolanaMint(example.mint)).toBe(true);
  }
});

test("rejects blank, short, and non-base58 text", () => {
  expect(isSolanaMint("")).toBe(false);
  expect(isSolanaMint("not-a-mint")).toBe(false);
  expect(isSolanaMint("0OIl")).toBe(false);
  expect(isSolanaMint(`${EXAMPLE_MINTS[0]?.mint ?? ""}extra`)).toBe(false);
});
