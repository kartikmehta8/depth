/**
 * @file Pays for one depth report and prints BUY, SKIP, or REJECT.
 * The Solana key is read from AGENT_SOLANA_SECRET_KEY and never logged.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { createKeyPairSignerFromBytes, getBase58Encoder } from "@solana/kit";
import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { toClientSvmSigner } from "@x402/svm";
import { registerExactSvmScheme } from "@x402/svm/exact/client";

import { verifyAttestation } from "../src/lib/attestation/keys";
import { depthReportSchema, type DepthReport } from "../src/lib/report/types";
import { normalizeBaseUrl } from "./smoke";

/** What the demo prints after a verified report. */
export type Decision =
  | { kind: "buy" }
  | { kind: "skip"; reasons: string[] }
  | { kind: "unguarded"; exitCostBps: number };

/**
 * Reads the demo key. An empty value counts as missing.
 *
 * @param env The process environment.
 * @returns The key, or a message that names the variable.
 */
export function readAgentKey(
  env: Record<string, string | undefined>,
): { ok: true; key: string } | { ok: false; message: string } {
  const key = env.AGENT_SOLANA_SECRET_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      message: "Missing environment variable AGENT_SOLANA_SECRET_KEY",
    };
  }
  return { ok: true, key };
}

/**
 * Maps a wallet error to the demo's funds sentence.
 *
 * @param error The thrown payment error.
 * @param network The network name to print, such as `solana-devnet`.
 * @returns The sentence, or undefined when this is not a funds error.
 */
export function fundsMessage(
  error: unknown,
  network: string,
): string | undefined {
  const text = error instanceof Error ? error.message : "";
  if (/insufficient|not enough/i.test(text)) {
    return `Not enough USDC on ${network}`;
  }
  return undefined;
}

/**
 * Chooses BUY, SKIP, or the unguarded action.
 *
 * @param report The verified report.
 * @param noGuard When true, print what an agent with no verdict check would do.
 * @returns The decision. SKIP keeps at most three reason messages.
 */
export function decide(report: DepthReport, noGuard: boolean): Decision {
  if (noGuard) {
    return { kind: "unguarded", exitCostBps: report.exitCostBps };
  }
  if (report.verdict === "ok") {
    return { kind: "buy" };
  }
  return {
    kind: "skip",
    reasons: report.reasons.slice(0, 3).map((reason) => reason.message),
  };
}

/**
 * Renders a decision as the lines the demo prints.
 *
 * @param decision The decision.
 * @returns Plain text, no trailing secrets.
 */
export function formatDecision(decision: Decision): string {
  if (decision.kind === "buy") {
    return "BUY";
  }
  if (decision.kind === "unguarded") {
    return `unguarded: BUY\nexpected exit cost: ${decision.exitCostBps} bps`;
  }
  const lines = decision.reasons.map((reason) => `- ${reason}`);
  return ["SKIP", ...lines].join("\n");
}

/**
 * Checks the report signature against the published signer.
 *
 * @param report The paid report.
 * @param publishedSigner The signer from `/api/v1/signer`.
 * @returns True when the signer matches and the signature verifies.
 */
export function attestationMatches(
  report: DepthReport,
  publishedSigner: string,
): boolean {
  return (
    report.attestation.signer === publishedSigner &&
    verifyAttestation(
      report.attestation.payload,
      report.attestation.signature,
      publishedSigner,
    )
  );
}

/**
 * Pays for a report, verifies it, and returns the lines to print plus an exit code.
 *
 * @param input.reportBody The paid response body.
 * @param input.publishedSigner The signer endpoint value.
 * @param input.noGuard Skip the verdict guard.
 * @returns Text and the process exit code.
 */
export function finishDemo(input: {
  reportBody: unknown;
  publishedSigner: string;
  noGuard: boolean;
}): { text: string; exitCode: number } {
  const parsed = depthReportSchema.safeParse(input.reportBody);
  if (
    !parsed.success ||
    !attestationMatches(parsed.data, input.publishedSigner)
  ) {
    return { text: "REJECT: bad signature", exitCode: 1 };
  }
  return {
    text: `attestation: valid\n${formatDecision(decide(parsed.data, input.noGuard))}`,
    exitCode: 0,
  };
}

/**
 * Prints the demo result and exits.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const baseUrl = readFlag(args, "--base-url");
  const mint = readFlag(args, "--mint");
  const network = readFlag(args, "--network") ?? "solana-devnet";
  const noGuard = args.includes("--no-guard");
  if (!baseUrl) {
    console.error("Missing --base-url");
    process.exit(1);
  }
  if (!mint) {
    console.error("Missing --mint");
    process.exit(1);
  }
  const key = readAgentKey(process.env);
  if (!key.ok) {
    console.error(key.message);
    process.exit(1);
  }
  let origin: string;
  try {
    origin = normalizeBaseUrl(baseUrl);
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Base URL is invalid.",
    );
    process.exit(1);
  }
  try {
    const paidFetch = await paidFetchFor(key.key);
    const signerResponse = await paidFetch(`${origin}/api/v1/signer`);
    if (!signerResponse.ok) {
      console.error(`signer returned ${signerResponse.status}`);
      process.exit(1);
    }
    const signerBody = (await signerResponse.json()) as { signer?: string };
    const reportResponse = await paidFetch(
      `${origin}/api/v1/depth?mint=${encodeURIComponent(mint)}&size_usd=1000&side=sell`,
    );
    if (!reportResponse.ok) {
      console.error(`Paid request failed with status ${reportResponse.status}`);
      process.exit(1);
    }
    const result = finishDemo({
      reportBody: await reportResponse.json(),
      publishedSigner: signerBody.signer ?? "",
      noGuard,
    });
    console.log(result.text);
    process.exit(result.exitCode);
  } catch (error) {
    const funds = fundsMessage(error, network);
    console.error(funds ?? "Demo payment failed.");
    process.exit(1);
  }
}

/**
 * Builds a fetch that pays a Solana x402 challenge.
 * The key is not written to a log.
 *
 * @param secretKey Base58 64-byte Solana secret key.
 * @returns The paying fetch.
 * @throws {Error} When the key is not a 64-byte keypair. The value is not included.
 */
async function paidFetchFor(secretKey: string): Promise<typeof fetch> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(getBase58Encoder().encode(secretKey));
  } catch {
    throw new Error("Invalid environment variable AGENT_SOLANA_SECRET_KEY.");
  }
  if (bytes.byteLength !== 64) {
    throw new Error("Invalid environment variable AGENT_SOLANA_SECRET_KEY.");
  }
  const client = new x402Client();
  registerExactSvmScheme(client, {
    signer: toClientSvmSigner(await createKeyPairSignerFromBytes(bytes)),
  });
  return wrapFetchWithPayment(fetch, client);
}

/**
 * Reads one `--name value` flag.
 *
 * @param args CLI args.
 * @param name The flag, including dashes.
 * @returns The value, or undefined when the flag is absent.
 */
function readFlag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  const value = index === -1 ? undefined : args[index + 1];
  return value?.startsWith("--") ? undefined : value;
}

const isDirect =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  void main();
}
