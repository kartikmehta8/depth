/**
 * @file Shared query parser for the paid API, MCP, and the report page.
 * `size_usd` is the API name. `size` is an alias for the page URL.
 */

import { isAddress } from "@solana/kit";

/** A parsed depth query. */
export type DepthQuery = {
  mint: string;
  sizeUsd: number;
  side: "buy" | "sell";
};

/** Why a query was rejected. The detail is safe to return to the client. */
export type QueryFailure = {
  detail: string;
};

/** Query names the paid API, MCP, and OpenAPI must stay aligned on. */
export const DEPTH_QUERY_PARAMETERS = [
  "mint",
  "size_usd",
  "size",
  "side",
] as const;

const MAX_SIZE_USD = 1_000_000;
const DEFAULT_SIZE_USD = 1_000;

/**
 * Parses a depth query from search params.
 *
 * @param searchParams The URL search params.
 * @returns The query, or a failure detail.
 */
export function parseDepthQuery(
  searchParams: URLSearchParams,
): { ok: true; query: DepthQuery } | { ok: false; failure: QueryFailure } {
  const repeated = DEPTH_QUERY_PARAMETERS.find(
    (name) => searchParams.getAll(name).length > 1,
  );
  if (repeated !== undefined) {
    return {
      ok: false,
      failure: { detail: `Repeated query parameter ${repeated}.` },
    };
  }
  const mint = searchParams.get("mint")?.trim() ?? "";
  if (!isAddress(mint)) {
    return { ok: false, failure: { detail: "mint must be a Solana address." } };
  }
  const sizeResult = readSize(searchParams);
  if (!sizeResult.ok) {
    return sizeResult;
  }
  const sideRaw = searchParams.get("side");
  const side = sideRaw === null || sideRaw === "" ? "sell" : sideRaw;
  if (side !== "buy" && side !== "sell") {
    return { ok: false, failure: { detail: "side must be buy or sell." } };
  }
  return { ok: true, query: { mint, sizeUsd: sizeResult.sizeUsd, side } };
}

/**
 * Reads the trade size from `size_usd` or the `size` alias.
 *
 * @param searchParams The URL search params.
 * @returns The size, or a failure.
 */
function readSize(
  searchParams: URLSearchParams,
): { ok: true; sizeUsd: number } | { ok: false; failure: QueryFailure } {
  const primary = searchParams.get("size_usd");
  const alias = searchParams.get("size");
  if (primary !== null && alias !== null && primary !== alias) {
    return { ok: false, failure: { detail: "size_usd and size disagree." } };
  }
  const raw = primary ?? alias;
  if (raw === null || raw.trim() === "") {
    return { ok: true, sizeUsd: DEFAULT_SIZE_USD };
  }
  const sizeUsd = Number(raw);
  if (!Number.isFinite(sizeUsd) || sizeUsd <= 0 || sizeUsd > MAX_SIZE_USD) {
    return {
      ok: false,
      failure: { detail: "size_usd must be a positive number up to 1000000." },
    };
  }
  return { ok: true, sizeUsd };
}
