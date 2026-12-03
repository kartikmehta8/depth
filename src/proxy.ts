/**
 * @file Sets cache headers for report pages, and 400 for a query that fails
 * before any report is built.
 * This file does not call the rate limiter or buildReport. The page does,
 * once. Calling them here as well would count the free limiter twice.
 * It does forward the path mint so the not-found page can echo it.
 */

import { NextResponse } from "next/server";

import { parseDepthQuery } from "@/lib/http/parse-depth-query";
import { MAX_MINT_INPUT_LENGTH } from "@/lib/mint";

import type { NextRequest } from "next/server";

const MINT_HEADER = "x-depth-mint";

/**
 * Copies the incoming headers and replaces any client mint header.
 * Control characters are removed so the value cannot break the header.
 *
 * @param request The incoming request.
 * @param mint The decoded path mint.
 * @returns Headers for the forwarded request.
 */
function requestWithMint(request: NextRequest, mint: string): Headers {
  const headers = new Headers(request.headers);
  const safe = mint
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, MAX_MINT_INPUT_LENGTH);
  headers.set(MINT_HEADER, safe);
  return headers;
}

/**
 * Continues to the page with cache headers and the mint header.
 *
 * @param request The incoming request.
 * @param mint The decoded path mint.
 * @param status Optional document status. Omitted when the query parsed.
 * @returns The proxy response.
 */
function continueWith(request: NextRequest, mint: string, status?: number) {
  const headers = new Headers();
  headers.set("Cache-Control", "private, no-store");
  return NextResponse.next({
    headers,
    ...(status === undefined ? {} : { status }),
    request: { headers: requestWithMint(request, mint) },
  });
}

/**
 * Stamps Cache-Control on every report response.
 * A mint or query the shared parser rejects is HTTP 400. Token lookup,
 * liquidity, rate limit, and upstream status are decided by the page.
 *
 * @param request The incoming request.
 * @returns The response headers for the report route.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers();
  headers.set("Cache-Control", "private, no-store");
  const rawMint = request.nextUrl.pathname.split("/").filter(Boolean)[1] ?? "";
  let mint: string;
  try {
    mint = decodeURIComponent(rawMint).trim();
  } catch {
    return NextResponse.next({ status: 400, headers });
  }
  const params = new URLSearchParams(request.nextUrl.searchParams);
  params.delete("mint");
  params.set("mint", mint);
  const parsed = parseDepthQuery(params);
  if (!parsed.ok) {
    return continueWith(request, mint, 400);
  }
  return continueWith(request, mint);
}

export const config = {
  matcher: "/t/:path*",
};
