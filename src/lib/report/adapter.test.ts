/**
 * @file Tests for the report page adapter against the real builder.
 * Fetch is stubbed with recorded fixtures. No live network.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, expect, test, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.8" }),
}));

import { setRateLimiterForTests } from "@/lib/http/rate-limit";
import { EXAMPLE_MINTS } from "@/lib/example-mints";
import { loadReportPage } from "@/lib/report/adapter";

const jup = EXAMPLE_MINTS[0]?.mint ?? "";
const unknown = "93MB2qRDNVLxbmmPuYpLdAqn3u2x9ZhaVZK5wELHueP8";
const ROOT = path.resolve(process.cwd(), "fixtures/coingecko", jup);

afterEach(() => {
  setRateLimiterForTests(undefined);
  vi.unstubAllGlobals();
  delete process.env.COINGECKO_API_KEY;
  delete process.env.ATTESTATION_SECRET_KEY;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});

/**
 * Points the limiter override at a fake Upstash so tests can allow or deny.
 *
 * @param success Whether the limiter allows the call.
 * @param reset Epoch milliseconds when the window resets.
 */
function stubLimiter(success: boolean, reset = Date.now() + 30_000): void {
  process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token";
  setRateLimiterForTests({
    limit: async () => ({ success, reset }),
  });
}

/**
 * Serves the recorded JUP pools, info, and one trade file.
 */
function stubJup(): void {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  process.env.ATTESTATION_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
  const pools = readFileSync(path.join(ROOT, "pools.json"), "utf8");
  const info = readFileSync(path.join(ROOT, "info.json"), "utf8");
  const trades = readFileSync(
    path.join(ROOT, "trades-C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg.json"),
    "utf8",
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/info")) {
        return new Response(info, { status: 200 });
      }
      if (url.includes("/trades")) {
        return new Response(trades, { status: 200 });
      }
      if (url.includes("/pools")) {
        return new Response(pools, { status: 200 });
      }
      return new Response("{}", { status: 404 });
    }),
  );
}

test("defaults size to 1000 and side to sell from the JUP fixture", async () => {
  stubJup();
  const result = await loadReportPage({ mint: jup, searchParams: {} });

  expect(result.status).toBe(200);
  if (result.status !== 200) {
    return;
  }
  expect(result.report.query).toEqual({ sizeUsd: 1000, side: "sell" });
  expect(result.report.token.symbol).toBe("JUP");
  expect(result.report.exitCurve.at(-1)?.sizeUsd).toBe(100_000);
  expect(result.report.confidence).toBeGreaterThan(1);
});

test("accepts size as an alias and prices a buy at 50000", async () => {
  stubJup();
  const result = await loadReportPage({
    mint: jup,
    searchParams: { size: "50000", side: "buy" },
  });

  expect(result.status).toBe(200);
  if (result.status !== 200) {
    return;
  }
  expect(result.report.query).toEqual({ sizeUsd: 50000, side: "buy" });
  expect(
    result.report.reasons.every(
      (reason) => !/\bSelling\b/.test(reason.message),
    ),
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
  stubJup();
  const trimmed = await loadReportPage({
    mint: `  ${jup}\n`,
    searchParams: {},
  });
  const malformed = await loadReportPage({ mint: "nope", searchParams: {} });

  expect(trimmed.status).toBe(200);
  expect(malformed.status).toBe(400);
  if (malformed.status === 400) {
    expect(malformed.detail).toBe("mint must be a Solana address.");
  }
});

test("returns not found when CoinGecko has no token", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 404 })),
  );

  const missing = await loadReportPage({
    mint: unknown,
    searchParams: {},
  });

  expect(missing).toEqual({ status: 404, code: "TOKEN_NOT_FOUND" });
});

test("returns no liquidity when every pool is unusable", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/info")) {
        return new Response(
          JSON.stringify({
            data: {
              attributes: {
                address: jup,
                name: "Jupiter",
                symbol: "JUP",
                mint_authority: "no",
                freeze_authority: "no",
                is_honeypot: "no",
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              attributes: {
                address: "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg",
                name: "tiny",
                base_token_price_usd: "1",
                quote_token_price_usd: "1",
                reserve_in_usd: "10",
                pool_created_at: "2024-01-01T00:00:00Z",
                volume_usd: { h24: "1" },
                transactions: {
                  h24: { buys: 1, sells: 1, buyers: 1, sellers: 1 },
                },
              },
              relationships: {
                base_token: { data: { id: `solana_${jup}` } },
                quote_token: {
                  data: {
                    id: "solana_So11111111111111111111111111111111111111112",
                  },
                },
                dex: { data: { id: "raydium" } },
              },
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );

  const empty = await loadReportPage({ mint: jup, searchParams: {} });

  expect(empty).toEqual({ status: 422, code: "NO_LIQUIDITY", mint: jup });
});

test("returns 429 when the shared limiter denies the call", async () => {
  const reset = Date.now() + 30_000;
  stubLimiter(false, reset);

  const limited = await loadReportPage({ mint: jup, searchParams: {} });

  expect(limited.status).toBe(429);
  if (limited.status !== 429) {
    return;
  }
  expect(limited.code).toBe("RATE_LIMITED");
  expect(limited.retryAfterSec).toBeGreaterThan(0);
});

test("returns 503 when CoinGecko fails and does not echo the error", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("secret upstream body");
    }),
  );

  const upstream = await loadReportPage({ mint: jup, searchParams: {} });

  expect(upstream.status).toBe(503);
  if (upstream.status !== 503) {
    return;
  }
  expect(upstream.code).toBe("UPSTREAM_UNAVAILABLE");
  expect(JSON.stringify(upstream)).not.toContain("secret");
});
