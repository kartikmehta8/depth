/**
 * @file RFC 9457 problem responses for the API.
 */

/** Stable problem codes the clients branch on. */
export type ProblemCode =
  | "INVALID_QUERY"
  | "TOKEN_NOT_FOUND"
  | "NO_LIQUIDITY"
  | "UPSTREAM_UNAVAILABLE"
  | "PAYMENTS_NOT_CONFIGURED"
  | "RATE_LIMITED"
  | "RATE_LIMIT_UNAVAILABLE";

/**
 * Builds an application/problem+json response.
 * The detail is a fixed sentence. It never includes a stack or an upstream body.
 *
 * @param status HTTP status.
 * @param code Stable machine code.
 * @param detail Short explanation safe to show.
 * @param retryAfterSeconds When set, adds a Retry-After header.
 * @returns The response.
 */
export function problem(
  status: number,
  code: ProblemCode,
  detail: string,
  retryAfterSeconds?: number,
): Response {
  const headers = new Headers({ "content-type": "application/problem+json" });
  if (retryAfterSeconds !== undefined) {
    headers.set("retry-after", String(retryAfterSeconds));
  }
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: titleFor(status),
      status,
      detail,
      code,
    }),
    { status, headers },
  );
}

/**
 * Maps a status to a short title.
 *
 * @param status HTTP status.
 * @returns The title.
 */
function titleFor(status: number): string {
  if (status === 400) {
    return "Bad Request";
  }
  if (status === 404) {
    return "Not Found";
  }
  if (status === 422) {
    return "Unprocessable Content";
  }
  if (status === 429) {
    return "Too Many Requests";
  }
  return "Service Unavailable";
}
