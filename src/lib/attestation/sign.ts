/**
 * @file Signs a depth report with the configured seed.
 */

import {
  decodePayload,
  encodePayload,
  type PayloadFields,
} from "@/lib/attestation/layout";
import { publicKeyBase58, signBytes } from "@/lib/attestation/keys";
import { getAttestationEnv } from "@/lib/env";

/** A signed attestation ready to put on a report. */
export type Attestation = {
  layout: "depth-v1";
  payload: string;
  signature: string;
  signer: string;
  issuedAt: string;
};

/**
 * Signs the report fields with the configured seed.
 *
 * @param fields Payload fields. `issuedAtSeconds` comes from the caller.
 * @returns The attestation, including the decoded issuedAt timestamp.
 */
export function signReport(fields: PayloadFields): Attestation {
  const payload = encodePayload(fields);
  const { secretKey } = getAttestationEnv();
  const signature = signBytes(payload, secretKey);
  const decoded = decodePayload(payload);
  return {
    layout: "depth-v1",
    payload: Buffer.from(payload).toString("base64"),
    signature: signature.toString("base64"),
    signer: publicKeyBase58(secretKey),
    issuedAt: new Date(decoded.issuedAtSeconds * 1000).toISOString(),
  };
}
