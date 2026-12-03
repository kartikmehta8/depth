/**
 * @file Sign, verify, tamper, and Web Crypto cross-check.
 */

import { spawnSync } from "node:child_process";
import { webcrypto } from "node:crypto";

import { afterEach, expect, test } from "vitest";

import { encodePayload } from "@/lib/attestation/layout";
import { publicKeyBase58, verifyAttestation } from "@/lib/attestation/keys";
import { signReport } from "@/lib/attestation/sign";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const SEED = Buffer.alloc(32, 9).toString("base64");

afterEach(() => {
  delete process.env.ATTESTATION_SECRET_KEY;
});

test("signs a payload that verifies, and fails when any byte changes", async () => {
  process.env.ATTESTATION_SECRET_KEY = SEED;
  const attestation = signReport({
    mint: MINT,
    issuedAtSeconds: 1_700_000_000,
    sizeUsd: 1_000,
    side: "buy",
    exitCostBps: 100,
    manipulationCostUsd: 20_000,
    confidence: 90,
    verdict: "caution",
  });

  expect(
    verifyAttestation(
      attestation.payload,
      attestation.signature,
      attestation.signer,
    ),
  ).toBe(true);
  expect(attestation.issuedAt).toBe("2023-11-14T22:13:20.000Z");
  expect(attestation.signer).toBe(publicKeyBase58(SEED));

  const payload = Buffer.from(attestation.payload, "base64");
  payload[10] = (payload[10] ?? 0) ^ 1;
  expect(
    verifyAttestation(
      payload.toString("base64"),
      attestation.signature,
      attestation.signer,
    ),
  ).toBe(false);
  const signature = Buffer.from(attestation.signature, "base64");
  signature[0] = (signature[0] ?? 0) ^ 1;
  expect(
    verifyAttestation(
      attestation.payload,
      signature.toString("base64"),
      attestation.signer,
    ),
  ).toBe(false);

  const raw = (await import("@solana/kit"))
    .getBase58Encoder()
    .encode(attestation.signer);
  const key = await webcrypto.subtle.importKey(
    "raw",
    raw,
    { name: "Ed25519" },
    false,
    ["verify"],
  );
  const ok = await webcrypto.subtle.verify(
    "Ed25519",
    key,
    Buffer.from(attestation.signature, "base64"),
    Buffer.from(attestation.payload, "base64"),
  );
  expect(ok).toBe(true);
});

test("two key generations differ and warn to keep the seed private", () => {
  const run = () =>
    spawnSync("pnpm", ["exec", "tsx", "scripts/generate-keys.ts"], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
  const first = run();
  const second = run();

  expect(first.status).toBe(0);
  expect(first.stdout).not.toBe(second.stdout);
  expect(first.stderr).toContain("Keep this seed out of chat");
});

test("a bad seed names the variable and does not include the value", () => {
  expect(() => publicKeyBase58("not-32-bytes")).toThrow(
    "Invalid environment variable ATTESTATION_SECRET_KEY",
  );
  try {
    publicKeyBase58("not-32-bytes");
  } catch (error) {
    expect(error instanceof Error ? error.message : "").not.toContain(
      "not-32-bytes",
    );
  }
});

test("encode uses the injected timestamp", () => {
  const payload = encodePayload({
    mint: MINT,
    issuedAtSeconds: 42,
    sizeUsd: 1,
    side: "sell",
    exitCostBps: 1,
    manipulationCostUsd: 1,
    confidence: 1,
    verdict: "avoid",
  });
  const view = new DataView(payload.buffer);
  expect(view.getBigInt64(33, true)).toBe(42n);
});
