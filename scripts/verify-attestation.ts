/**
 * @file Checks a saved report file and prints valid or invalid.
 */

import { readFileSync } from "node:fs";

import { decodePayload } from "../src/lib/attestation/layout";
import { verifyAttestation } from "../src/lib/attestation/keys";

const file = process.argv[2];
if (file === undefined) {
  process.stderr.write("Usage: pnpm attest:verify <report.json>\n");
  process.exit(1);
}

const report = JSON.parse(readFileSync(file, "utf8")) as {
  attestation?: { payload?: string; signature?: string; signer?: string };
};
const attestation = report.attestation;
if (
  attestation?.payload === undefined ||
  attestation.signature === undefined ||
  attestation.signer === undefined
) {
  process.stderr.write("invalid\n");
  process.exit(1);
}

const ok = verifyAttestation(
  attestation.payload,
  attestation.signature,
  attestation.signer,
);
if (!ok) {
  process.stderr.write("invalid\n");
  process.exit(1);
}

const decoded = decodePayload(Buffer.from(attestation.payload, "base64"));
process.stdout.write("valid\n");
process.stdout.write(
  `${decoded.mint} sizeUsd=${decoded.sizeUsd} side=${decoded.side} exitCostBps=${decoded.exitCostBps} manipulationCostUsd=${decoded.manipulationCostUsd} confidence=${decoded.confidence} verdict=${decoded.verdict}\n`,
);
