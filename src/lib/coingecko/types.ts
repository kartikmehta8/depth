/**
 * @file Domain types returned by the CoinGecko client.
 * Fields are the ones Depth reads. Names are camelCase.
 */

/** Which side of a pool is the token being priced. */
export type TokenSide = "base" | "quote";

/** One Solana pool that trades the requested mint. */
export type Pool = {
  address: string;
  name: string;
  dexId: string;
  baseTokenAddress: string;
  quoteTokenAddress: string;
  tokenSide: TokenSide;
  tokenPriceUsd: number;
  reserveUsd: number;
  volumeUsdH24: number;
  buysH24: number;
  sellsH24: number;
  buyersH24: number;
  sellersH24: number;
  poolCreatedAt: string;
};

/** One swap in a pool. */
export type Trade = {
  kind: "buy" | "sell";
  volumeUsd: number;
  txFromAddress: string;
  blockTimestamp: string;
  isAnomalous: boolean;
};

/** Holder bands from token info. Missing bands stay null. */
export type HolderDistribution = {
  top10: number | null;
  from11To20: number | null;
  from21To40: number | null;
  rest: number | null;
};

/**
 * Token metadata Depth uses for trust signals.
 * Authority strings are kept as CoinGecko sent them. "no" means renounced
 * in current responses, and later scoring decides what counts as active.
 */
export type TokenInfo = {
  address: string;
  name: string;
  symbol: string;
  description: string | null;
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: boolean | null;
  gtScore: number | null;
  gtVerified: boolean | null;
  holderCount: number | null;
  holderDistribution: HolderDistribution | null;
};

/** One OHLCV candle. Timestamp is unix seconds. */
export type OhlcvCandle = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

/** Candle size accepted by the OHLCV endpoint. */
export type OhlcvTimeframe = "minute" | "hour" | "day";
