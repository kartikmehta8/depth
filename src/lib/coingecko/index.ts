/**
 * @file Public CoinGecko onchain client.
 */

import "server-only";

export { CoinGeckoError } from "@/lib/coingecko/errors";
export type { CoinGeckoErrorKind } from "@/lib/coingecko/errors";
export {
  fetchCoinGeckoRaw,
  getPoolOhlcv,
  getPoolTrades,
  getTokenInfo,
  getTokenPools,
} from "@/lib/coingecko/client";
export type {
  HolderDistribution,
  OhlcvCandle,
  OhlcvTimeframe,
  Pool,
  TokenInfo,
  TokenSide,
  Trade,
} from "@/lib/coingecko/types";
