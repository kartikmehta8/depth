/**
 * @file Rate limit tests: the cap, fail closed, and IP extraction.
 */

import { afterEach, expect, test, vi } from "vitest";

import {
  clientIp,
  enforceRateLimit,
  rateLimitKey,
  resetRateLimitWarningForTests,
  runWithinRateLimitScope,
  setRateLimiterForTests,
} from "@/lib/http/rate-limit";

const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  setRateLimiterForTests(undefined);
  resetRateLimitWarningForTests();
  delete env.UPSTASH_REDIS_REST_URL;
  delete env.UPSTASH_REDIS_REST_TOKEN;
  delete env.RATE_LIMIT_PER_MINUTE;
  env.NODE_ENV = "test";
  vi.restoreAllMocks();
});

/**
 * Builds a request with the given headers.
 *
 * @param headers Header pairs.
 * @returns The request.
 */
function request(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/mcp", { headers });
}

test("the 21st request from one IP is rejected", async () => {
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";
  let count = 0;
  setRateLimiterForTests({
    limit: async () => {
      count += 1;
      return { success: count <= 20, reset: Date.now() + 5_000 };
    },
  });

  for (let index = 0; index < 20; index += 1) {
    await enforceRateLimit(request({ "x-forwarded-for": "203.0.113.5" }));
  }
  await expect(
    enforceRateLimit(request({ "x-forwarded-for": "203.0.113.5" })),
  ).rejects.toMatchObject({
    status: 429,
    code: "RATE_LIMITED",
  });
});

test("an Upstash error fails closed", async () => {
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";
  setRateLimiterForTests({
    limit: async () => {
      throw new Error("redis down");
    },
  });

  await expect(enforceRateLimit(request())).rejects.toMatchObject({
    status: 503,
    code: "RATE_LIMIT_UNAVAILABLE",
  });
});

test("production without Upstash fails closed", async () => {
  env.NODE_ENV = "production";

  await expect(enforceRateLimit(request())).rejects.toMatchObject({
    status: 503,
    code: "RATE_LIMIT_UNAVAILABLE",
  });
});

test("development without Upstash allows the request and warns once", async () => {
  env.NODE_ENV = "development";
  const write = vi
    .spyOn(process.stdout, "write")
    .mockImplementation(() => true);

  await enforceRateLimit(request());
  await enforceRateLimit(request());

  const warnings = write.mock.calls.filter((call) =>
    String(call[0]).includes("Rate limit disabled"),
  );
  expect(warnings).toHaveLength(1);
});

test("a nested check in the same request counts once", async () => {
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";
  let count = 0;
  setRateLimiterForTests({
    limit: async () => {
      count += 1;
      return { success: true, reset: Date.now() + 1_000 };
    },
  });

  await runWithinRateLimitScope(async () => {
    await enforceRateLimit(request({ "x-forwarded-for": "203.0.113.5" }));
    await enforceRateLimit(request({ "x-forwarded-for": "203.0.113.5" }));
  });

  expect(count).toBe(1);
});

test("a bad per-minute setting fails closed", async () => {
  env.RATE_LIMIT_PER_MINUTE = "0";
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";

  await expect(enforceRateLimit(request())).rejects.toMatchObject({
    status: 503,
    code: "RATE_LIMIT_UNAVAILABLE",
  });
});

test("uses the first forwarded IP, then x-real-ip, then unknown", () => {
  expect(
    clientIp(request({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" })),
  ).toBe("203.0.113.5");
  expect(clientIp(request({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
  expect(clientIp(request())).toBe("unknown");
  expect(rateLimitKey("203.0.113.5").startsWith("depth:rl:")).toBe(true);
  expect(rateLimitKey("203.0.113.5")).not.toContain("203.0.113.5");
});
