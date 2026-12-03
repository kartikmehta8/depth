/**
 * @file Sets cache headers for report pages, and 400 for a query that fails
 * before any report is built.
 * This file does not call the rate limiter or buildReport. The page does,
 * once. Calling them here as well would count the free limiter twice.
 */

import { NextResponse } from "next/server";

import { parseDepthQuery } from "@/lib/http/parse-depth-query";

import type { NextRequest } from "next/server";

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
    return NextResponse.next({ status: 400, headers });
  }
  return NextResponse.next({ headers });
}

export const config = {
  matcher: "/t/:path*",
};
