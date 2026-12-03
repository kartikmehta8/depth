/**
 * @file Prints a new Ed25519 seed and its public key.
 * This is the only command that prints a secret, and only on purpose.
 */

import { randomBytes } from "node:crypto";

import { publicKeyBase58 } from "../src/lib/attestation/keys";

const seed = randomBytes(32).toString("base64");
const signer = publicKeyBase58(seed);

process.stderr.write(
  "Keep this seed out of chat, git, and logs. Put it in ATTESTATION_SECRET_KEY.\n",
);
process.stdout.write(`ATTESTATION_SECRET_KEY=${seed}\n`);
process.stdout.write(`signer=${signer}\n`);
