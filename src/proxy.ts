/**
 * @file Sets cache and status headers for report pages before they render.
 * The page renders the body. This only stamps the HTTP status and Retry-After.
 */

import { NextResponse } from "next/server";

import { loadReportPage } from "@/lib/report/adapter";

import type { NextRequest } from "next/server";

/**
 * Collects query keys, including repeats, for the adapter.
 *
 * @param url The request URL.
 * @returns A search-param record. Repeated keys stay arrays.
 */
function searchRecord(url: URL): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    const first = values[0];
    if (first === undefined) {
      continue;
    }
    record[key] = values.length === 1 ? first : values;
  }
  return record;
}

/**
 * Stamps Cache-Control on every report response, and the error status when
 * the page is not a normal report or a not-found.
 *
 * @param request The incoming request.
 * @returns The response headers for the report route.
 */
export async function proxy(request: NextRequest) {
  const rawMint = request.nextUrl.pathname.split("/").filter(Boolean)[1] ?? "";
  const headers = new Headers();
  headers.set("Cache-Control", "private, no-store");
  let mint: string;
  try {
    mint = decodeURIComponent(rawMint);
  } catch {
    return NextResponse.next({ status: 400, headers });
  }
  try {
    const result = await loadReportPage({
      mint,
      searchParams: searchRecord(request.nextUrl),
    });
    if (result.status === 429 || result.status === 503) {
      headers.set("Retry-After", String(result.retryAfterSec));
    }
    if (result.status === 200) {
      return NextResponse.next({ headers });
    }
    return NextResponse.next({ status: result.status, headers });
  } catch {
    headers.set("Retry-After", "30");
    return NextResponse.next({ status: 503, headers });
  }
}

export const config = {
  matcher: "/t/:path*",
};
