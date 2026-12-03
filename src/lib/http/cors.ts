/**
 * @file CORS for the paid API. No cookies are used, so any origin may call it.
 */

/** Response headers the browser is allowed to read, including the x402 challenge. */
export const EXPOSED_HEADERS =
  "PAYMENT-REQUIRED, PAYMENT-RESPONSE, PAYMENT-SIGNATURE";

/** Cache policy for report responses. Browsers and shared caches must not store them. */
export const REPORT_CACHE_CONTROL = "private, no-store";

/**
 * Copies a response and adds CORS plus the report cache policy.
 *
 * @param response The upstream response.
 * @returns A response with the public API headers.
 */
export function withApiHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-methods", "GET, OPTIONS");
  headers.set("access-control-expose-headers", EXPOSED_HEADERS);
  headers.set("cache-control", REPORT_CACHE_CONTROL);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Answers a CORS preflight.
 *
 * @returns 204 with the allow headers.
 */
export function preflight(): Response {
  const headers = new Headers();
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-methods", "GET, OPTIONS");
  headers.set(
    "access-control-allow-headers",
    "PAYMENT-SIGNATURE, CONTENT-TYPE",
  );
  headers.set("access-control-expose-headers", EXPOSED_HEADERS);
  headers.set("cache-control", REPORT_CACHE_CONTROL);
  return new Response(null, { status: 204, headers });
}
