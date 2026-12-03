/**
 * @file The DepthReport contract returned by the paid API and by buildReport.
 */

import { z } from "zod";

/** Strips control characters and caps a symbol at 16 characters. */
export function sanitizeSymbol(symbol: string): string {
  return symbol.replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 16);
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
