/**
 * @file Shared builders for the mock reports.
 * The page adapter is the swap point. Delete this with the fixtures.
 */

import { EDGE_MINTS } from "@/lib/example-mints";

import type {
  DepthReport,
  ExclusionReason,
  ExitCurvePoint,
  ReportAttestation,
  ReportPool,
  ReportReason,
} from "@/lib/report/types";

const GENERATED_AT = "2026-12-03T18:00:00.000Z";

const CURVE: ExitCurvePoint[] = [
  { sizeUsd: 100, costBps: 12 },
  { sizeUsd: 1000, costBps: 40 },
  { sizeUsd: 5000, costBps: 90 },
  { sizeUsd: 10000, costBps: 140 },
  { sizeUsd: 50000, costBps: 186 },
  { sizeUsd: 100000, costBps: 260 },
  { sizeUsd: 1000000, costBps: 640 },
];

/**
 * Returns the sample attestation printed on every mock report.
 *
 * @returns A fixed attestation. It is not a real signature.
 */
function sampleAttestation(): ReportAttestation {
  return {
    layout: "depth-v1",
    payload: "ZGVwdGgtc2FtcGxlLXBheWxvYWQ",
    signature: "ZGVwdGgtc2FtcGxlLXNpZ25hdHVyZQ",
    signer: EDGE_MINTS.unknown,
    issuedAt: GENERATED_AT,
  };
}

/**
 * Returns one included pool.
 *
 * @param address The pool address shown to the reader.
 * @param dexId The venue name. Long names must wrap.
 * @param reserveUsd The reserve in USD.
 * @param model The pool model label.
 * @returns An included pool.
 */
export function pool(
  address: string,
  dexId: string,
  reserveUsd: number,
  model: ReportPool["model"] = "cpmm",
): ReportPool {
  return { address, dexId, model, reserveUsd, included: true };
}

/**
 * Marks a pool as excluded.
 *
 * @param entry The pool to copy.
 * @param excludedReason Why it was left out.
 * @returns The excluded pool.
 */
export function excluded(
  entry: ReportPool,
  excludedReason: ExclusionReason,
): ReportPool {
  return { ...entry, included: false, excludedReason };
}

/**
 * Builds one reason line.
 *
 * @param code The stable reason code.
 * @param severity How serious it is.
 * @param message The sentence shown to the reader.
 * @returns The reason.
 */
export function reason(
  code: string,
  severity: ReportReason["severity"],
  message: string,
): ReportReason {
  return { code, severity, message };
}

type ReportFields = Pick<
  DepthReport,
  | "token"
  | "priceUsd"
  | "totalLiquidityUsd"
  | "manipulationCostUsd"
  | "pools"
  | "confidence"
  | "verdict"
  | "reasons"
> &
  Partial<
    Pick<
      DepthReport,
      | "priceDispersionPct"
      | "isApproximate"
      | "organicVolumeRatio"
      | "top10HolderPct"
    >
  >;

/**
 * Builds a report shell. The adapter overwrites the query and exit cost.
 *
 * @param fields The token-specific fields. Missing signals use calm defaults.
 * @returns A full report with the shared curve and attestation.
 */
export function report(fields: ReportFields): DepthReport {
  return {
    version: "1",
    generatedAt: GENERATED_AT,
    query: { sizeUsd: 1000, side: "sell" },
    exitCostBps: 40,
    exitCurve: CURVE,
    attestation: sampleAttestation(),
    priceDispersionPct: 1,
    isApproximate: false,
    organicVolumeRatio: 0.5,
    top10HolderPct: 20,
    ...fields,
  };
}
