/**
 * @file Serves the OpenAPI document.
 */

import { openApiDocument } from "@/lib/docs/openapi";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the OpenAPI document, rate limited.
 *
 * @param request The incoming request.
 * @returns JSON or a problem.
 */
export async function GET(request: Request): Promise<Response> {
  const blocked = await rateLimitedResponse(request);
  if (blocked) {
    return blocked;
  }
  return Response.json(openApiDocument);
}
