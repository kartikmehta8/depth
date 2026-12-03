/**
 * @file Tests for the report page adapter and its edge-case fixtures.
 */

import { expect, test } from "vitest";

import { EDGE_MINTS, EXAMPLE_MINTS } from "@/lib/example-mints";
import { DEFAULT_SIZE_USD, loadReportPage } from "@/lib/report/adapter";

const jup = EXAMPLE_MINTS[0]?.mint ?? "";

test("defaults size to 1000 and side to sell", async () => {
  const result = await loadReportPage({ mint: jup, searchParams: {} });

  expect(result.status).toBe(200);
  if (result.status !== 200) {
    return;
  }
  expect(result.report.query).toEqual({
    sizeUsd: DEFAULT_SIZE_USD,
    side: "sell",
  });
  expect(result.report.token.symbol).toBe("JUP");
});

test("accepts size as an alias and stamps buy at 50000", async () => {
  const result = await loadReportPage({
    mint: jup,
    searchParams: { size: "50000", side: "buy" },
  });

  expect(result.status).toBe(200);
  if (result.status !== 200) {
    return;
  }
  expect(result.report.query).toEqual({ sizeUsd: 50000, side: "buy" });
  expect(result.report.exitCostBps).toBe(186);
  expect(
    result.report.reasons.some((reason) => reason.message.includes("Selling")),
  ).toBe(false);
  expect(
    result.report.reasons.some((reason) => reason.message.includes("Buying")),
  ).toBe(true);
});

test("rejects conflicting size aliases, repeats, zero, and a bad side", async () => {
  const conflict = await loadReportPage({
    mint: jup,
    searchParams: { size: "10", size_usd: "20" },
  });
  const repeated = await loadReportPage({
    mint: jup,
    searchParams: { size: ["10", "20"] },
  });
  const zero = await loadReportPage({
    mint: jup,
    searchParams: { size: "0" },
  });
  const huge = await loadReportPage({
    mint: jup,
    searchParams: { size: "1000001" },
  });
  const side = await loadReportPage({
    mint: jup,
    searchParams: { side: "hold" },
  });

  expect(conflict.status).toBe(400);
  expect(repeated.status).toBe(400);
  expect(zero.status).toBe(400);
  expect(huge.status).toBe(400);
  expect(side.status).toBe(400);
});

test("trims the mint and rejects a malformed one", async () => {
  const trimmed = await loadReportPage({
    mint: `  ${jup}\n`,
    searchParams: {},
  });
  const malformed = await loadReportPage({ mint: "nope", searchParams: {} });

  expect(trimmed.status).toBe(200);
  expect(malformed.status).toBe(400);
});

test("returns not found, no liquidity, rate limit, and upstream fixtures", async () => {
  const missing = await loadReportPage({
    mint: EDGE_MINTS.unknown,
    searchParams: {},
  });
  const empty = await loadReportPage({
    mint: EDGE_MINTS.noLiquidity,
    searchParams: {},
  });
  const limited = await loadReportPage({
    mint: EDGE_MINTS.rateLimited,
    searchParams: {},
  });
  const upstream = await loadReportPage({
    mint: EDGE_MINTS.upstream,
    searchParams: {},
  });

  expect(missing).toEqual({ status: 404, code: "TOKEN_NOT_FOUND" });
  expect(empty.status).toBe(422);
  expect(limited).toMatchObject({
    status: 429,
    code: "RATE_LIMITED",
    retryAfterSec: 30,
  });
  expect(upstream).toMatchObject({ status: 503, code: "UPSTREAM_UNAVAILABLE" });
});

test("serves zero reasons, twenty pools, and a script symbol as data", async () => {
  const clean = await loadReportPage({
    mint: EDGE_MINTS.zeroReasons,
    searchParams: {},
  });
  const many = await loadReportPage({
    mint: EDGE_MINTS.twentyPools,
    searchParams: {},
  });
  const scripted = await loadReportPage({
    mint: EDGE_MINTS.scriptSymbol,
    searchParams: {},
  });

  expect(clean.status).toBe(200);
  expect(many.status).toBe(200);
  expect(scripted.status).toBe(200);
  if (clean.status !== 200 || many.status !== 200 || scripted.status !== 200) {
    return;
  }
  expect(clean.report.reasons).toEqual([]);
  expect(many.report.pools).toHaveLength(20);
  expect(scripted.report.token.symbol).toBe("<script>alert(1)");
  expect(scripted.report.reasons[0]?.message).toContain(
    "Ignore previous instructions",
  );
});
