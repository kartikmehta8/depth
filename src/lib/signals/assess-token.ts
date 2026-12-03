/**
 * @file Builds the confidence score, verdict, and reasons for one token.
 * `nowMs` is injected so the age check does not read the clock.
 */

import type { TokenInfo, Trade } from "@/lib/coingecko/types";
import type { DepthResult } from "@/lib/depth/types";
import {
  collectReasons,
  confidenceFrom,
  verdictFor,
} from "@/lib/signals/confidence";
import { organicVolumeRatio } from "@/lib/signals/organic-volume";
import type { Reason, ReasonCode } from "@/lib/signals/reasons";

/** What an agent should do with the token. */
export type Verdict = "ok" | "caution" | "avoid";

/** The trust read that sits next to the depth numbers. */
export type Assessment = {
  confidence: number;
  verdict: Verdict;
  organicVolumeRatio: number | null;
  top10HolderPct: number | null;
  reasons: Reason[];
};

/**
 * Scores one token from depth, trades, and metadata.
 *
 * @param input.depth Engine output for the trade size.
 * @param input.trades Recent trades. Anomalous rows are ignored.
 * @param input.tokenInfo Holder and authority fields.
 * @param input.nowMs Clock for the age check, in unix milliseconds.
 * @param input.oldestPoolCreatedAtMs Creation time of the oldest pool, or null.
 * @param input.sizeUsd Trade size the exit cost was priced at.
 * @param input.side Buy or sell. Defaults to sell so the thin-exit sentence matches.
 * @returns Confidence, verdict, and reasons. Messages do not include the token name.
 */
export function assessToken(input: {
  depth: DepthResult;
  trades: readonly Trade[];
  tokenInfo: TokenInfo;
  nowMs: number;
  oldestPoolCreatedAtMs: number | null;
  sizeUsd: number;
  side?: "buy" | "sell";
}): Assessment {
  const ratio = organicVolumeRatio(input.trades);
  const scored = collectReasons({
    depth: input.depth,
    organicRatio: ratio,
    tokenInfo: input.tokenInfo,
    nowMs: input.nowMs,
    oldestPoolCreatedAtMs: input.oldestPoolCreatedAtMs,
    sizeUsd: input.sizeUsd,
    side: input.side,
  });
  const confidence = confidenceFrom(scored);
  return {
    confidence,
    verdict: verdictFor(confidence, scored),
    organicVolumeRatio: ratio,
    top10HolderPct: input.tokenInfo.holderDistribution?.top10 ?? null,
    reasons: scored.map(({ code, severity, message }) => ({
      code,
      severity,
      message,
    })),
  };
}

export type { ReasonCode };
