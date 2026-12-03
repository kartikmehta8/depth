/**
 * @file Query parser tests, including the size alias and bad mints.
 */

import { expect, test } from "vitest";

import { parseDepthQuery } from "@/lib/http/parse-depth-query";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

test("defaults size to 1000 and side to sell", () => {
  const parsed = parseDepthQuery(new URLSearchParams({ mint: MINT }));

  expect(parsed).toEqual({
    ok: true,
    query: { mint: MINT, sizeUsd: 1000, side: "sell" },
  });
});

test("accepts size as an alias of size_usd", () => {
  const parsed = parseDepthQuery(
    new URLSearchParams({ mint: MINT, size: "5000", side: "buy" }),
  );

  expect(parsed).toEqual({
    ok: true,
    query: { mint: MINT, sizeUsd: 5000, side: "buy" },
  });
});

test("rejects a size over 1,000,000, zero, negative, or not a number", () => {
  for (const size of ["1000001", "0", "-5", "nope", "NaN"]) {
    const parsed = parseDepthQuery(
      new URLSearchParams({ mint: MINT, size_usd: size }),
    );
    expect(parsed.ok).toBe(false);
  }
});

test("rejects a side other than buy or sell", () => {
  const parsed = parseDepthQuery(
    new URLSearchParams({ mint: MINT, side: "both" }),
  );
  expect(parsed.ok).toBe(false);
});

test("rejects a repeated parameter", () => {
  const params = new URLSearchParams("mint=a&mint=b");
  const parsed = parseDepthQuery(params);
  expect(parsed.ok).toBe(false);
  if (!parsed.ok) {
    expect(parsed.failure.detail).toContain("mint");
  }
});

test("rejects a base58 string that is not 32 bytes", () => {
  const parsed = parseDepthQuery(
    new URLSearchParams({ mint: "not-an-address" }),
  );
  expect(parsed.ok).toBe(false);
});

test("rejects disagreeing size and size_usd", () => {
  const parsed = parseDepthQuery(
    new URLSearchParams({ mint: MINT, size: "10", size_usd: "11" }),
  );
  expect(parsed.ok).toBe(false);
});
