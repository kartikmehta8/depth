/**
 * @file Tests for fixture selection rules.
 */

import { expect, test } from "vitest";

import {
  ESTABLISHED_TOKENS,
  type CandleRow,
  assertApiSymbol,
  collapsedReason,
  hourlyDrawdownPct,
  isCollapsedCandidate,
  shouldSkipExisting,
  tooFewCollapsedMessage,
} from "./fixture-rules";

test("measures drawdown from the highest high to the latest close", () => {
  const drop = hourlyDrawdownPct([
    [200, 1, 2, 1, 1.5, 1],
    [100, 10, 12, 9, 10, 1],
  ]);

  expect(drop).toBeCloseTo(((12 - 1.5) / 12) * 100, 5);
});

test("rejects a short candle list", () => {
  expect(hourlyDrawdownPct([[1, 1, 2, 1, 1, 1]])).toBeNull();
});

test("keeps a token at an 80% drop and a $1,000 reserve", () => {
  const candles: CandleRow[] = [
    [1, 10, 10, 10, 10, 1],
    [2, 2, 2, 2, 2, 1],
  ];

  expect(isCollapsedCandidate(1_000, candles)).toBe(true);
  expect(isCollapsedCandidate(999, candles)).toBe(false);
  expect(
    isCollapsedCandidate(5_000, [
      [1, 10, 10, 9, 9, 1],
      [2, 8, 8, 7, 8, 1],
    ]),
  ).toBe(false);
});

test("names the mint and both symbols when they differ", () => {
  expect(() => assertApiSymbol("Mint111", "WIF", "$WIF")).toThrow(
    "Symbol mismatch for Mint111: expected WIF, received $WIF",
  );
  expect(() => assertApiSymbol("Mint111", "JUP", "JUP")).not.toThrow();
});

test("includes the measured percent in the collapsed reason", () => {
  expect(collapsedReason(84.25)).toBe(
    "Dropped 84.3% from the highest hourly high to the latest close.",
  );
});

test("points at the candidate override file when fewer than 10 match", () => {
  expect(tooFewCollapsedMessage(4)).toContain("4");
  expect(tooFewCollapsedMessage(4)).toContain(
    "scripts/fixture-candidates.json",
  );
});

test("skips a token that already has pools unless force is set", () => {
  expect(shouldSkipExisting(true, false)).toBe(true);
  expect(shouldSkipExisting(true, true)).toBe(false);
  expect(shouldSkipExisting(false, false)).toBe(false);
});

test("lists 10 established mints, including the corrected JTO mint", () => {
  expect(ESTABLISHED_TOKENS).toHaveLength(10);
  expect(ESTABLISHED_TOKENS.find((token) => token.symbol === "JTO")?.mint).toBe(
    "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
  );
  expect(
    ESTABLISHED_TOKENS.find((token) => token.symbol === "WIF")?.apiSymbol,
  ).toBe("$WIF");
});
