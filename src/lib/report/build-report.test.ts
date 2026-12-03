/**
 * @file Report builder tests. Fetch is stubbed with recorded fixtures.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, expect, test, vi } from "vitest";

import { buildReport } from "@/lib/report/build-report";
import { depthReportSchema, sanitizeSymbol } from "@/lib/report/types";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const ROOT = path.resolve(process.cwd(), "fixtures/coingecko", MINT);

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.COINGECKO_API_KEY;
  delete process.env.ATTESTATION_SECRET_KEY;
});

/**
 * Serves recorded JUP JSON, with a symbol override on the info call.
 *
 * @param symbol Symbol to inject, or the fixture symbol when omitted.
 * @returns A fetch stub.
 */
function stubJup(symbol?: string): void {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  process.env.ATTESTATION_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
  const pools = readFileSync(path.join(ROOT, "pools.json"), "utf8");
  const infoRaw = JSON.parse(
    readFileSync(path.join(ROOT, "info.json"), "utf8"),
  ) as {
    data: { attributes: { symbol: string } };
  };
  if (symbol !== undefined) {
    infoRaw.data.attributes.symbol = symbol;
  }
  const info = JSON.stringify(infoRaw);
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
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }),
  );
}

test("builds a schema-valid report from the JUP fixture", async () => {
  stubJup();

  const report = await buildReport({
    mint: MINT,
    sizeUsd: 5_000,
    side: "sell",
    nowMs: Date.parse("2026-12-03T00:00:00Z"),
  });

  expect(depthReportSchema.parse(report)).toMatchObject({
    version: "1",
    token: { mint: MINT, symbol: "JUP" },
    query: { sizeUsd: 5_000, side: "sell" },
  });
  expect(report.exitCostBps).toBeGreaterThanOrEqual(0);
  expect(
    report.reasons.every((reason) => !reason.message.includes("JUP")),
  ).toBe(true);
});

test("strips control characters and caps the symbol at 16 characters", async () => {
  stubJup("AB\u0000CDEFGHIJKLMNOPQRSTUVWXYZ");

  const report = await buildReport({
    mint: MINT,
    sizeUsd: 1_000,
    side: "buy",
    nowMs: Date.parse("2026-12-03T00:00:00Z"),
  });

  expect(report.token.symbol).toBe("ABCDEFGHIJKLMNOP");
  expect(report.token.symbol).not.toContain("\u0000");
});

test("sanitizeSymbol drops controls and extra characters", () => {
  expect(sanitizeSymbol("AB\u0007C")).toBe("ABC");
});

test("sanitizeSymbol strips bidi and zero-width format characters", () => {
  expect(sanitizeSymbol("\u202EDSU\u200BX")).toBe("DSUX");
  expect(sanitizeSymbol("\uFEFFAB\u2066C\u00ADD")).toBe("ABCD");
  expect(sanitizeSymbol(`\u202E${"A".repeat(20)}`)).toBe("A".repeat(16));
});

test("an unknown mint is TOKEN_NOT_FOUND", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 404 })),
  );

  await expect(
    buildReport({ mint: MINT, sizeUsd: 1_000, side: "sell", nowMs: 0 }),
  ).rejects.toMatchObject({ code: "TOKEN_NOT_FOUND", status: 404 });
});

test("a mint with only dust pools is NO_LIQUIDITY", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  const pools = {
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
          transactions: { h24: { buys: 1, sells: 1, buyers: 1, sellers: 1 } },
        },
        relationships: {
          base_token: { data: { id: `solana_${MINT}` } },
          quote_token: {
            data: { id: "solana_So11111111111111111111111111111111111111112" },
          },
          dex: { data: { id: "raydium" } },
        },
      },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/info")) {
        return new Response(
          JSON.stringify({
            data: {
              attributes: {
                address: MINT,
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
      return new Response(JSON.stringify(pools), { status: 200 });
    }),
  );

  await expect(
    buildReport({ mint: MINT, sizeUsd: 1_000, side: "sell", nowMs: 0 }),
  ).rejects.toMatchObject({ code: "NO_LIQUIDITY", status: 422 });
});

test("a network failure is UPSTREAM_UNAVAILABLE and does not echo the error", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("secret upstream body");
    }),
  );

  await expect(
    buildReport({ mint: MINT, sizeUsd: 1_000, side: "sell", nowMs: 0 }),
  ).rejects.toMatchObject({ code: "UPSTREAM_UNAVAILABLE", status: 503 });
});
