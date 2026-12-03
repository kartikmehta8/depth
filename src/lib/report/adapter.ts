/**
 * @file Loads one report page from the shared query parser, limiter, and builder.
 * The proxy must not call this. A second call would count the free limiter twice.
 */

import { parseDepthQuery } from "@/lib/http/parse-depth-query";
import {
  enforceRateLimitForCurrentRequest,
  RateLimitError,
} from "@/lib/http/rate-limit";
import { buildReport } from "@/lib/report/build-report";
import { ReportError } from "@/lib/report/types";

import type { ReportPageResult } from "@/lib/report/types";

type SearchParams = Record<string, string | string[] | undefined>;

const UPSTREAM_RETRY_SEC = 30;

/**
 * Copies page search params into a URLSearchParams and sets the path mint.
 *
 * @param mint The mint from the route, already trimmed.
 * @param params The page query. Repeated keys stay repeated.
 * @returns Params the shared parser accepts. `size` aliases `size_usd`.
 */
function toSearchParams(mint: string, params: SearchParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "mint" || value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
      continue;
    }
    search.append(key, value);
  }
  search.set("mint", mint);
  return search;
}

/**
 * Maps a builder or limiter failure onto the page result.
 *
 * @param error The thrown value.
 * @param mint The path mint, used on the empty-pool result.
 * @returns The status the page renders.
 */
function failureResult(error: unknown, mint: string): ReportPageResult {
  if (error instanceof RateLimitError) {
    if (error.status === 429) {
      return {
        status: 429,
        code: "RATE_LIMITED",
        retryAfterSec: error.retryAfterSeconds,
      };
    }
    return {
      status: 503,
      code: "UPSTREAM_UNAVAILABLE",
      retryAfterSec: error.retryAfterSeconds,
    };
  }
  if (error instanceof ReportError) {
    if (error.status === 404 || error.code === "TOKEN_NOT_FOUND") {
      return { status: 404, code: "TOKEN_NOT_FOUND" };
    }
    if (error.status === 422 || error.code === "NO_LIQUIDITY") {
      return { status: 422, code: "NO_LIQUIDITY", mint };
    }
    return {
      status: 503,
      code: "UPSTREAM_UNAVAILABLE",
      retryAfterSec: error.retryAfterSeconds ?? UPSTREAM_RETRY_SEC,
    };
  }
  return {
    status: 503,
    code: "UPSTREAM_UNAVAILABLE",
    retryAfterSec: UPSTREAM_RETRY_SEC,
  };
}

/**
 * Loads the page result for a mint and a query string.
 * A valid query is rate limited once, then built with the limiter skipped
 * inside `buildReport` so this request is not counted twice.
 *
 * @param input.mint The path mint. Trimmed before the address check.
 * @param input.searchParams The URL query. `size` aliases `size_usd`.
 * @returns The status the page should render.
 */
export async function loadReportPage(input: {
  mint: string;
  searchParams: SearchParams;
}): Promise<ReportPageResult> {
  const mint = input.mint.trim();
  const parsed = parseDepthQuery(toSearchParams(mint, input.searchParams));
  if (!parsed.ok) {
    return {
      status: 400,
      code: "INVALID_QUERY",
      detail: parsed.failure.detail,
    };
  }
  try {
    await enforceRateLimitForCurrentRequest();
    const report = await buildReport({
      mint: parsed.query.mint,
      sizeUsd: parsed.query.sizeUsd,
      side: parsed.query.side,
      countRateLimit: false,
    });
    return { status: 200, report };
  } catch (error) {
    return failureResult(error, mint);
  }
}
