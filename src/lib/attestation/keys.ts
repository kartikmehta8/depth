/**
 * @file Ed25519 key loading from a 32-byte seed. No environment access.
 */

import {
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

import { getBase58Decoder, getBase58Encoder } from "@solana/kit";

const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/**
 * Loads the Ed25519 private key from the base64 seed.
 *
 * @param seedBase64 The 32-byte seed, base64.
 * @returns The private key.
 * @throws {Error} When the seed is not 32 bytes. The value is not included.
 */
export function privateKeyFromSeed(seedBase64: string): KeyObject {
  const seed = Buffer.from(seedBase64, "base64");
  if (seed.length !== 32) {
    throw new Error(
      "Invalid environment variable ATTESTATION_SECRET_KEY. Expected base64 for 32 bytes.",
    );
  }
  return createPrivateKey({
    key: Buffer.concat([PKCS8_PREFIX, seed]),
    format: "der",
    type: "pkcs8",
  });
}

/**
 * Returns the base58 public key for a seed.
 *
 * @param seedBase64 The 32-byte seed, base64.
 * @returns The base58 public key.
 */
export function publicKeyBase58(seedBase64: string): string {
  return getBase58Decoder().decode(
    publicKeyBytes(privateKeyFromSeed(seedBase64)),
  );
}

/**
 * Signs payload bytes.
 *
 * @param payload The bytes to sign.
 * @param seedBase64 The 32-byte seed.
 * @returns The 64-byte signature.
 */
export function signBytes(payload: Uint8Array, seedBase64: string): Buffer {
  return sign(null, payload, privateKeyFromSeed(seedBase64));
}

/**
 * Checks a signature over the payload bytes.
 *
 * @param payloadB64 Base64 payload.
 * @param signatureB64 Base64 signature.
 * @param signerBase58 Base58 public key.
 * @returns True when the signature matches.
 */
export function verifyAttestation(
  payloadB64: string,
  signatureB64: string,
  signerBase58: string,
): boolean {
  let raw: Uint8Array;
  try {
    raw = new Uint8Array(getBase58Encoder().encode(signerBase58));
  } catch {
    return false;
  }
  const payload = Buffer.from(payloadB64, "base64");
  const signature = Buffer.from(signatureB64, "base64");
  if (raw.length !== 32 || signature.length !== 64) {
    return false;
  }
  const key = createPublicKey({
    key: Buffer.concat([SPKI_PREFIX, raw]),
    format: "der",
    type: "spki",
  });
  return verify(null, payload, key, signature);
}

/**
 * Reads the 32-byte raw public key from a Node private key.
 *
 * @param key The private key.
 * @returns The raw public key.
 */
function publicKeyBytes(key: KeyObject): Uint8Array {
  const jwk = createPublicKey(key).export({ format: "jwk" }) as { x?: string };
  if (jwk.x === undefined) {
    throw new Error("Ed25519 public key is missing.");
  }
  return new Uint8Array(Buffer.from(jwk.x, "base64url"));
}
