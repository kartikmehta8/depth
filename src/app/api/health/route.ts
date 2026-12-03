/**
 * @file Liveness check. It reads no config and touches no upstream service.
 */

export const runtime = "nodejs";

/**
 * Reports that the process can serve HTTP.
 *
 * @returns 200 and `{ "status": "ok" }`.
 */
export function GET(): Response {
  return Response.json({ status: "ok" });
}
