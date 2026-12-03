/**
 * @file Proves the report builder uses the shared free-surface limiter.
 */

import { afterEach, expect, test, vi } from "vitest";

import { setRateLimiterForTests } from "@/lib/http/rate-limit";
import { buildReport } from "@/lib/report/build-report";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.8" }),
}));

const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  setRateLimiterForTests(undefined);
  delete env.UPSTASH_REDIS_REST_URL;
  delete env.UPSTASH_REDIS_REST_TOKEN;
});

test("buildReport rejects when the shared limiter says no", async () => {
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";
  setRateLimiterForTests({
    limit: async () => ({ success: false, reset: Date.now() + 4_000 }),
  });

  await expect(
    buildReport({
      mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      sizeUsd: 1_000,
      side: "sell",
    }),
  ).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
});

test("the paid route can skip the free limiter", async () => {
  env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
  env.UPSTASH_REDIS_REST_TOKEN = "token";
  let calls = 0;
  setRateLimiterForTests({
    limit: async () => {
      calls += 1;
      return { success: false, reset: Date.now() + 4_000 };
    },
  });

  await expect(
    buildReport({
      mint: "not-a-mint",
      sizeUsd: 1_000,
      side: "sell",
      countRateLimit: false,
    }),
  ).rejects.not.toMatchObject({ code: "RATE_LIMITED" });
  expect(calls).toBe(0);
});
