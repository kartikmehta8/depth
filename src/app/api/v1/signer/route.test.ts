/**
 * @file Signer route tests.
 */

import { afterEach, expect, test } from "vitest";

import { GET } from "@/app/api/v1/signer/route";
import { publicKeyBase58 } from "@/lib/attestation/keys";

const SEED = Buffer.alloc(32, 4).toString("base64");

afterEach(() => {
  delete process.env.ATTESTATION_SECRET_KEY;
});

test("returns the public key for the configured seed", async () => {
  process.env.ATTESTATION_SECRET_KEY = SEED;

  const response = GET();

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({
    signer: publicKeyBase58(SEED),
  });
});

test("returns 503 when the seed is missing and does not echo a value", async () => {
  process.env.ATTESTATION_SECRET_KEY = "abc";

  const response = GET();
  const body = (await response.json()) as { detail: string };

  expect(response.status).toBe(503);
  expect(body.detail).not.toContain("abc");
});
