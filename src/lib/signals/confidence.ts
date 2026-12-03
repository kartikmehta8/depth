/**
 * @file Turns depth, trades, and token info into a score and a verdict.
 * The table is fixed so an agent can explain every point that was lost.
 */

import type { TokenInfo } from "@/lib/coingecko/types";
import type { DepthResult } from "@/lib/depth/types";
import {
  formatUsd,
  thinExitMessage,
  type Reason,
  type ReasonSeverity,
} from "@/lib/signals/reasons";

/** Hours below which a token is treated as new. */
export const NEW_TOKEN_HOURS = 72;

/** Exit cost, in bps, above which the exit is thin. */
export const THIN_EXIT_BPS = 300;

/** Exit cost, in bps, above which the thin-exit penalty steps up. */
export const VERY_THIN_EXIT_BPS = 1_000;

/**
 * Manipulation cost, in USD, below which a price is cheap to move.
 * The penalty is 35. The published draft used 25, which left a drained
 * book above an established token that still has mint and freeze authority.
 */
export const CHEAP_MANIPULATION_USD = 10_000;

/** Organic ratio below which volume looks washed. */
export const WASH_RATIO = 0.5;

/** Top-10 holder share, in percent, above which supply is concentrated. */
export const HOLDER_CONCENTRATION_PCT = 50;

/** Dispersion, in percent, above which pools disagree on price. */
export const PRICE_DISPERSION_PCT = 2;

const HOUR_MS = 60 * 60 * 1000;
const INACTIVE_AUTHORITIES = new Set([
  "",
  "no",
  "none",
  "null",
  "disabled",
  "false",
]);

type ScoredReason = Reason & { penalty: number };

/**
 * Reports whether a mint or freeze authority can still act.
 * The recorded fixtures use "no" for a renounced authority.
 *
 * @param value The raw authority field.
 * @returns True when an authority is still set.
 */
export function isAuthorityActive(value: string | null): boolean {
  if (value === null) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return !INACTIVE_AUTHORITIES.has(normalized);
}

/**
 * Picks ok, caution, or avoid from the score and the reasons.
 * Any critical reason forces avoid, including when the score would be higher.
 *
 * @param confidence The clamped score.
 * @param reasons Reasons that fired.
 * @returns The verdict.
 */
export function verdictFor(
  confidence: number,
  reasons: readonly Reason[],
): "ok" | "caution" | "avoid" {
  if (reasons.some((reason) => reason.severity === "critical")) {
    return "avoid";
  }
  if (confidence >= 70) {
    return "ok";
  }
  if (confidence >= 40) {
    return "caution";
  }
  return "avoid";
}

/**
 * Collects the reasons that fire for this token, in table order.
 *
 * @param input.depth The engine result.
 * @param input.organicRatio Wash-adjusted volume ratio, or null.
 * @param input.tokenInfo Token metadata.
 * @param input.nowMs Clock injected by the caller.
 * @param input.oldestPoolCreatedAtMs Oldest included or known pool creation time.
 * @param input.sizeUsd Trade size the exit cost was priced at.
 * @param input.side Buy or sell. Defaults to sell.
 * @returns Reasons with their penalties.
 */
export function collectReasons(input: {
  depth: DepthResult;
  organicRatio: number | null;
  tokenInfo: TokenInfo;
  nowMs: number;
  oldestPoolCreatedAtMs: number | null;
  sizeUsd: number;
  side?: "buy" | "sell";
}): ScoredReason[] {
  const reasons: ScoredReason[] = [];
  const push = (
    code: Reason["code"],
    severity: ReasonSeverity,
    penalty: number,
    message: string,
  ) => {
    reasons.push({ code, severity, message, penalty });
  };

  if (input.tokenInfo.isHoneypot === true) {
    push("HONEYPOT", "critical", 100, "Token is flagged as a honeypot.");
  }
  if (isAuthorityActive(input.tokenInfo.freezeAuthority)) {
    push("FREEZE_AUTHORITY_ACTIVE", "critical", 40, "Freeze authority is set.");
  }
  if (isAuthorityActive(input.tokenInfo.mintAuthority)) {
    push("MINT_AUTHORITY_ACTIVE", "high", 25, "Mint authority is set.");
  }
  if (input.depth.exitCostBps > THIN_EXIT_BPS) {
    const penalty = input.depth.exitCostBps > VERY_THIN_EXIT_BPS ? 40 : 25;
    const poolCount = input.depth.pools.filter((pool) => pool.included).length;
    push(
      "THIN_EXIT",
      "high",
      penalty,
      thinExitMessage(
        input.sizeUsd,
        input.depth.exitCostBps,
        poolCount,
        input.side ?? "sell",
      ),
    );
  }
  if (input.depth.manipulationCostUsd < CHEAP_MANIPULATION_USD) {
    push(
      "CHEAP_TO_MANIPULATE",
      "high",
      35,
      `Moving the price 10% costs ${formatUsd(input.depth.manipulationCostUsd)}.`,
    );
  }
  if (input.organicRatio !== null && input.organicRatio < WASH_RATIO) {
    push(
      "WASH_VOLUME_HIGH",
      "medium",
      15,
      "Less than half of recent volume looks organic.",
    );
  }
  const top10 = input.tokenInfo.holderDistribution?.top10 ?? null;
  if (top10 !== null && top10 > HOLDER_CONCENTRATION_PCT) {
    push(
      "HOLDER_CONCENTRATION",
      "medium",
      15,
      `The top 10 holders own ${top10.toFixed(1)}% of supply.`,
    );
  }
  if (input.oldestPoolCreatedAtMs !== null) {
    const ageMs = input.nowMs - input.oldestPoolCreatedAtMs;
    if (ageMs < NEW_TOKEN_HOURS * HOUR_MS) {
      push("NEW_TOKEN", "medium", 10, "The oldest pool is under 72 hours old.");
    }
  }
  if (input.organicRatio === null) {
    push(
      "NO_RECENT_TRADES",
      "medium",
      10,
      "No usable trades in the recent window.",
    );
  }
  if (input.depth.priceDispersionPct > PRICE_DISPERSION_PCT) {
    push(
      "PRICE_DISPERSION",
      "low",
      5,
      `Pool prices differ by ${input.depth.priceDispersionPct.toFixed(1)}%.`,
    );
  }
  if (input.depth.isApproximate) {
    push(
      "APPROXIMATE_POOL_MODEL",
      "info",
      0,
      "At least one pool uses an approximate price model.",
    );
  }
  return reasons;
}

/**
 * Returns 100 minus the penalties, clamped to 0 through 100.
 *
 * @param reasons Scored reasons.
 * @returns The confidence score.
 */
export function confidenceFrom(reasons: readonly ScoredReason[]): number {
  const penalty = reasons.reduce((sum, reason) => sum + reason.penalty, 0);
  return Math.min(100, Math.max(0, 100 - penalty));
}
