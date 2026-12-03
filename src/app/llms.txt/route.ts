/**
 * @file Serves llms.txt built from the OpenAPI document.
 */

import { llmsText } from "@/lib/docs/openapi";
import { getPublicEnv } from "@/lib/env";
import { rateLimitedResponse } from "@/lib/http/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reads the public site URL. Outside production, a missing value uses localhost.
 *
 * @returns The origin used in llms.txt links.
 */
function resolveSiteUrl(): string {
  try {
    return getPublicEnv().siteUrl;
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }
    return "http://localhost:3000";
  }
}

/**
 * Returns the agent docs, rate limited.
 *
 * @param request The incoming request.
 * @returns Plain text or a problem.
 */
export async function GET(request: Request): Promise<Response> {
  const blocked = await rateLimitedResponse(request);
  if (blocked) {
    return blocked;
  }
  return new Response(llmsText(resolveSiteUrl()), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
