/**
 * @file Stable reason codes for a token assessment.
 * Messages are fixed text plus numbers. They never include a token name or symbol.
 */

/** Codes an agent can branch on. The set is closed. */
export const REASON_CODES = [
  "HONEYPOT",
  "FREEZE_AUTHORITY_ACTIVE",
  "MINT_AUTHORITY_ACTIVE",
  "THIN_EXIT",
  "CHEAP_TO_MANIPULATE",
  "WASH_VOLUME_HIGH",
  "HOLDER_CONCENTRATION",
  "NEW_TOKEN",
  "NO_RECENT_TRADES",
  "PRICE_DISPERSION",
  "APPROXIMATE_POOL_MODEL",
] as const;

/** One reason code. */
export type ReasonCode = (typeof REASON_CODES)[number];

/** How strongly a reason should move an agent. */
export type ReasonSeverity = "critical" | "high" | "medium" | "low" | "info";

/** One reason, ready for an LLM to read. */
export type Reason = {
  code: ReasonCode;
  severity: ReasonSeverity;
  message: string;
};

const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const percentFormat = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});

const countFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

/**
 * Formats a USD amount with grouping and no cents.
 *
 * @param amountUsd The amount.
 * @returns A string such as "$5,000".
 */
export function formatUsd(amountUsd: number): string {
  return usdFormat.format(amountUsd);
}

/**
 * Formats basis points as a percent.
 *
 * @param costBps Cost in basis points.
 * @returns A string such as "9.3%".
 */
export function formatBpsAsPercent(costBps: number): string {
  return percentFormat.format(costBps / 10_000);
}

/**
 * Builds the thin-exit sentence.
 *
 * @param sizeUsd The trade size the cost was priced at.
 * @param exitCostBps The exit cost.
 * @param poolCount How many pools were included.
 * @param side Buy or sell. The sentence uses that verb. Defaults to sell.
 * @returns The reason message.
 */
export function thinExitMessage(
  sizeUsd: number,
  exitCostBps: number,
  poolCount: number,
  side: "buy" | "sell" = "sell",
): string {
  const verb = side === "buy" ? "Buying" : "Selling";
  return `${verb} ${formatUsd(sizeUsd)} costs ${formatBpsAsPercent(exitCostBps)} across ${countFormat.format(poolCount)} pools.`;
}
