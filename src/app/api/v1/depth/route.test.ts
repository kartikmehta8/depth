/**
 * @file Depth route tests. The handler is called without the paywall.
 */

import { NextRequest } from "next/server";

import { afterEach, expect, test, vi } from "vitest";

import { GET, handleDepthGet } from "@/app/api/v1/depth/route";
import { ReportError } from "@/lib/report/types";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

vi.mock("@/lib/report/build-report", () => ({
  buildReport: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.X402_PAY_TO;
  delete process.env.X402_NETWORK;
  delete process.env.X402_PRICE_USD;
  delete process.env.X402_FACILITATOR_URL;
  delete process.env.CDP_API_KEY_ID;
  delete process.env.CDP_API_KEY_SECRET;
});

/**
 * Builds a request.
 *
 * @param query Query string without the leading question mark.
 * @param headers Extra headers.
 * @returns The request.
 */
function request(query: string, headers?: Record<string, string>): NextRequest {
  return new NextRequest(`http://localhost/api/v1/depth?${query}`, { headers });
}

test("returns 400 for an invalid mint and does not log payment headers", async () => {
  const write = vi
    .spyOn(process.stdout, "write")
    .mockImplementation(() => true);
  const response = await handleDepthGet(
    request(`mint=nope`, { "payment-signature": "super-secret-payment" }),
  );

  expect(response.status).toBe(400);
  const body = (await response.json()) as { code: string };
  expect(body.code).toBe("INVALID_QUERY");
  expect(write.mock.calls.join("\n")).not.toContain("super-secret-payment");
});

test("returns 200 when the report builds", async () => {
  const { buildReport } = await import("@/lib/report/build-report");
  vi.mocked(buildReport).mockResolvedValue({
    version: "1",
    token: { mint: MINT, symbol: "JUP" },
    query: { sizeUsd: 1000, side: "sell" },
    generatedAt: "2026-12-03T00:00:00.000Z",
    priceUsd: 1,
    priceDispersionPct: 0,
    totalLiquidityUsd: 1_000_000,
    exitCostBps: 10,
    exitCurve: [],
    manipulationCostUsd: 20_000,
    pools: [],
    isApproximate: false,
    confidence: 90,
    verdict: "ok",
    organicVolumeRatio: 1,
    top10HolderPct: 10,
    reasons: [],
    attestation: {
      layout: "depth-v1",
      payload: "AA==",
      signature: "AA==",
      signer: "signer",
      issuedAt: "2026-12-03T00:00:00.000Z",
    },
  });

  const response = await handleDepthGet(request(`mint=${MINT}`));

  expect(response.status).toBe(200);
  const body = (await response.json()) as { token: { symbol: string } };
  expect(body.token.symbol).toBe("JUP");
});

test("maps report errors to 404, 422, and 503", async () => {
  const { buildReport } = await import("@/lib/report/build-report");
  const mocked = vi.mocked(buildReport);
  for (const [status, code, detail] of [
    [404, "TOKEN_NOT_FOUND", "Token was not found."],
    [422, "NO_LIQUIDITY", "No usable pool liquidity."],
    [503, "UPSTREAM_UNAVAILABLE", "CoinGecko is unavailable."],
  ] as const) {
    mocked.mockRejectedValueOnce(
      new ReportError(status, code, detail, status === 503 ? 30 : undefined),
    );
    const response = await handleDepthGet(request(`mint=${MINT}`));
    expect(response.status).toBe(status);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe(code);
  }
});

test("returns 503 when payment settings are missing", async () => {
  const response = await GET(request(`mint=${MINT}`));

  expect(response.status).toBe(503);
  const body = (await response.json()) as { code: string };
  expect(body.code).toBe("PAYMENTS_NOT_CONFIGURED");
});

test("returns 402 naming the network and price when no payment is attached", async () => {
  process.env.X402_PAY_TO = "So11111111111111111111111111111111111111112";
  process.env.X402_NETWORK = "solana-devnet";
  process.env.X402_PRICE_USD = "0.01";
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/supported")) {
        return new Response(
          JSON.stringify({
            kinds: [
              {
                x402Version: 2,
                scheme: "exact",
                network: "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1",
              },
            ],
            extensions: [],
            signers: {},
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("{}", { status: 500 });
    }),
  );

  const response = await GET(request(`mint=${MINT}`));
  const header = response.headers.get("payment-required") ?? "";
  const requirements = Buffer.from(header, "base64").toString("utf8");

  expect(response.status).toBe(402);
  expect(requirements).toContain("solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1");
  expect(requirements).toContain('"amount":"10000"');
  expect(response.headers.get("cache-control")).toContain("no-store");
});
