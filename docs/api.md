# Depth API

The report page, the paid API, and MCP all use this contract.

Import `buildReport` and `parseDepthQuery` on the server. Do not call the paid URL from the page.

## Query

`parseDepthQuery` reads these parameters:

| Param      | Default  | Rule                                                                                         |
| ---------- | -------- | -------------------------------------------------------------------------------------------- |
| `mint`     | required | Base58, 32 bytes. Anything else is `400 INVALID_QUERY`.                                      |
| `size_usd` | `1000`   | USD notional. Also accepts `size`. Over `1000000`, zero, negative, or not a number is `400`. |
| `side`     | `sell`   | `buy` or `sell`. Anything else is `400`.                                                     |

`size_usd` is the paid API name. `size` is an alias so `/t/[mint]?size=5000&side=sell` works. The `size=5000` in the UI issue is an example, not the default. If both `size_usd` and `size` are set to different numbers, the result is `400`. A repeated parameter is `400`.

A mint that is well formed but unknown is `404 TOKEN_NOT_FOUND`. That is not the same error as a malformed mint.

## Report builder

```ts
buildReport({ mint, sizeUsd, side, nowMs });
```

`nowMs` is optional. Tests pass it. The server clock is used when it is omitted.

The page imports this function and calls it directly. It does not fetch `/api/v1/depth`.

`buildReport` counts against the shared free-surface rate limit unless `countRateLimit` is `false`. The paid route passes `false`, because issue #8 limits free surfaces only. The page and MCP use the default. Report responses send `Cache-Control: private, no-store`.

`NoLiquidityError` from the engine becomes `422 NO_LIQUIDITY`. The page shows an empty report for that code, not a not-found page.

## Rate limit

One limiter for every free surface, including the report page, MCP, `/llms.txt`, and `/openapi.json`.

|                                        |                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Default                                | 20 requests per minute per IP                                                   |
| Env                                    | `RATE_LIMIT_PER_MINUTE` (optional positive integer)                             |
| Identity                               | SHA-256 of the client IP, prefix `depth:rl:`                                    |
| IP                                     | First `x-forwarded-for` entry, then `x-real-ip`, then a shared `unknown` bucket |
| Over limit                             | `429` problem+json, code `RATE_LIMITED`, `Retry-After` set                      |
| Upstash down, or missing in production | `503 RATE_LIMIT_UNAVAILABLE`                                                    |
| Development without Upstash            | No limit. One warning on first use.                                             |

Issue #9's scope text said 30 per minute for the page. The page uses this shared limiter instead.

## Endpoints

| Method        | Path             | Auth               | Result                                    |
| ------------- | ---------------- | ------------------ | ----------------------------------------- |
| `GET`         | `/api/health`    | none               | `{ "status": "ok" }`                      |
| `GET`         | `/api/v1/depth`  | x402 USDC          | `DepthReport`                             |
| `GET`         | `/api/v1/signer` | none               | `{ "signer": "<base58>" }`                |
| `GET`, `POST` | `/api/mcp`       | none, rate limited | MCP tool `get_depth`                      |
| `GET`         | `/llms.txt`      | none, rate limited | Text from `src/lib/docs/openapi.ts`       |
| `GET`         | `/openapi.json`  | none, rate limited | OpenAPI from the same file                |
| `GET`         | `/t/[mint]`      | none, rate limited | HTML report. Not this service's JSON API. |

Price per paid call: `X402_PRICE_USD`, default `0.01`. Network: `X402_NETWORK` (`solana` or `solana-devnet`). `NEXT_PUBLIC_SITE_URL` is the canonical site URL.

A paid call with no payment returns `402` and the x402 payment requirements. Invalid query, unknown token, no liquidity, and upstream failure do not charge.

## DepthReport

```ts
type DepthReport = {
  version: "1";
  token: { mint: string; symbol: string };
  query: { sizeUsd: number; side: "buy" | "sell" };
  generatedAt: string;
  priceUsd: number;
  priceDispersionPct: number;
  totalLiquidityUsd: number;
  exitCostBps: number;
  exitCurve: { sizeUsd: number; costBps: number }[];
  manipulationCostUsd: number;
  pools: {
    address: string;
    dexId: string;
    model: "cpmm" | "clmm" | "dlmm";
    reserveUsd: number;
    included: boolean;
    excludedReason?: ExclusionReason;
  }[];
  isApproximate: boolean;
  confidence: number;
  verdict: "ok" | "caution" | "avoid";
  organicVolumeRatio: number | null;
  top10HolderPct: number | null;
  reasons: {
    code: string;
    severity: "critical" | "high" | "medium" | "low" | "info";
    message: string;
  }[];
  attestation: {
    layout: "depth-v1";
    payload: string;
    signature: string;
    signer: string;
    issuedAt: string;
  };
};
```

`exitCurve` always includes the requested size. That point's `costBps` equals `exitCostBps`. Sizes through $100,000 stay on every curve. A larger query also includes $250,000, $500,000, and $1,000,000 up to the query. Buy and sell share this curve: the virtual pool is balanced, so the impact in basis points matches.

`token` has `symbol` and `mint` only. `symbol` is plain text: C0 controls, DEL, and Unicode format characters (category Cf, including bidi overrides and zero-width marks) are removed, then the symbol is capped at 16 characters. Treat it as untrusted.

`excludedReason` is `LOW_RESERVE`, `PRICE_DEVIATION`, or `INVALID_RESERVE`. No other codes.

`attestation` is present on every `200` report after issue #7. `payload` and `signature` are base64. `signer` is the base58 public key. `issuedAt` is the ISO timestamp decoded from the payload.

`/docs` is rendered from `src/lib/docs/openapi.ts`. That module also feeds `/llms.txt` and `/openapi.json`.

## Errors

Every error body is `application/problem+json`:

```ts
type Problem = {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
};
```

| Status | Code                      | When                                     |
| ------ | ------------------------- | ---------------------------------------- |
| 400    | `INVALID_QUERY`           | Bad mint, size, or side                  |
| 402    | x402 body                 | Paid route, no payment                   |
| 404    | `TOKEN_NOT_FOUND`         | Well-formed mint, CoinGecko has no token |
| 422    | `NO_LIQUIDITY`            | No usable pool                           |
| 429    | `RATE_LIMITED`            | Free surface over the limit              |
| 503    | `UPSTREAM_UNAVAILABLE`    | CoinGecko failed. `Retry-After` set      |
| 503    | `PAYMENTS_NOT_CONFIGURED` | Payment env missing. Never a free `200`  |
| 503    | `RATE_LIMIT_UNAVAILABLE`  | Limiter cannot run. Fail closed          |

MCP returns these as tool errors with the same `code`, except the rate limit, which is HTTP `429` before the tool runs. Tool output never includes raw upstream text.

## Example mints

Import `EXAMPLE_MINTS` from `src/lib/example-mints.ts`. The chips are JUP, BONK, WIF, and JTO. Those four mints are in the CoinGecko fixtures.

## Where this differs from older issue text

1. `buildReport` takes one object, `{ mint, sizeUsd, side }`, not `(mint, options)`.
2. `size` is accepted as an alias of `size_usd`.
3. The report page shares the 20/minute limiter. It does not use a separate 30/minute limit.
4. Report responses send `Cache-Control: private, no-store` (this still includes `no-store`).
5. `attestation` adds `issuedAt` when the payload decodes. Signing always produces a decodable payload.
6. The paid route calls `buildReport` with `countRateLimit: false`. The page and MCP count against the free limiter.
