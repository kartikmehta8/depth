/**
 * @file Shared free-surface rate limit. One bucket per IP, fail closed.
 */

import { createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { getRateLimitEnv, getRateLimitPerMinute } from "@/lib/env";
import { problem } from "@/lib/http/problem";
import { log } from "@/lib/log";

/** Thrown when a free surface must stop. */
export class RateLimitError extends Error {
  readonly status: 429 | 503;
  readonly code: "RATE_LIMITED" | "RATE_LIMIT_UNAVAILABLE";
  readonly retryAfterSeconds: number;

  /**
   * Creates a rate-limit failure.
   *
   * @param status 429 when the caller is over the limit, 503 when the store cannot be used.
   * @param code Stable problem code.
   * @param detail Safe explanation.
   * @param retryAfterSeconds Seconds the caller should wait.
   */
  constructor(
    status: 429 | 503,
    code: RateLimitError["code"],
    detail: string,
    retryAfterSeconds: number,
  ) {
    super(detail);
    this.name = "RateLimitError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

type LimitResult = { success: boolean; reset: number };

/** Test double for the Upstash limiter. */
export type RateLimiter = {
  limit: (key: string) => Promise<LimitResult>;
};

const scope = new AsyncLocalStorage<{ counted: boolean }>();
let warned = false;
let limiterOverride: RateLimiter | undefined;
let cached:
  | {
      url: string;
      token: string;
      perMinute: number;
      limiter: RateLimiter;
    }
  | undefined;

/**
 * Runs work inside one rate-limit scope so a later call in the same request does not count twice.
 *
 * @param run The request work.
 * @returns The work result.
 */
export function runWithinRateLimitScope<T>(run: () => Promise<T>): Promise<T> {
  return scope.run({ counted: false }, run);
}

/**
 * Clears the one-time development warning so tests can observe it.
 */
export function resetRateLimitWarningForTests(): void {
  warned = false;
}

/**
 * Replaces the Upstash limiter in tests.
 *
 * @param limiter The fake, or undefined to use Upstash again.
 */
export function setRateLimiterForTests(limiter: RateLimiter | undefined): void {
  limiterOverride = limiter;
  cached = undefined;
}

/**
 * Counts one free-surface request.
 *
 * @param request The incoming request. The client IP is hashed and not stored raw.
 * @throws {RateLimitError} When the caller is over the limit or the store cannot be used.
 */
export async function enforceRateLimit(request: Request): Promise<void> {
  const state = scope.getStore();
  if (state?.counted) {
    return;
  }
  let perMinute: number;
  let env;
  try {
    perMinute = getRateLimitPerMinute();
    env = getRateLimitEnv();
  } catch {
    throw new RateLimitError(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Rate limit store is not configured.",
      60,
    );
  }
  if (env === null) {
    if (process.env.NODE_ENV === "production") {
      throw new RateLimitError(
        503,
        "RATE_LIMIT_UNAVAILABLE",
        "Rate limit store is not configured.",
        60,
      );
    }
    if (!warned) {
      warned = true;
      log("warn", "Rate limit disabled because Upstash is not configured");
    }
    if (state) {
      state.counted = true;
    }
    return;
  }
  try {
    const limiter =
      limiterOverride ?? limiterFor(env.url, env.token, perMinute);
    const result = await limiter.limit(rateLimitKey(clientIp(request)));
    if (!result.success) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((result.reset - Date.now()) / 1000),
      );
      log("warn", "rate limit blocked a request", { code: "RATE_LIMITED" });
      throw new RateLimitError(
        429,
        "RATE_LIMITED",
        "Too many requests.",
        retryAfterSeconds,
      );
    }
  } catch (error) {
    if (error instanceof RateLimitError) {
      throw error;
    }
    throw new RateLimitError(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Rate limit store is unavailable.",
      30,
    );
  }
  if (state) {
    state.counted = true;
  }
}

/**
 * Counts the request and returns a problem response when it must stop.
 *
 * @param request The incoming request.
 * @returns A problem response, or undefined when the request may continue.
 */
export async function rateLimitedResponse(
  request: Request,
): Promise<Response | undefined> {
  try {
    await enforceRateLimit(request);
    return undefined;
  } catch (error) {
    if (error instanceof RateLimitError) {
      return problem(
        error.status,
        error.code,
        error.message,
        error.retryAfterSeconds,
      );
    }
    throw error;
  }
}

/**
 * Counts the current Next.js request. Outside a request, production fails closed.
 *
 * @throws {RateLimitError} When the caller is over the limit or the store cannot be used.
 */
export async function enforceRateLimitForCurrentRequest(): Promise<void> {
  if (scope.getStore()?.counted) {
    return;
  }
  try {
    const { headers } = await import("next/headers");
    const current = await headers();
    const collected = new Headers();
    current.forEach((value, key) => {
      collected.set(key, value);
    });
    await enforceRateLimit(
      new Request("http://depth.internal/report", { headers: collected }),
    );
  } catch (error) {
    if (error instanceof RateLimitError) {
      throw error;
    }
    if (process.env.NODE_ENV === "production") {
      throw new RateLimitError(
        503,
        "RATE_LIMIT_UNAVAILABLE",
        "Rate limit store is unavailable.",
        30,
      );
    }
  }
}

/**
 * Reads the client IP. The first forwarded hop is the one Vercel sets.
 *
 * @param request The incoming request.
 * @returns The IP, or `unknown` when none is present.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) {
    return first;
  }
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) {
    return real;
  }
  return "unknown";
}

/**
 * Builds the Redis key. The raw IP is not stored.
 *
 * @param ip The client IP.
 * @returns The key.
 */
export function rateLimitKey(ip: string): string {
  const hash = createHash("sha256").update(ip).digest("hex");
  return `depth:rl:${hash}`;
}

/**
 * Returns a cached sliding-window limiter for these settings.
 *
 * @param url Upstash REST URL.
 * @param token Upstash REST token.
 * @param perMinute Allowed requests per minute.
 * @returns The limiter.
 */
function limiterFor(
  url: string,
  token: string,
  perMinute: number,
): RateLimiter {
  if (
    cached &&
    cached.url === url &&
    cached.token === token &&
    cached.perMinute === perMinute
  ) {
    return cached.limiter;
  }
  const redis = new Redis({ url, token });
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(perMinute, "60 s"),
    prefix: "depth",
  });
  cached = { url, token, perMinute, limiter };
  return limiter;
}
