/**
 * @file The one swap point between the report page and the real backend.
 * Replace loadReportPage with parseDepthQuery, the shared free-surface
 * limiter (20 per minute per IP, RATE_LIMIT_PER_MINUTE), and buildReport.
 * Keep the ReportPageResult shape so the page stays a renderer.
 * ponytail: mock catalog, delete fixtures.ts when buildReport is the caller.
 */

import { EDGE_MINTS } from "@/lib/example-mints";
import { isSolanaMint } from "@/lib/mint";
import { mockReports } from "@/lib/report/fixtures";

import type {
  DepthReport,
  ReportPageResult,
  TradeSide,
} from "@/lib/report/types";

/** Default trade size when the URL omits both size and size_usd. */
export const DEFAULT_SIZE_USD = 1000;

/** Largest size the query accepts. Matches docs/api.md. */
export const MAX_SIZE_USD = 1_000_000;

/** Seconds the mock asks the client to wait. The real limiter sets this. */
export const MOCK_RETRY_AFTER_SEC = 30;

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Reads one query key and rejects repeated values.
 *
 * @param params The page search params.
 * @param key The parameter name.
 * @returns The single value, undefined when absent, or null when repeated.
 */
function readParam(
  params: SearchParams,
  key: string,
): string | undefined | null {
  const value = params[key];
  if (value === undefined) {
    return undefined;
  }
  if (Array.isArray(value)) {
    if (value.length !== 1) {
      return null;
    }
    return value[0];
  }
  return value;
}

/**
 * Parses a size string. Zero, negative, huge, and non-numeric values fail.
 *
 * @param raw The size text.
 * @returns The USD size, or null when it is not allowed.
 */
function parseSize(raw: string): number | null {
  if (!/^\d+(\.\d+)?$/.test(raw)) {
    return null;
  }
  const size = Number(raw);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_SIZE_USD) {
    return null;
  }
  return size;
}

/**
 * Resolves size from `size` or `size_usd`.
 * Different numbers, or a repeated key, are invalid. Missing both uses the default.
 *
 * @param params The page search params.
 * @returns The size, or null when the query is invalid.
 */
function resolveSize(params: SearchParams): number | null {
  const size = readParam(params, "size");
  const sizeUsd = readParam(params, "size_usd");
  if (size === null || sizeUsd === null) {
    return null;
  }
  if (size === undefined && sizeUsd === undefined) {
    return DEFAULT_SIZE_USD;
  }
  const parsedSize = size === undefined ? undefined : parseSize(size);
  const parsedUsd = sizeUsd === undefined ? undefined : parseSize(sizeUsd);
  if (size !== undefined && parsedSize === null) {
    return null;
  }
  if (sizeUsd !== undefined && parsedUsd === null) {
    return null;
  }
  if (
    parsedSize !== undefined &&
    parsedUsd !== undefined &&
    parsedSize !== parsedUsd
  ) {
    return null;
  }
  return parsedSize ?? parsedUsd ?? null;
}

/**
 * Resolves the trade side. Missing means sell.
 *
 * @param params The page search params.
 * @returns The side, or null when the value is not buy or sell.
 */
function resolveSide(params: SearchParams): TradeSide | null {
  const side = readParam(params, "side");
  if (side === null) {
    return null;
  }
  if (side === undefined) {
    return "sell";
  }
  if (side === "buy" || side === "sell") {
    return side;
  }
  return null;
}

/**
 * Picks the curve point for the requested size.
 * Exact sizes win. Otherwise the nearest size on a log scale is shown.
 * This is a fixture lookup, not a price.
 *
 * @param curve The fixture curve.
 * @param sizeUsd The requested size.
 * @returns The basis-point cost to display.
 */
function costAtSize(curve: DepthReport["exitCurve"], sizeUsd: number): number {
  const exact = curve.find((point) => point.sizeUsd === sizeUsd);
  if (exact !== undefined) {
    return exact.costBps;
  }
  const first = curve[0];
  if (first === undefined) {
    return 0;
  }
  let best = first;
  let bestDistance = Math.abs(Math.log(sizeUsd) - Math.log(first.sizeUsd));
  for (const point of curve) {
    const distance = Math.abs(Math.log(sizeUsd) - Math.log(point.sizeUsd));
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best.costBps;
}

/**
 * Rewrites Selling or Buying so the sentence matches the requested side.
 *
 * @param message The fixture sentence.
 * @param side The side on this report.
 * @returns The sentence with the matching verb.
 */
function alignTradeVerb(message: string, side: TradeSide): string {
  const capitalized = side === "buy" ? "Buying" : "Selling";
  const lower = side === "buy" ? "buying" : "selling";
  return message
    .replace(/\bSelling\b/g, capitalized)
    .replace(/\bBuying\b/g, capitalized)
    .replace(/\bselling\b/g, lower)
    .replace(/\bbuying\b/g, lower);
}

/**
 * Copies a fixture and stamps the query the page was asked for.
 *
 * @param template The catalog report.
 * @param sizeUsd The accepted size.
 * @param side The accepted side.
 * @returns A report the page can render.
 */
function withQuery(
  template: DepthReport,
  sizeUsd: number,
  side: TradeSide,
): DepthReport {
  return {
    ...template,
    query: { sizeUsd, side },
    exitCostBps: costAtSize(template.exitCurve, sizeUsd),
    token: { ...template.token },
    pools: template.pools.map((entry) => ({ ...entry })),
    reasons: template.reasons.map((entry) => ({
      ...entry,
      message: alignTradeVerb(entry.message, side),
    })),
    exitCurve: template.exitCurve.map((entry) => ({ ...entry })),
    attestation: { ...template.attestation },
  };
}

/**
 * Loads the page result for a mint and a query string.
 *
 * @param input.mint The path mint. Trimmed before the address check.
 * @param input.searchParams The URL query. `size` aliases `size_usd`.
 * @returns The status the page and the proxy should honor.
 */
export async function loadReportPage(input: {
  mint: string;
  searchParams: SearchParams;
}): Promise<ReportPageResult> {
  const mint = input.mint.trim();
  if (!isSolanaMint(mint)) {
    return {
      status: 400,
      code: "INVALID_QUERY",
      detail: "Enter a Solana mint address.",
    };
  }
  const sizeUsd = resolveSize(input.searchParams);
  const side = resolveSide(input.searchParams);
  if (sizeUsd === null || side === null) {
    return {
      status: 400,
      code: "INVALID_QUERY",
      detail:
        "Size must be a positive number up to $1,000,000. Side must be buy or sell.",
    };
  }
  if (mint === EDGE_MINTS.rateLimited) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      retryAfterSec: MOCK_RETRY_AFTER_SEC,
    };
  }
  if (mint === EDGE_MINTS.upstream) {
    return {
      status: 503,
      code: "UPSTREAM_UNAVAILABLE",
      retryAfterSec: MOCK_RETRY_AFTER_SEC,
    };
  }
  if (mint === EDGE_MINTS.noLiquidity) {
    return { status: 422, code: "NO_LIQUIDITY", mint };
  }
  const template = mockReports().get(mint);
  if (template === undefined) {
    return { status: 404, code: "TOKEN_NOT_FOUND" };
  }
  return { status: 200, report: withQuery(template, sizeUsd, side) };
}
