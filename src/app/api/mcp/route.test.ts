/**
 * @file MCP tool behavior with fixture data and a stubbed fetch.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, expect, test, vi } from "vitest";

import { POST } from "@/app/api/mcp/route";
import { setRateLimiterForTests } from "@/lib/http/rate-limit";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

afterEach(() => {
  vi.unstubAllGlobals();
  setRateLimiterForTests(undefined);
  delete process.env.COINGECKO_API_KEY;
  delete process.env.ATTESTATION_SECRET_KEY;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});

/**
 * Builds an MCP JSON-RPC request.
 *
 * @param body The JSON-RPC body.
 * @returns The request.
 */
function mcpRequest(body: unknown): Request {
  return new Request("http://localhost/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "x-forwarded-for": "203.0.113.7",
    },
    body: JSON.stringify(body),
  });
}

test("lists get_depth as the only tool", async () => {
  const response = await POST(
    mcpRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  );
  const text = await response.text();
  const payload = JSON.parse(
    text
      .split("\n")
      .find((line) => line.startsWith("data: "))
      ?.slice("data: ".length) ?? "{}",
  ) as {
    result: { tools: { name: string; inputSchema: { properties: object } }[] };
  };
  const tool = payload.result.tools[0];

  expect(response.status).toBe(200);
  expect(payload.result.tools).toHaveLength(1);
  expect(tool?.name).toBe("get_depth");
  expect(Object.keys(tool?.inputSchema.properties ?? {}).sort()).toEqual([
    "mint",
    "side",
    "size_usd",
  ]);
});

test("the 21st MCP request from one IP is 429 with Retry-After", async () => {
  process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token";
  let count = 0;
  setRateLimiterForTests({
    limit: async () => {
      count += 1;
      return { success: count <= 20, reset: Date.now() + 5_000 };
    },
  });

  for (let index = 0; index < 20; index += 1) {
    const allowed = await POST(
      mcpRequest({ jsonrpc: "2.0", id: index, method: "tools/list" }),
    );
    expect(allowed.status).toBe(200);
  }
  const limited = await POST(
    mcpRequest({ jsonrpc: "2.0", id: 21, method: "tools/list" }),
  );
  const body = (await limited.json()) as { code: string };

  expect(limited.status).toBe(429);
  expect(limited.headers.get("content-type")).toContain(
    "application/problem+json",
  );
  expect(limited.headers.get("retry-after")).toBeTruthy();
  expect(body.code).toBe("RATE_LIMITED");
});

test("get_depth returns a report for a fixture mint", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  process.env.ATTESTATION_SECRET_KEY = Buffer.alloc(32, 3).toString("base64");
  const root = path.resolve(process.cwd(), "fixtures/coingecko", MINT);
  const pools = readFileSync(path.join(root, "pools.json"), "utf8");
  const info = readFileSync(path.join(root, "info.json"), "utf8");
  const trades = readFileSync(
    path.join(root, "trades-C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg.json"),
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
      return new Response(pools, { status: 200 });
    }),
  );

  const response = await POST(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "get_depth",
          arguments: { mint: MINT, size_usd: 1000, side: "sell" },
        },
      }),
    }),
  );
  const text = await response.text();

  expect(response.status).toBe(200);
  expect(text).toContain("exitCostBps");
  expect(text).toContain("manipulationCostUsd");
  expect(text).not.toContain("cg-test-key");
});

test("an unknown mint is TOKEN_NOT_FOUND and does not echo upstream text", async () => {
  process.env.COINGECKO_API_KEY = "cg-test-key";
  process.env.ATTESTATION_SECRET_KEY = Buffer.alloc(32, 3).toString("base64");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("secret-upstream", { status: 404 })),
  );

  const response = await POST(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "get_depth", arguments: { mint: MINT } },
      }),
    }),
  );
  const text = await response.text();

  expect(response.status).toBe(200);
  expect(text).toContain("TOKEN_NOT_FOUND");
  expect(text).not.toContain("secret-upstream");
});

test("an invalid mint is an MCP tool error, not an HTTP 500", async () => {
  const response = await POST(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "get_depth", arguments: { mint: "nope" } },
      }),
    }),
  );
  const text = await response.text();

  expect(response.status).toBe(200);
  expect(text).toContain("INVALID_QUERY");
});
