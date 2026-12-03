/**
 * @file Solana mint checks for the search box and the report route.
 * This is an address-length check, not a signature check. The paid API
 * repeats the same rule when it lands.
 */

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Longest mint string the search box keeps. Leaves room for pasted whitespace. */
export const MAX_MINT_INPUT_LENGTH = 128;

/** Decoded length of a Solana address. */
const MINT_BYTES = 32;

/**
 * Decodes a base58 string.
 *
 * @param value The candidate text.
 * @returns The decoded bytes, or null when a character is outside the alphabet.
 */
function decodeBase58(value: string): Uint8Array | null {
  if (value.length === 0) {
    return new Uint8Array();
  }
  let magnitude = BigInt(0);
  for (const character of value) {
    const index = BASE58_ALPHABET.indexOf(character);
    if (index < 0) {
      return null;
    }
    magnitude = magnitude * BigInt(58) + BigInt(index);
  }
  let leadingZeros = 0;
  for (const character of value) {
    if (character !== "1") {
      break;
    }
    leadingZeros += 1;
  }
  if (magnitude === BigInt(0)) {
    return new Uint8Array(leadingZeros);
  }
  const hex = magnitude.toString(16);
  const body = hex.length % 2 === 0 ? hex : `0${hex}`;
  const decoded = new Uint8Array(leadingZeros + body.length / 2);
  for (let offset = 0; offset < body.length; offset += 2) {
    const byte = Number.parseInt(body.slice(offset, offset + 2), 16);
    decoded[leadingZeros + offset / 2] = byte;
  }
  return decoded;
}

/**
 * Reports whether a string is a 32-byte base58 Solana address.
 *
 * @param value The candidate mint. Callers trim first.
 * @returns True when the text decodes to exactly 32 bytes.
 */
export function isSolanaMint(value: string): boolean {
  const decoded = decodeBase58(value);
  return decoded !== null && decoded.length === MINT_BYTES;
}
