/**
 * @file Binary layout depth-v1. 62 bytes, little-endian, for Ed25519 signing.
 */

import { address, getAddressEncoder, getBase58Decoder } from "@solana/kit";

import type { TradeSide } from "@/lib/depth/types";
import type { Verdict } from "@/lib/signals/assess-token";

/** Byte length of a depth-v1 payload. */
export const PAYLOAD_BYTES = 62;

const VERSION = 1;
const U64_MAX = (1n << 64n) - 1n;
const SIDE: Record<TradeSide, number> = { buy: 0, sell: 1 };
const VERDICT: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };
const SIDE_BY_BYTE: TradeSide[] = ["buy", "sell"];
const VERDICT_BY_BYTE: Verdict[] = ["ok", "caution", "avoid"];

/** Fields packed into a depth-v1 payload. */
export type PayloadFields = {
  mint: string;
  issuedAtSeconds: number;
  sizeUsd: number;
  side: TradeSide;
  exitCostBps: number;
  manipulationCostUsd: number;
  confidence: number;
  verdict: Verdict;
};

/** Fields read back from a payload. */
export type DecodedPayload = PayloadFields & {
  sizeUsdCents: bigint;
  manipulationCostUsdCents: bigint;
};

/**
 * Encodes a report into the 62-byte payload.
 * Exit cost above 10,000 bps is stored as 10,000. Cents use half-up rounding.
 *
 * @param fields The values to pack.
 * @returns The payload bytes.
 * @throws {RangeError} When a money value is negative or not finite.
 */
export function encodePayload(fields: PayloadFields): Uint8Array {
  const bytes = new Uint8Array(PAYLOAD_BYTES);
  const view = new DataView(bytes.buffer);
  bytes[0] = VERSION;
  bytes.set(getAddressEncoder().encode(address(fields.mint)), 1);
  view.setBigInt64(33, BigInt(Math.trunc(fields.issuedAtSeconds)), true);
  view.setBigUint64(41, toCents(fields.sizeUsd), true);
  const side = SIDE[fields.side];
  const verdict = VERDICT[fields.verdict];
  bytes[49] = side;
  view.setUint16(
    50,
    Math.min(10_000, Math.max(0, Math.round(fields.exitCostBps))),
    true,
  );
  view.setBigUint64(52, toCents(fields.manipulationCostUsd), true);
  bytes[60] = Math.min(255, Math.max(0, Math.round(fields.confidence)));
  bytes[61] = verdict;
  return bytes;
}

/**
 * Decodes a depth-v1 payload.
 *
 * @param payload The raw bytes.
 * @returns The fields.
 * @throws {Error} When the length is not 62 or the version byte is not 1.
 */
export function decodePayload(payload: Uint8Array): DecodedPayload {
  if (payload.length !== PAYLOAD_BYTES) {
    throw new Error(`Payload must be ${PAYLOAD_BYTES} bytes.`);
  }
  const bytes = payload;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== VERSION) {
    throw new Error("Unknown payload version.");
  }
  const mintBytes = bytes.subarray(1, 33);
  const sizeUsdCents = view.getBigUint64(41, true);
  const manipulationCostUsdCents = view.getBigUint64(52, true);
  const side = SIDE_BY_BYTE[bytes[49] ?? 255];
  const verdict = VERDICT_BY_BYTE[bytes[61] ?? 255];
  if (side === undefined || verdict === undefined) {
    throw new Error("Payload has an unknown side or verdict.");
  }
  return {
    mint: getBase58Decoder().decode(mintBytes),
    issuedAtSeconds: Number(view.getBigInt64(33, true)),
    sizeUsd: Number(sizeUsdCents) / 100,
    sizeUsdCents,
    side,
    exitCostBps: view.getUint16(50, true),
    manipulationCostUsd: Number(manipulationCostUsdCents) / 100,
    manipulationCostUsdCents,
    confidence: bytes[60] ?? 0,
    verdict,
  };
}

/**
 * Converts a non-negative USD amount to cents, capped at the u64 maximum.
 *
 * @param usd The amount in USD.
 * @returns Cents as a u64.
 * @throws {RangeError} When the amount is negative or not finite.
 */
export function toCents(usd: number): bigint {
  if (!Number.isFinite(usd) || usd < 0) {
    throw new RangeError("USD value must be a non-negative finite number");
  }
  if (usd >= Number.MAX_SAFE_INTEGER) {
    return U64_MAX;
  }
  const [whole = "0", fraction = ""] = usd.toFixed(4).split(".");
  const digits = `${fraction}0000`.slice(0, 4);
  const hundredths = digits.slice(0, 2);
  const remainder = Number(digits.slice(2));
  let cents = BigInt(whole) * 100n + BigInt(hundredths);
  if (remainder >= 50) {
    cents += 1n;
  }
  return cents > U64_MAX ? U64_MAX : cents;
}
