/**
 * @file Public signer key. Free, no paywall.
 */

import { publicKeyBase58 } from "@/lib/attestation/keys";
import { withApiHeaders } from "@/lib/http/cors";
import { problem } from "@/lib/http/problem";
import { getAttestationEnv } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the base58 public key for the configured seed.
 *
 * @returns The signer, or 503 when the seed is missing or invalid.
 */
export function GET(): Response {
  try {
    const { secretKey } = getAttestationEnv();
    return withApiHeaders(
      Response.json({ signer: publicKeyBase58(secretKey) }),
    );
  } catch {
    return withApiHeaders(
      problem(
        503,
        "PAYMENTS_NOT_CONFIGURED",
        "Attestation signing is not configured.",
      ),
    );
  }
}
