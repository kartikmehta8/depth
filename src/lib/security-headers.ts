/**
 * @file Security headers applied to every response.
 * The CSP allows inline scripts and styles on purpose. Nonces would force
 * dynamic rendering for the whole app.
 */

/** Content-Security-Policy value sent on every response. */
export const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

/** Header pairs Next.js attaches to every route. */
export const securityHeaders: { key: string; value: string }[] = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

/**
 * Returns the header rule Next.js applies to every path.
 *
 * @returns One rule whose source matches every route.
 */
export function securityHeaderRules(): {
  source: string;
  headers: typeof securityHeaders;
}[] {
  return [{ source: "/:path*", headers: securityHeaders }];
}
