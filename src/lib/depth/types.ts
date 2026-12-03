/**
 * @file Types for the exit-cost and manipulation-cost engine.
 */

/** How a pool's reserves are turned into a price impact. */
export type PoolModel = "cpmm" | "clmm" | "dlmm";

/** Why a pool was left out of the aggregate. */
export type ExclusionReason =
  "LOW_RESERVE" | "PRICE_DEVIATION" | "INVALID_RESERVE";

/** Which way the sized trade goes. Buy and sell use the same curve here. */
export type TradeSide = "buy" | "sell";

/** One pool handed to the engine. Prices are already in USD for the mint. */
export type DepthPoolInput = {
  address: string;
  dexId: string;
  reserveUsd: number;
  priceUsd: number;
};

/** A pool after the engine decides whether it counts. */
export type DepthPoolResult = {
  address: string;
  dexId: string;
  model: PoolModel;
  reserveUsd: number;
  included: boolean;
  excludedReason?: ExclusionReason;
};

/** One point on the exit-cost curve. */
export type ExitCurvePoint = {
  sizeUsd: number;
  costBps: number;
};

/** The two cost numbers, plus the pools behind them. */
export type DepthResult = {
  priceUsd: number;
  priceDispersionPct: number;
  totalLiquidityUsd: number;
  exitCostBps: number;
  exitCurve: ExitCurvePoint[];
  manipulationCostUsd: number;
  pools: DepthPoolResult[];
  isApproximate: boolean;
};

/**
 * Thrown when every pool is missing or excluded.
 * Callers map this to HTTP 422, not 404.
 */
export class NoLiquidityError extends Error {
  /**
   * Creates the error.
   */
  constructor() {
    super("No usable pool liquidity");
    this.name = "NoLiquidityError";
  }
}
