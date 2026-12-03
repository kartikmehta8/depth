/**
 * @file Smoke checks against a stubbed fetch.
 */

import { afterEach, expect, test, vi } from "vitest";

import { securityHeaders } from "../src/lib/security-headers";
import { normalizeBaseUrl, runSmoke, smokeExitCode } from "./smoke";

afterEach(() => {
  vi.useRealTimers();
});

test("strips a trailing slash and refuses a non-https public URL", () => {
  expect(normalizeBaseUrl("https://depth.example/")).toBe(
    "https://depth.example",
  );
  expect(normalizeBaseUrl("http://localhost:3000/")).toBe(
    "http://localhost:3000",
  );
  expect(normalizeBaseUrl("http://127.0.0.1:3000")).toBe(
    "http://127.0.0.1:3000",
  );
  expect(() => normalizeBaseUrl("http://depth.example")).toThrow(/https/);
  expect(() => normalizeBaseUrl("not a url")).toThrow(/invalid/i);
});

test("passes when every free check succeeds", async () => {
  const checks = await runSmoke("https://depth.example/", {
    fetchImpl: stubFetch(false),
  });

  expect(checks.map((check) => check.name)).toEqual([
    "health",
    "signer",
    "paid",
    "llms",
    "openapi",
    "home",
    "mcp",
  ]);
  expect(smokeExitCode(checks)).toBe(0);
});

test("names the failed check when health is down", async () => {
  const checks = await runSmoke("https://depth.example", {
    fetchImpl: stubFetch(true),
  });

  expect(checks.find((check) => check.name === "health")).toMatchObject({
    ok: false,
    detail: "health returned 500",
  });
  expect(smokeExitCode(checks)).toBe(1);
});

test("a hung check fails after 15 seconds with the check name", async () => {
  vi.useFakeTimers();
  const pending = runSmoke("https://depth.example", {
    timeoutMs: 15_000,
    fetchImpl: (input) => {
      if (String(input).endsWith("/api/health")) {
        return new Promise(() => {
          return undefined;
        }) as Promise<Response>;
      }
      return stubFetch(false)(input);
    },
  });
  await vi.advanceTimersByTimeAsync(15_000);
  const checks = await pending;

  expect(checks[0]).toMatchObject({
    name: "health",
    ok: false,
    detail: "health timed out",
  });
  expect(checks[1]?.ok).toBe(true);
});

/**
 * Returns a fetch stub for a healthy or broken deploy.
 *
 * @param failHealth When true, health returns 500.
 * @returns The stub.
 */
function stubFetch(failHealth: boolean): typeof fetch {
  return (async (input) => {
    const url = String(input);
    if (url.endsWith("/api/health")) {
      return Response.json(failHealth ? { status: "down" } : { status: "ok" }, {
        status: failHealth ? 500 : 200,
      });
    }
    if (url.endsWith("/api/v1/signer")) {
      return Response.json({ signer: "signer" });
    }
    if (url.includes("/api/v1/depth")) {
      return new Response("payment", {
        status: 402,
        headers: {
          "payment-required": Buffer.from(
            '{"network":"solana:devnet"}',
          ).toString("base64"),
        },
      });
    }
    if (url.endsWith("/llms.txt")) {
      return new Response("See /api/v1/depth and /api/mcp");
    }
    if (url.endsWith("/openapi.json")) {
      return Response.json({ paths: { "/api/v1/depth": {} } });
    }
    if (url.endsWith("/api/mcp")) {
      return new Response(
        'data: {"result":{"tools":[{"name":"get_depth"}]}}\n',
      );
    }
    const headers = new Headers();
    for (const header of securityHeaders) {
      headers.set(header.key, header.value);
    }
    return new Response("Depth", { status: 200, headers });
  }) as typeof fetch;
}
