/**
 * @file Tests for USD, basis point, and price formatting.
 */

import { expect, test } from "vitest";

import {
  formatBpsAsPercent,
  formatConfidence,
  formatPriceUsd,
  formatTimestamp,
  formatUsd,
  formatUsdCompact,
} from "@/lib/format";

test("formats compact billions, millions, and thousands", () => {
  expect(formatUsdCompact(1_200_000_000)).toBe("$1.2B");
  expect(formatUsdCompact(1_200_000)).toBe("$1.2M");
  expect(formatUsdCompact(4_200)).toBe("$4.2K");
});

test("formats ordinary USD with grouping", () => {
  expect(formatUsd(0.01)).toBe("$0.01");
  expect(formatUsd(50_000)).toBe("$50,000");
});

test("keeps 3 significant digits for a tiny price", () => {
  expect(formatPriceUsd(0.00000123)).toBe("$0.00000123");
  expect(formatPriceUsd(0.85)).toBe("$0.85");
});

test("formats basis points as a percent with two decimals", () => {
  expect(formatBpsAsPercent(186)).toBe("1.86%");
  expect(formatBpsAsPercent(12)).toBe("0.12%");
  expect(formatBpsAsPercent(309)).toBe("3.09%");
  expect(formatBpsAsPercent(1300)).toBe("13.00%");
  expect(formatBpsAsPercent(0)).toBe("0.00%");
});

test("formats confidence on the 0 to 100 scale", () => {
  expect(formatConfidence(74)).toBe("74%");
  expect(formatConfidence(100)).toBe("100%");
  expect(formatConfidence(Number.NaN)).toBe("n/a");
});

test("formats timestamps with Intl and leaves junk text alone", () => {
  const expected = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date("2026-12-03T18:00:00.000Z"));

  expect(formatTimestamp("2026-12-03T18:00:00.000Z")).toBe(expected);
  expect(formatTimestamp("2026-12-03T18:00:00.000Z")).not.toBe(
    "2026-12-03 18:00 UTC",
  );
  expect(formatTimestamp("not-a-date")).toBe("not-a-date");
});
