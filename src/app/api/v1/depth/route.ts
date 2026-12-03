/**
 * @file Paid depth report. Unpaid calls get 402. Bad queries are not charged.
 */

import { NextResponse, type NextRequest } from "next/server";

import { preflight, withApiHeaders } from "@/lib/http/cors";
import { parseDepthQuery } from "@/lib/http/parse-depth-query";
import { problem } from "@/lib/http/problem";
import { paywallFor, readPaymentEnv } from "@/lib/http/x402";
import { log } from "@/lib/log";
import { buildReport } from "@/lib/report/build-report";
import { ReportError } from "@/lib/report/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Answers CORS preflight for the paid route.
 *
 * @returns 204 with the allow headers.
 */
export function OPTIONS(): Response {
  return preflight();
}

/**
 * Builds the report. Payment is enforced by the wrapper, not here.
 *
 * @param request The incoming request.
 * @returns The report or a problem.
 */
export async function handleDepthGet(
  request: NextRequest,
): Promise<NextResponse> {
  const started = Date.now();
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const parsed = parseDepthQuery(request.nextUrl.searchParams);
  if (!parsed.ok) {
    log("info", "depth request", {
      requestId,
      status: 400,
      latencyMs: Date.now() - started,
    });
    return toNext(problem(400, "INVALID_QUERY", parsed.failure.detail));
  }
  try {
    const report = await buildReport({
      ...parsed.query,
      countRateLimit: false,
    });
    log("info", "depth request", {
      requestId,
      mint: parsed.query.mint,
      status: 200,
      latencyMs: Date.now() - started,
    });
    return NextResponse.json(report);
  } catch (error) {
    const reportError =
      error instanceof ReportError
        ? error
        : new ReportError(
            503,
            "UPSTREAM_UNAVAILABLE",
            "The report could not be built.",
            30,
          );
    log("info", "depth request", {
      requestId,
      mint: parsed.query.mint,
      status: reportError.status,
      latencyMs: Date.now() - started,
    });
    return toNext(
      problem(
        reportError.status,
        reportError.code,
        reportError.message,
        reportError.retryAfterSeconds,
      ),
    );
  }
}

/**
 * Serves the paid route. Missing payment config fails closed with 503.
 *
 * @param request The incoming request.
 * @returns The paywall response.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const payment = readPaymentEnv();
  if (payment === null) {
    return toNext(
      problem(503, "PAYMENTS_NOT_CONFIGURED", "Payments are not configured."),
    );
  }
  const guarded = paywallFor(handleDepthGet, payment);
  return toNext(await guarded(request));
}

/**
 * Converts a web Response into a NextResponse and adds the public API headers.
 *
 * @param response The response to send.
 * @returns The Next response.
 */
function toNext(response: Response): NextResponse {
  const wrapped = withApiHeaders(response);
  return new NextResponse(wrapped.body, {
    status: wrapped.status,
    headers: wrapped.headers,
  });
}
