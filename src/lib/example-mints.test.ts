/**
 * @file Tests for the example mints the home page imports.
 */

import { isAddress } from "@solana/kit";
import { expect, test } from "vitest";

import { EXAMPLE_MINTS } from "@/lib/example-mints";

test("lists JUP, BONK, WIF, and JTO as Solana addresses", () => {
  expect(EXAMPLE_MINTS.map((token) => token.symbol)).toEqual([
    "JUP",
    "BONK",
    "WIF",
    "JTO",
  ]);
  for (const token of EXAMPLE_MINTS) {
    expect(isAddress(token.mint)).toBe(true);
  }
});
