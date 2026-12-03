/**
 * @file Rules for the recorded eval set.
 * Pure helpers: no network, no env, no clock.
 */

/** Minimum collapsed tokens the eval set must contain. */
export const MIN_COLLAPSED_TOKENS = 10;

/** Hourly drop from the highest high to the latest close, in percent. */
export const MIN_DRAWDOWN_PCT = 80;

/** Top pool reserve required for a collapsed candidate, in USD. */
export const MIN_COLLAPSED_RESERVE_USD = 1_000;

/**
 * Why collapsed rows are not a prediction set.
 * Stored on the manifest so later readers do not treat the labels as forecasts.
 */
export const MANIFEST_NOTE =
  "Collapsed tokens are recorded after the collapse, so this eval checks post-collapse state, not prediction.";

/** Established mints. `apiSymbol` is the symbol CoinGecko returns. */
export const ESTABLISHED_TOKENS = [
  {
    symbol: "JUP",
    apiSymbol: "JUP",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  },
  {
    symbol: "BONK",
    apiSymbol: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
  {
    symbol: "WIF",
    apiSymbol: "$WIF",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  },
  {
    symbol: "JTO",
    apiSymbol: "JTO",
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
  },
  {
    symbol: "PYTH",
    apiSymbol: "PYTH",
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
  },
  {
    symbol: "RAY",
    apiSymbol: "RAY",
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
  },
  {
    symbol: "ORCA",
    apiSymbol: "ORCA",
    mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
  },
  {
    symbol: "W",
    apiSymbol: "W",
    mint: "85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ",
  },
  {
    symbol: "POPCAT",
    apiSymbol: "POPCAT",
    mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
  },
  {
    symbol: "RENDER",
    apiSymbol: "RENDER",
    mint: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",
  },
] as const;

/** One OHLCV row: timestamp, open, high, low, close, volume. */
export type CandleRow = [number, number, number, number, number, number];

/**
 * Returns the drop from the highest high to the latest close.
 *
 * @param candles Hourly candles in any order.
 * @returns The drop in percent, or null when there are fewer than two usable candles.
 */
export function hourlyDrawdownPct(
  candles: readonly CandleRow[],
): number | null {
  if (candles.length < 2) {
    return null;
  }
  const sorted = [...candles].sort((left, right) => left[0] - right[0]);
  const maxHigh = Math.max(...sorted.map((candle) => candle[2]));
  const latestClose = sorted[sorted.length - 1]?.[4];
  if (latestClose === undefined || !Number.isFinite(maxHigh) || maxHigh <= 0) {
    return null;
  }
  if (!Number.isFinite(latestClose)) {
    return null;
  }
  return ((maxHigh - latestClose) / maxHigh) * 100;
}

/**
 * Reports whether a top pool meets the collapsed rule.
 *
 * @param reserveUsd The top pool reserve in USD.
 * @param candles Hourly candles for that pool.
 * @returns True when reserve is at least $1,000 and the drop is at least 80%.
 */
export function isCollapsedCandidate(
  reserveUsd: number,
  candles: readonly CandleRow[],
): boolean {
  if (!Number.isFinite(reserveUsd) || reserveUsd < MIN_COLLAPSED_RESERVE_USD) {
    return false;
  }
  const drop = hourlyDrawdownPct(candles);
  return drop !== null && drop >= MIN_DRAWDOWN_PCT;
}

/**
 * Checks the API symbol against the eval list.
 *
 * @param mint The token address.
 * @param expected The symbol this mint must have.
 * @param actual The symbol from token info.
 * @throws {Error} When they differ. The message names the mint and both symbols.
 */
export function assertApiSymbol(
  mint: string,
  expected: string,
  actual: string,
): void {
  if (actual !== expected) {
    throw new Error(
      `Symbol mismatch for ${mint}: expected ${expected}, received ${actual}`,
    );
  }
}

/**
 * Builds the manifest reason for a collapsed token.
 *
 * @param drawdownPct The measured drop.
 * @returns A reason that includes the measured percent.
 */
export function collapsedReason(drawdownPct: number): string {
  return `Dropped ${drawdownPct.toFixed(1)}% from the highest hourly high to the latest close.`;
}

/**
 * Message used when the collapsed rule does not find 10 tokens.
 *
 * @param count How many matches were found.
 * @returns The error text, including the override file path.
 */
export function tooFewCollapsedMessage(count: number): string {
  return `Found ${count} collapsed tokens. Add candidates in scripts/fixture-candidates.json.`;
}

/**
 * Reports whether a token directory should be left alone.
 *
 * @param hasPoolsFile True when pools.json is already on disk.
 * @param force True when the caller passed `--force`.
 * @returns True when the token should be skipped.
 */
export function shouldSkipExisting(
  hasPoolsFile: boolean,
  force: boolean,
): boolean {
  return hasPoolsFile && !force;
}
