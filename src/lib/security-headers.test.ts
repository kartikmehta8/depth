/**
 * @file Tests that every response is configured with the security headers.
 */

import { expect, test } from "vitest";

import nextConfig from "../../next.config";
import { securityHeaders } from "@/lib/security-headers";

test("sends the required security headers on every path", () => {
  expect(nextConfig.headers).toBeDefined();
  const rules = nextConfig.headers?.();

  expect(rules).toEqual([{ source: "/:path*", headers: securityHeaders }]);
  const headers = new Map(
    securityHeaders.map((header) => [header.key, header.value]),
  );
  expect(headers.get("Content-Security-Policy")).toBe(
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(headers.get("Referrer-Policy")).toBe(
    "strict-origin-when-cross-origin",
  );
  expect(headers.get("X-Frame-Options")).toBe("DENY");
  expect(headers.get("Permissions-Policy")).toBe(
    "camera=(), microphone=(), geolocation=()",
  );
  expect(headers.get("Strict-Transport-Security")).toBe(
    "max-age=63072000; includeSubDomains; preload",
  );
});
