/**
 * @file Demo decisions, the missing key, and a bad signature.
 */

import { expect, test } from "vitest";

import { publicKeyBase58, signBytes } from "../src/lib/attestation/keys";
import type { DepthReport } from "../src/lib/report/types";
import {
  attestationMatches,
  decide,
  finishDemo,
  formatDecision,
  fundsMessage,
  readAgentKey,
} from "./demo-agent";

const SEED = Buffer.alloc(32, 7).toString("base64");

test("prints BUY for an ok verdict and SKIP with the top three reasons otherwise", () => {
  const ok = report({ verdict: "ok", reasons: [] });
  const caution = report({
    verdict: "caution",
    reasons: [reason("one"), reason("two"), reason("three"), reason("four")],
  });

  expect(formatDecision(decide(ok, false))).toBe("BUY");
  expect(formatDecision(decide(caution, false))).toBe(
    "SKIP\n- one\n- two\n- three",
  );
  expect(formatDecision(decide(caution, true))).toBe(
    "unguarded: BUY\nexpected exit cost: 120 bps",
  );
});

test("names AGENT_SOLANA_SECRET_KEY when the demo key is missing", () => {
  const missing = readAgentKey({});
  const blank = readAgentKey({ AGENT_SOLANA_SECRET_KEY: "   " });
  const present = readAgentKey({ AGENT_SOLANA_SECRET_KEY: "  abc  " });

  expect(missing.ok).toBe(false);
  expect(blank.ok).toBe(false);
  if (!missing.ok) {
    expect(missing.message).toContain("AGENT_SOLANA_SECRET_KEY");
  }
  expect(present.ok && present.key).toBe("abc");
});

test("prints the funds sentence with the network name", () => {
  expect(fundsMessage(new Error("insufficient funds"), "solana-devnet")).toBe(
    "Not enough USDC on solana-devnet",
  );
  expect(
    fundsMessage(new Error("network down"), "solana-devnet"),
  ).toBeUndefined();
});

test("rejects a report whose signature does not match the published signer", () => {
  const payload = Buffer.from("depth").toString("base64");
  const signature = signBytes(Buffer.from("depth"), SEED).toString("base64");
  const signer = publicKeyBase58(SEED);
  const signed = report({
    attestation: {
      layout: "depth-v1",
      payload,
      signature,
      signer,
      issuedAt: "2026-01-01T00:00:00.000Z",
    },
  });

  expect(attestationMatches(signed, signer)).toBe(true);
  const result = finishDemo({
    reportBody: signed,
    publishedSigner: signer,
    noGuard: false,
  });
  expect(result).toEqual({ text: "attestation: valid\nBUY", exitCode: 0 });
  expect(
    finishDemo({
      reportBody: {
        ...signed,
        attestation: { ...signed.attestation, signature: "aa" },
      },
      publishedSigner: signer,
      noGuard: false,
    }),
  ).toEqual({ text: "REJECT: bad signature", exitCode: 1 });
});

/**
 * Builds a report with the fields the demo reads.
 *
 * @param overrides Fields to replace.
 * @returns A report.
 */
function report(overrides: Partial<DepthReport>): DepthReport {
  return {
    version: "1",
    token: {
      mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      symbol: "JUP",
    },
    query: { sizeUsd: 1000, side: "sell" },
    generatedAt: "2026-01-01T00:00:00.000Z",
    priceUsd: 1,
    priceDispersionPct: 0,
    totalLiquidityUsd: 1000,
    exitCostBps: 120,
    exitCurve: [],
    manipulationCostUsd: 10,
    pools: [],
    isApproximate: false,
    confidence: 80,
    verdict: "ok",
    organicVolumeRatio: null,
    top10HolderPct: null,
    reasons: [],
    attestation: {
      layout: "depth-v1",
      payload: Buffer.from("depth").toString("base64"),
      signature: Buffer.alloc(64).toString("base64"),
      signer: "signer",
      issuedAt: "2026-01-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

/**
 * Builds one reason.
 *
 * @param message The printed text.
 * @returns A reason.
 */
function reason(message: string): DepthReport["reasons"][number] {
  return { code: "NOTE", severity: "info", message };
}
