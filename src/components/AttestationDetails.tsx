/**
 * @file Attestation fields. The page prints them and does not verify them.
 */

import { formatTimestamp } from "@/lib/format";

import type { ReportAttestation } from "@/lib/report/types";

/**
 * Shows the signed payload fields a Solana program can check later.
 *
 * @param props.attestation The attestation block from the report.
 * @returns The definition list.
 */
export function AttestationDetails({
  attestation,
}: {
  attestation: ReportAttestation;
}) {
  return (
    <section
      aria-labelledby="attestation-heading"
      className="flex flex-col gap-3"
    >
      <h2 id="attestation-heading" className="text-lg font-medium">
        Attestation
      </h2>
      <p className="text-sm text-muted">
        Signed payload. A Solana program verifies it. This page does not.
      </p>
      <dl className="grid gap-4 rounded-card border border-border bg-raised p-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Layout</dt>
          <dd className="font-mono">{attestation.layout}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Issued</dt>
          <dd className="font-mono">{formatTimestamp(attestation.issuedAt)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">Signer</dt>
          <dd className="break-all font-mono text-sm">{attestation.signer}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">Payload</dt>
          <dd className="break-all font-mono text-sm">{attestation.payload}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">Signature</dt>
          <dd className="break-all font-mono text-sm">
            {attestation.signature}
          </dd>
        </div>
      </dl>
    </section>
  );
}
