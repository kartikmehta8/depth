/**
 * @file Attestation fields. Layout and signer stay open. Payload stays closed.
 */

import { CopyJsonButton } from "@/components/CopyJsonButton";
import { formatTimestamp } from "@/lib/format";

import type { ReportAttestation } from "@/lib/report/types";

/**
 * Shortens a long mono value in the middle. The title holds the full text.
 *
 * @param value The full mint, signer, or payload.
 * @returns A shortened label.
 */
function midTruncate(value: string): string {
  if (value.length <= 18) {
    return value;
  }
  return `${value.slice(0, 8)}...${value.slice(-8)}`;
}

/**
 * Shows the signed fields a reader can check later.
 * Payload and signature stay inside details so the page is not a wall of base64.
 *
 * @param props.attestation The attestation block from the report.
 * @returns The open fields and the closed payload.
 */
export function AttestationDetails({
  attestation,
}: {
  attestation: ReportAttestation;
}) {
  return (
    <section
      id="attestation"
      aria-labelledby="attestation-heading"
      className="stack"
    >
      <h2 id="attestation-heading" className="section-title">
        Attestation
      </h2>
      <p className="meta">
        Signed payload. A Solana program verifies it. This page does not.
      </p>
      <dl className="surface grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="faint">Layout</dt>
          <dd className="font-mono">{attestation.layout}</dd>
        </div>
        <div>
          <dt className="faint">Issued</dt>
          <dd>{formatTimestamp(attestation.issuedAt)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="faint">Signer</dt>
          <dd className="flex flex-wrap items-center gap-3">
            <span className="font-mono" title={attestation.signer}>
              {midTruncate(attestation.signer)}
            </span>
            <CopyJsonButton
              json={attestation.signer}
              label="Copy signer"
              tone="quiet"
            />
          </dd>
        </div>
      </dl>
      <details className="surface">
        <summary className="min-h-11 cursor-pointer">
          Payload and signature
        </summary>
        <dl className="mt-3 stack">
          <div>
            <dt className="faint">Payload</dt>
            <dd className="break-all font-mono text-sm">
              {attestation.payload}
            </dd>
          </div>
          <div>
            <dt className="faint">Signature</dt>
            <dd className="break-all font-mono text-sm">
              {attestation.signature}
            </dd>
          </div>
        </dl>
      </details>
    </section>
  );
}
