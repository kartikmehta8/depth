/**
 * @file Zod parsers for the CoinGecko onchain fields Depth uses.
 * A bad payload becomes `invalid_response` and the upstream body is dropped.
 */

import { z } from "zod";

import { CoinGeckoError } from "@/lib/coingecko/errors";
import type {
  HolderDistribution,
  OhlcvCandle,
  Pool,
  TokenInfo,
  Trade,
} from "@/lib/coingecko/types";

const SOLANA_PREFIX = "solana_";
const MAX_POOLS = 20;

/**
 * Parses a finite number from a JSON number or numeric string.
 *
 * @param value The raw field.
 * @param ctx The Zod issue collector.
 * @returns The finite number.
 */
function asFinite(value: number | string, ctx: z.RefinementCtx): number {
  const parsed = typeof value === "number" ? value : Number(value.trim());
  if (!Number.isFinite(parsed)) {
    ctx.addIssue({ code: "custom", message: "not a finite number" });
    return z.NEVER;
  }
  return parsed;
}

const numeric = z.union([z.number(), z.string()]).transform(asFinite);

const reserve = z
  .union([z.number(), z.string(), z.null()])
  .transform((value, ctx) => {
    if (value === null) {
      return 0;
    }
    return asFinite(value, ctx);
  });

const optionalText = z.union([z.string(), z.null()]).optional();

const poolSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        address: z.string().min(1),
        name: z.string(),
        base_token_price_usd: numeric,
        quote_token_price_usd: numeric,
        reserve_in_usd: reserve,
        pool_created_at: z.string().min(1),
        volume_usd: z.object({ h24: numeric }),
        transactions: z.object({
          h24: z.object({
            buys: numeric,
            sells: numeric,
            buyers: numeric,
            sellers: numeric,
          }),
        }),
      }),
      relationships: z.object({
        base_token: z.object({ data: z.object({ id: z.string().min(1) }) }),
        quote_token: z.object({ data: z.object({ id: z.string().min(1) }) }),
        dex: z.object({ data: z.object({ id: z.string().min(1) }) }),
      }),
    }),
  ),
});

const tradesSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        kind: z.enum(["buy", "sell"]),
        volume_in_usd: numeric,
        tx_from_address: z.string(),
        block_timestamp: z.string().min(1),
        is_anomalous: z.boolean(),
      }),
    }),
  ),
});

const percent = z
  .union([z.number(), z.string(), z.null()])
  .transform((value, ctx) => {
    if (value === null) {
      return null;
    }
    return asFinite(value, ctx);
  });

const tokenInfoSchema = z.object({
  data: z.object({
    attributes: z.object({
      address: z.string().min(1),
      name: z.string(),
      symbol: z.string(),
      description: optionalText,
      decimals: z.union([z.number(), z.null()]).optional(),
      mint_authority: optionalText,
      freeze_authority: optionalText,
      is_honeypot: z.union([z.boolean(), z.string(), z.null()]).optional(),
      gt_score: z.union([z.number(), z.null()]).optional(),
      gt_verified: z.union([z.boolean(), z.null()]).optional(),
      holders: z
        .object({
          count: z.union([z.number(), z.null()]).optional(),
          distribution_percentage: z
            .object({
              top_10: percent.optional(),
              "11_20": percent.optional(),
              "21_40": percent.optional(),
              rest: percent.optional(),
            })
            .nullable()
            .optional(),
        })
        .nullable()
        .optional(),
    }),
  }),
});

const ohlcvSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(
        z.tuple([numeric, numeric, numeric, numeric, numeric, numeric]),
      ),
    }),
  }),
});

/**
 * Strips the `solana_` prefix CoinGecko puts on relationship ids.
 *
 * @param id A relationship id, with or without the network prefix.
 * @returns The address portion.
 */
function stripSolanaId(id: string): string {
  return id.startsWith(SOLANA_PREFIX) ? id.slice(SOLANA_PREFIX.length) : id;
}

/**
 * Parses a payload or throws `invalid_response` without echoing it.
 *
 * @param schema The schema for this endpoint.
 * @param payload The JSON body.
 * @param endpoint The path named in the error.
 * @returns The parsed value.
 * @throws {CoinGeckoError} When a required field is missing or a number is not finite.
 */
function parsePayload<T>(
  schema: z.ZodType<T>,
  payload: unknown,
  endpoint: string,
): T {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new CoinGeckoError("invalid_response", endpoint);
  }
  return parsed.data;
}

/**
 * Maps pools for one mint.
 * A pool whose mint is the quote token reports that token's USD price.
 *
 * @param payload The pools JSON body.
 * @param mint The token the caller asked about.
 * @param endpoint The path named when the body is invalid.
 * @returns Up to 20 pools. An empty `data` array is an empty list, not an error.
 * @throws {CoinGeckoError} When the body is invalid or a pool does not include the mint.
 */
export function parsePools(
  payload: unknown,
  mint: string,
  endpoint: string,
): Pool[] {
  const parsed = parsePayload(poolSchema, payload, endpoint);
  return parsed.data.slice(0, MAX_POOLS).map((pool) => {
    const baseTokenAddress = stripSolanaId(
      pool.relationships.base_token.data.id,
    );
    const quoteTokenAddress = stripSolanaId(
      pool.relationships.quote_token.data.id,
    );
    const tokenSide =
      mint === baseTokenAddress
        ? "base"
        : mint === quoteTokenAddress
          ? "quote"
          : undefined;
    if (tokenSide === undefined) {
      throw new CoinGeckoError("invalid_response", endpoint);
    }
    const attributes = pool.attributes;
    return {
      address: attributes.address,
      name: attributes.name,
      dexId: pool.relationships.dex.data.id,
      baseTokenAddress,
      quoteTokenAddress,
      tokenSide,
      tokenPriceUsd:
        tokenSide === "base"
          ? attributes.base_token_price_usd
          : attributes.quote_token_price_usd,
      reserveUsd: attributes.reserve_in_usd,
      volumeUsdH24: attributes.volume_usd.h24,
      buysH24: attributes.transactions.h24.buys,
      sellsH24: attributes.transactions.h24.sells,
      buyersH24: attributes.transactions.h24.buyers,
      sellersH24: attributes.transactions.h24.sellers,
      poolCreatedAt: attributes.pool_created_at,
    };
  });
}

/**
 * Maps trades.
 *
 * @param payload The trades JSON body.
 * @param endpoint The path named when the body is invalid.
 * @returns The trades. An empty list is valid.
 * @throws {CoinGeckoError} When a required field is missing or not a number.
 */
export function parseTrades(payload: unknown, endpoint: string): Trade[] {
  const parsed = parsePayload(tradesSchema, payload, endpoint);
  return parsed.data.map((trade) => ({
    kind: trade.attributes.kind,
    volumeUsd: trade.attributes.volume_in_usd,
    txFromAddress: trade.attributes.tx_from_address,
    blockTimestamp: trade.attributes.block_timestamp,
    isAnomalous: trade.attributes.is_anomalous,
  }));
}

/**
 * Maps a honeypot flag. "unknown" and other unset values become null.
 *
 * @param value The raw `is_honeypot` field.
 * @returns True, false, or null when CoinGecko has not decided.
 */
function honeypotFlag(
  value: boolean | string | null | undefined,
): boolean | null {
  if (value === true) {
    return true;
  }
  if (value === false || value === undefined || value === null) {
    return value === false ? false : null;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "no") {
    return false;
  }
  return null;
}

/**
 * Maps holder bands. Absent bands stay null.
 *
 * @param distribution The raw distribution object, if present.
 * @returns The bands, or null when CoinGecko sent no distribution.
 */
function holderDistribution(
  distribution:
    | {
        top_10?: number | null;
        "11_20"?: number | null;
        "21_40"?: number | null;
        rest?: number | null;
      }
    | null
    | undefined,
): HolderDistribution | null {
  if (distribution === undefined || distribution === null) {
    return null;
  }
  return {
    top10: distribution.top_10 ?? null,
    from11To20: distribution["11_20"] ?? null,
    from21To40: distribution["21_40"] ?? null,
    rest: distribution.rest ?? null,
  };
}

/**
 * Maps token info. Description text is kept verbatim, including HTML.
 *
 * @param payload The token info JSON body.
 * @param endpoint The path named when the body is invalid.
 * @returns The token fields Depth stores.
 * @throws {CoinGeckoError} When a required field is missing or a number is not finite.
 */
export function parseTokenInfo(payload: unknown, endpoint: string): TokenInfo {
  const parsed = parsePayload(tokenInfoSchema, payload, endpoint);
  const attributes = parsed.data.attributes;
  const holders = attributes.holders ?? null;
  return {
    address: attributes.address,
    name: attributes.name,
    symbol: attributes.symbol,
    description: attributes.description ?? null,
    decimals: attributes.decimals ?? null,
    mintAuthority: attributes.mint_authority ?? null,
    freezeAuthority: attributes.freeze_authority ?? null,
    isHoneypot: honeypotFlag(attributes.is_honeypot),
    gtScore: attributes.gt_score ?? null,
    gtVerified: attributes.gt_verified ?? null,
    holderCount: holders?.count ?? null,
    holderDistribution: holderDistribution(holders?.distribution_percentage),
  };
}

/**
 * Maps OHLCV candles.
 *
 * @param payload The OHLCV JSON body.
 * @param endpoint The path named when the body is invalid.
 * @returns Candles in API order. An empty list is valid.
 * @throws {CoinGeckoError} When a candle is not six finite numbers.
 */
export function parseOhlcv(payload: unknown, endpoint: string): OhlcvCandle[] {
  const parsed = parsePayload(ohlcvSchema, payload, endpoint);
  return parsed.data.attributes.ohlcv_list.map((candle) => ({
    timestamp: candle[0],
    open: candle[1],
    high: candle[2],
    low: candle[3],
    close: candle[4],
    volume: candle[5],
  }));
}
