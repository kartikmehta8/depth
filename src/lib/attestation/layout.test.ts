/**
 * @file Round trip and edge cases for the depth-v1 payload.
 */

import { expect, test } from "vitest";

import {
  decodePayload,
  encodePayload,
  PAYLOAD_BYTES,
  toCents,
  type PayloadFields,
} from "@/lib/attestation/layout";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

/**
 * Builds a known payload.
 *
 * @param overrides Fields to replace.
 * @returns The fields.
 */
function fields(overrides: Partial<PayloadFields> = {}): PayloadFields {
  return {
    mint: MINT,
    issuedAtSeconds: 1_700_000_000,
    sizeUsd: 5000,
    side: "sell",
    exitCostBps: 930,
    manipulationCostUsd: 4893.12,
    confidence: 80,
    verdict: "ok",
    ...overrides,
  };
}

test("round trips the mint, size, side, costs, confidence, and verdict", () => {
  const encoded = encodePayload(fields());
  const decoded = decodePayload(encoded);

  expect(encoded).toHaveLength(PAYLOAD_BYTES);
  expect(decoded.mint).toBe(MINT);
  expect(decoded.issuedAtSeconds).toBe(1_700_000_000);
  expect(decoded.sizeUsdCents).toBe(500_000n);
  expect(decoded.side).toBe("sell");
  expect(decoded.exitCostBps).toBe(930);
  expect(decoded.manipulationCostUsdCents).toBe(489_312n);
  expect(decoded.confidence).toBe(80);
  expect(decoded.verdict).toBe("ok");
  expect(encoded[0]).toBe(1);
  expect(encoded[49]).toBe(1);
  expect(encoded[61]).toBe(0);
});

test("stores exit cost above 10,000 bps as 10,000", () => {
  expect(
    decodePayload(encodePayload(fields({ exitCostBps: 12_000 }))).exitCostBps,
  ).toBe(10_000);
});

test("rounds fractional cents half up and caps at the u64 maximum", () => {
  expect(toCents(1.005)).toBe(101n);
  expect(toCents(1.004)).toBe(100n);
  expect(toCents(Number.MAX_VALUE)).toBe((1n << 64n) - 1n);
});

test("rejects a negative amount", () => {
  expect(() => toCents(-1)).toThrow(RangeError);
});

test("rejects a payload that is not 62 bytes or has an unknown version", () => {
  expect(() => decodePayload(new Uint8Array(10))).toThrow(/62 bytes/);
  const bytes = encodePayload(fields());
  bytes[0] = 9;
  expect(() => decodePayload(bytes)).toThrow(/version/);
});
