/**
 * @file The DepthReport contract returned by the paid API and by buildReport.
 */

import { z } from "zod";

/**
 * Strips controls and Unicode format characters, then caps a symbol at 16.
 * Format characters include bidi overrides and zero-width marks. They are
 * removed before the cap so they cannot hide or reorder the visible text.
 */
export function sanitizeSymbol(symbol: string): string {
  return symbol.replace(/[\u0000-\u001F\u007F\p{Cf}]/gu, "").slice(0, 16);
}

const poolSchema = z.object({
  address: z.string(),
  dexId: z.string(),
  model: z.enum(["cpmm", "clmm", "dlmm"]),
  reserveUsd: z.number(),
  included: z.boolean(),
  excludedReason: z
    .enum(["LOW_RESERVE", "PRICE_DEVIATION", "INVALID_RESERVE"])
    .optional(),
});

const reasonSchema = z.object({
  code: z.string(),
  severity: z.enum(["critical", "high", "medium", "low", "info"]),
  message: z.string(),
});

/** Zod schema for a depth report. Attestation is added when signing lands. */
export const depthReportSchema = z.object({
  version: z.literal("1"),
  token: z.object({
    mint: z.string(),
    symbol: z.string().max(16),
  }),
  query: z.object({
    sizeUsd: z.number(),
    side: z.enum(["buy", "sell"]),
  }),
  generatedAt: z.string(),
  priceUsd: z.number(),
  priceDispersionPct: z.number(),
  totalLiquidityUsd: z.number(),
  exitCostBps: z.number(),
  exitCurve: z.array(z.object({ sizeUsd: z.number(), costBps: z.number() })),
  manipulationCostUsd: z.number(),
  pools: z.array(poolSchema),
  isApproximate: z.boolean(),
  confidence: z.number(),
  verdict: z.enum(["ok", "caution", "avoid"]),
  organicVolumeRatio: z.number().nullable(),
  top10HolderPct: z.number().nullable(),
  reasons: z.array(reasonSchema),
  attestation: z.object({
    layout: z.literal("depth-v1"),
    payload: z.string(),
    signature: z.string(),
    signer: z.string(),
    issuedAt: z.string(),
  }),
});

/** A depth report. */
export type DepthReport = z.infer<typeof depthReportSchema>;

/** Trade direction the report was priced for. */
export type TradeSide = DepthReport["query"]["side"];

/** One point on the exit-cost curve. */
export type ExitCurvePoint = DepthReport["exitCurve"][number];

/** One pool in the report. */
export type ReportPool = DepthReport["pools"][number];

/** Why a pool was left out of the cost. */
export type ExclusionReason = NonNullable<ReportPool["excludedReason"]>;

/** One reason line written for a person or an agent to read. */
export type ReportReason = DepthReport["reasons"][number];

/** How serious a reason is. Text, not color, carries this. */
export type ReasonSeverity = ReportReason["severity"];

/** The page verdict. Always paired with a word and an icon. */
export type Verdict = DepthReport["verdict"];

/** The signed attestation block. The page prints it and does not verify it. */
export type ReportAttestation = DepthReport["attestation"];

/** What the report page should render, including the HTTP status. */
export type ReportPageResult =
  | { status: 200; report: DepthReport }
  | { status: 400; code: "INVALID_QUERY"; detail: string }
  | { status: 404; code: "TOKEN_NOT_FOUND" }
  | { status: 422; code: "NO_LIQUIDITY"; mint: string }
  | { status: 429; code: "RATE_LIMITED"; retryAfterSec: number }
  | { status: 503; code: "UPSTREAM_UNAVAILABLE"; retryAfterSec: number };

/**
 * Failure while building a report. The detail is safe for clients.
 */
export class ReportError extends Error {
  readonly status: number;
  readonly code: "TOKEN_NOT_FOUND" | "NO_LIQUIDITY" | "UPSTREAM_UNAVAILABLE";
  readonly retryAfterSeconds?: number;

  /**
   * Creates a report error.
   *
   * @param status HTTP status.
   * @param code Stable code.
   * @param detail Safe explanation.
   * @param retryAfterSeconds Optional retry hint.
   */
  constructor(
    status: number,
    code: ReportError["code"],
    detail: string,
    retryAfterSeconds?: number,
  ) {
    super(detail);
    this.name = "ReportError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
