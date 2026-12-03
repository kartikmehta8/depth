/**
 * @file HTTP tests for the CoinGecko client. Fetch is stubbed. No network.
 */

import { afterEach, describe, expect, test, vi } from "vitest";

import { retryClock } from "@/lib/coingecko/clock";
import { CoinGeckoError } from "@/lib/coingecko/errors";
import {
  fetchCoinGeckoRaw,
  getPoolOhlcv,
  getPoolTrades,
  getTokenInfo,
  getTokenPools,
} from "@/lib/coingecko";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const POOL = "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg";
const API_KEY = "super-secret-cg-key";

/**
 * Builds a minimal valid pools body.
 *
 * @returns Pools JSON.
 */
function poolsBody(): unknown {
  return {
    data: [
      {
        attributes: {
          address: POOL,
          name: "JUP / SOL",
          base_token_price_usd: "0.22",
          quote_token_price_usd: "66",
          reserve_in_usd: "1544760.5",
          pool_created_at: "2024-03-19T03:11:43Z",
          volume_usd: { h24: "10" },
          transactions: { h24: { buys: 1, sells: 2, buyers: 3, sellers: 4 } },
        },
        relationships: {
          base_token: { data: { id: `solana_${MINT}` } },
          quote_token: {
            data: { id: "solana_So11111111111111111111111111111111111111112" },
          },
          dex: { data: { id: "meteora" } },
        },
      },
    ],
  };
}

/**
 * Returns a JSON response.
 *
 * @param body The JSON value.
 * @param status The HTTP status.
 * @param headers Extra headers.
 * @returns A fetch Response.
 */
function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete process.env.COINGECKO_API_KEY;
});

test("retries a 500 and a timeout before succeeding", async () => {
  let attempt = 0;
  stubFetch(async () => {
    attempt += 1;
    if (attempt === 1) {
      return jsonResponse("upstream", 500);
    }
    if (attempt === 2) {
      throw new DOMException("The operation was aborted", "TimeoutError");
    }
    return jsonResponse(poolsBody());
  });

  await expect(getTokenPools(MINT)).resolves.toHaveLength(1);
  expect(attempt).toBe(3);
});

/**
 * Stubs fetch and the retry clock.
 *
 * @param impl The fetch implementation.
 * @returns The fetch mock and the wait spy.
 */
function stubFetch(
  impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): {
  fetchMock: ReturnType<typeof vi.fn>;
  wait: ReturnType<typeof vi.spyOn>;
} {
  process.env.COINGECKO_API_KEY = API_KEY;
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  const wait = vi.spyOn(retryClock, "wait").mockResolvedValue();
  vi.spyOn(retryClock, "random").mockReturnValue(0.5);
  return { fetchMock, wait };
}

describe("getTokenPools", () => {
  test("returns typed pools from the pro API without leaking the key", async () => {
    const { fetchMock } = stubFetch(async () => jsonResponse(poolsBody()));
    const stdout = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const stderr = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    const pools = await getTokenPools(MINT);

    expect(pools[0]).toMatchObject({
      dexId: "meteora",
      tokenPriceUsd: 0.22,
      reserveUsd: 1544760.5,
      tokenSide: "base",
    });
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { next?: { revalidate?: number } },
    ];
    expect(url).toBe(
      `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${MINT}/pools?include=dex,base_token,quote_token`,
    );
    expect(url).not.toContain(API_KEY);
    expect(new Headers(init.headers).get("x-cg-pro-api-key")).toBe(API_KEY);
    expect(init.next?.revalidate).toBe(60);
    expect(stdout.mock.calls.join("\n")).not.toContain(API_KEY);
    expect(stderr.mock.calls.join("\n")).not.toContain(API_KEY);
  });

  test("retries a 429 with full jitter, then returns the pools", async () => {
    const { fetchMock, wait } = stubFetch(async () => {
      if (fetchMock.mock.calls.length < 3) {
        return jsonResponse({}, 429);
      }
      return jsonResponse(poolsBody());
    });

    await expect(getTokenPools(MINT)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenNthCalledWith(1, 125);
    expect(wait).toHaveBeenNthCalledWith(2, 250);
  });

  test("retries a network error up to 3 attempts", async () => {
    let attempt = 0;
    stubFetch(async () => {
      attempt += 1;
      if (attempt < 3) {
        throw new Error("socket hang up");
      }
      return jsonResponse(poolsBody());
    });

    await expect(getTokenPools(MINT)).resolves.toHaveLength(1);
    expect(attempt).toBe(3);
  });

  test("fails with rate_limited after 3 responses of 429", async () => {
    const { fetchMock, wait } = stubFetch(async () => jsonResponse({}, 429));

    await expect(getTokenPools(MINT)).rejects.toMatchObject({
      kind: "rate_limited",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);
  });

  test("does not retry a 404", async () => {
    const { fetchMock, wait } = stubFetch(async () =>
      jsonResponse({ error: "missing" }, 404),
    );

    await expect(getTokenPools(MINT)).rejects.toMatchObject({
      kind: "not_found",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  test("does not retry plan error 10005 and hides the body", async () => {
    const { fetchMock, wait } = stubFetch(async () =>
      jsonResponse(
        { status: { error_code: 10005, error_message: "plan-secret-body" } },
        403,
      ),
    );

    const error = await getTokenPools(MINT).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CoinGeckoError);
    expect(error).toMatchObject({ kind: "plan_restricted" });
    expect(error instanceof Error ? error.message : "").not.toContain(
      "plan-secret-body",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  test("caps Retry-After at 5 seconds", async () => {
    let attempt = 0;
    const { wait } = stubFetch(async () => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse({}, 429, { "retry-after": "30" });
      }
      return jsonResponse(poolsBody());
    });

    await expect(getTokenPools(MINT)).resolves.toHaveLength(1);
    expect(wait).toHaveBeenCalledWith(5_000);
  });

  test("throws before fetch when the mint is not a Solana address", async () => {
    const { fetchMock } = stubFetch(async () => jsonResponse(poolsBody()));

    await expect(getTokenPools("not-base58")).rejects.toThrow(
      "Invalid Solana address for mint",
    );
    await expect(getPoolTrades("0")).rejects.toThrow(
      "Invalid Solana address for pool",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("names the endpoint when a required field is missing and hides the body", async () => {
    const body = poolsBody() as {
      data: { attributes: { address?: string; name: string } }[];
    };
    delete body.data[0]?.attributes.address;
    body.data[0]!.attributes.name = "SENTINEL_PAYLOAD";
    stubFetch(async () => jsonResponse(body));

    await expect(getTokenPools(MINT)).rejects.toMatchObject({
      kind: "invalid_response",
      endpoint: `/onchain/networks/solana/tokens/${MINT}/pools`,
    });
    try {
      await getTokenPools(MINT);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).toContain(
        `/onchain/networks/solana/tokens/${MINT}/pools`,
      );
      expect(message).not.toContain("SENTINEL_PAYLOAD");
    }
  });
});

test("rejects a non-onchain path and an oversized body without echoing either", async () => {
  const { fetchMock } = stubFetch(
    async () => new Response(`${"A".repeat(2_000_001)}`, { status: 200 }),
  );

  await expect(
    fetchCoinGeckoRaw("https://evil.example/secret-key-path", 60),
  ).rejects.toThrow("Invalid CoinGecko path");
  await expect(getTokenPools(MINT)).rejects.toMatchObject({
    kind: "invalid_response",
  });
  try {
    await getTokenPools(MINT);
  } catch (error) {
    expect(error instanceof Error ? error.message : "").not.toContain("AAAA");
  }
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

describe("other endpoints", () => {
  test("parses trades, token info, and ohlcv and caches the slow ones for an hour", async () => {
    const { fetchMock } = stubFetch(async (input) => {
      const url = String(input);
      if (url.endsWith("/trades")) {
        return jsonResponse({
          data: [
            {
              attributes: {
                kind: "buy",
                volume_in_usd: "4.5",
                tx_from_address: "wallet",
                block_timestamp: "2024-01-01T00:00:00Z",
                is_anomalous: false,
              },
            },
          ],
        });
      }
      if (url.endsWith("/info")) {
        return jsonResponse({
          data: {
            attributes: {
              address: MINT,
              name: "Jupiter",
              symbol: "JUP",
              mint_authority: "no",
              freeze_authority: null,
              is_honeypot: "no",
            },
          },
        });
      }
      return jsonResponse({
        data: { attributes: { ohlcv_list: [[1, 2, 3, 1, 2, 4]] } },
      });
    });

    await expect(getPoolTrades(POOL)).resolves.toEqual([
      {
        kind: "buy",
        volumeUsd: 4.5,
        txFromAddress: "wallet",
        blockTimestamp: "2024-01-01T00:00:00Z",
        isAnomalous: false,
      },
    ]);
    await expect(getTokenInfo(MINT)).resolves.toMatchObject({
      symbol: "JUP",
      isHoneypot: false,
      mintAuthority: "no",
      freezeAuthority: null,
    });
    await expect(
      getPoolOhlcv(POOL, { timeframe: "hour", limit: 2 }),
    ).resolves.toEqual([
      { timestamp: 1, open: 2, high: 3, low: 1, close: 2, volume: 4 },
    ]);

    const revalidates = fetchMock.mock.calls.map((call) => {
      const init = call[1] as { next?: { revalidate?: number } };
      return init.next?.revalidate;
    });
    expect(revalidates).toEqual([60, 3_600, 3_600]);
  });

  test("rejects a bad timeframe before any request", async () => {
    const { fetchMock } = stubFetch(async () => jsonResponse({}));

    await expect(
      getPoolOhlcv(POOL, { timeframe: "week" as "hour", limit: 1 }),
    ).rejects.toThrow("Invalid OHLCV timeframe");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
