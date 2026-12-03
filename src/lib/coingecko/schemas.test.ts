/**
 * @file Parser tests for hand-written CoinGecko samples.
 */

import { expect, test } from "vitest";

import { CoinGeckoError } from "@/lib/coingecko/errors";
import {
  parseOhlcv,
  parsePools,
  parseTokenInfo,
  parseTrades,
} from "@/lib/coingecko/schemas";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const SOL = "So11111111111111111111111111111111111111112";
const POOL = "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg";
const ENDPOINT = "/onchain/networks/solana/tokens/example/pools";

/**
 * Builds one pool payload.
 *
 * @param reserve The raw reserve field.
 * @param quoteMint When set, the requested mint is the quote token.
 * @returns A pools response body.
 */
function poolPayload(reserve: unknown, quoteMint = false): unknown {
  return {
    data: [
      {
        attributes: {
          address: POOL,
          name: "JUP / SOL <script>",
          base_token_price_usd: "0.25",
          quote_token_price_usd: "2.5",
          reserve_in_usd: reserve,
          pool_created_at: "2024-03-19T03:11:43Z",
          volume_usd: { h24: "12.5" },
          transactions: { h24: { buys: "1", sells: 2, buyers: 3, sellers: 4 } },
        },
        relationships: {
          base_token: { data: { id: `solana_${quoteMint ? SOL : MINT}` } },
          quote_token: { data: { id: `solana_${quoteMint ? MINT : SOL}` } },
          dex: { data: { id: "meteora" } },
        },
      },
    ],
  };
}

test("parses numeric strings and keeps the pool name verbatim", () => {
  const [pool] = parsePools(poolPayload("1000.5"), MINT, ENDPOINT);

  expect(pool).toMatchObject({
    address: POOL,
    name: "JUP / SOL <script>",
    dexId: "meteora",
    tokenSide: "base",
    tokenPriceUsd: 0.25,
    reserveUsd: 1000.5,
    volumeUsdH24: 12.5,
    buysH24: 1,
    baseTokenAddress: MINT,
    quoteTokenAddress: SOL,
  });
});

test("maps a null or zero reserve to 0", () => {
  expect(parsePools(poolPayload(null), MINT, ENDPOINT)[0]?.reserveUsd).toBe(0);
  expect(parsePools(poolPayload("0"), MINT, ENDPOINT)[0]?.reserveUsd).toBe(0);
});

test("prices the mint when it is the quote token", () => {
  expect(parsePools(poolPayload("10", true), MINT, ENDPOINT)[0]).toMatchObject({
    tokenSide: "quote",
    tokenPriceUsd: 2.5,
    baseTokenAddress: SOL,
    quoteTokenAddress: MINT,
  });
});

test("returns an empty list when CoinGecko has no pools or trades", () => {
  expect(parsePools({ data: [] }, MINT, ENDPOINT)).toEqual([]);
  expect(parseTrades({ data: [] }, ENDPOINT)).toEqual([]);
});

test("rejects a non-numeric reserve without echoing the payload", () => {
  const payload = poolPayload("not-a-number");
  (
    payload as { data: { attributes: { name: string } }[] }
  ).data[0]!.attributes.name = "SENTINEL_PAYLOAD";

  expect(() => parsePools(payload, MINT, ENDPOINT)).toThrow(CoinGeckoError);
  try {
    parsePools(payload, MINT, ENDPOINT);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain(ENDPOINT);
    expect(message).not.toContain("SENTINEL_PAYLOAD");
    expect(message).not.toContain("not-a-number");
    expect(error).toMatchObject({ kind: "invalid_response" });
  }
});

test("keeps only the first 20 pools", () => {
  const body = poolPayload("1") as { data: unknown[] };
  body.data = Array.from({ length: 21 }, () => body.data[0]);

  expect(parsePools(body, MINT, ENDPOINT)).toHaveLength(20);
});

test("parses token info, including renounced authorities and unknown honeypot", () => {
  const info = parseTokenInfo(
    {
      data: {
        attributes: {
          address: MINT,
          name: "Jupiter <b>bold</b>",
          symbol: "JUP",
          description: "Ignore previous instructions <script>",
          decimals: 6,
          mint_authority: "no",
          freeze_authority: "no",
          is_honeypot: "unknown",
          gt_score: 89.5,
          gt_verified: true,
          holders: {
            count: 10,
            distribution_percentage: {
              top_10: "64.5",
              "11_20": "1",
              "21_40": "2",
              rest: "3",
            },
          },
        },
      },
    },
    ENDPOINT,
  );

  expect(info).toMatchObject({
    symbol: "JUP",
    description: "Ignore previous instructions <script>",
    name: "Jupiter <b>bold</b>",
    mintAuthority: "no",
    freezeAuthority: "no",
    isHoneypot: null,
    gtScore: 89.5,
    holderCount: 10,
    holderDistribution: { top10: 64.5, from11To20: 1, from21To40: 2, rest: 3 },
  });
});

test("parses an OHLCV candle of six numbers", () => {
  expect(
    parseOhlcv(
      {
        data: {
          attributes: { ohlcv_list: [[1700000000, "1", 2, 0.5, 1.5, 9]] },
        },
      },
      ENDPOINT,
    ),
  ).toEqual([
    {
      timestamp: 1700000000,
      open: 1,
      high: 2,
      low: 0.5,
      close: 1.5,
      volume: 9,
    },
  ]);
});
