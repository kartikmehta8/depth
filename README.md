# Depth

Depth tells an agent what a long-tail Solana trade will cost to exit, and how cheap the price is to move. One call returns the exit cost, the manipulation cost, trust signals, a verdict (`ok`, `caution`, or `avoid`), and an Ed25519 attestation a Solana program can verify.

The paid API is `GET /api/v1/depth`. Agents can also call the free MCP tool `get_depth` at `/api/mcp`. The home page is a placeholder until the report UI lands.

## Architecture

```mermaid
flowchart LR
  Agent --> MCP[api/mcp]
  Agent --> Paid[api/v1/depth]
  MCP --> Report[buildReport]
  Paid --> Report
  Report --> Gecko[CoinGecko]
  Paid --> Pay[x402 USDC]
  Report --> Sign[Ed25519 attestation]
```

MCP and the report page are free and share a rate limit. The paid route settles USDC before it returns a report. `buildReport` does not call the paid URL.

## CoinGecko

Live reports call the CoinGecko Pro onchain API at `https://pro-api.coingecko.com/api/v3`. The key is sent only as the `x-cg-pro-api-key` header.

| Call       | Path                                               |
| ---------- | -------------------------------------------------- |
| Pools      | `GET /onchain/networks/solana/tokens/{mint}/pools` |
| Token info | `GET /onchain/networks/solana/tokens/{mint}/info`  |
| Trades     | `GET /onchain/networks/solana/pools/{pool}/trades` |

The fixture recorder also reads new pools and trending pools. Those calls are not on the request path.

## Solana

Paid calls use x402 exact USDC transfers. `X402_NETWORK` is `solana` or `solana-devnet`. A call with no payment returns `402` and the payment requirements, including a bad query. The facilitator settles only when the report response is a success. Invalid queries, unknown tokens, and upstream failures are not charged.

Each `200` report includes an Ed25519 signature over the `depth-v1` payload. `GET /api/v1/signer` returns the public key. Verification steps are in `docs/onchain-verification.md`.

## Local setup

1. Install Node.js 22 and pnpm 10.
2. `pnpm install --frozen-lockfile`
3. Copy `.env.example` to `.env.local` and fill the values in the table below.
4. `pnpm dev`
5. `pnpm smoke --base-url http://localhost:3000`

Expected: every check prints `ok`, and the command exits 0.

`pnpm check` runs lint, types, format, tests, and the production build.

## Environment

| Name                       | Required   | Purpose                                                             |
| -------------------------- | ---------- | ------------------------------------------------------------------- |
| `COINGECKO_API_KEY`        | yes        | CoinGecko Pro key                                                   |
| `ATTESTATION_SECRET_KEY`   | yes        | Base64 32-byte Ed25519 seed. Create it with `pnpm keys:generate`.   |
| `X402_PAY_TO`              | yes        | Solana address that receives USDC                                   |
| `X402_NETWORK`             | yes        | `solana` or `solana-devnet`                                         |
| `X402_PRICE_USD`           | no         | Price per paid call. Default `0.01`.                                |
| `X402_FACILITATOR_URL`     | no         | Facilitator URL. Devnet defaults to `https://x402.org/facilitator`. |
| `CDP_API_KEY_ID`           | mainnet    | Coinbase CDP key id                                                 |
| `CDP_API_KEY_SECRET`       | mainnet    | Coinbase CDP key secret                                             |
| `UPSTASH_REDIS_REST_URL`   | production | Rate limit store                                                    |
| `UPSTASH_REDIS_REST_TOKEN` | production | Rate limit store                                                    |
| `RATE_LIMIT_PER_MINUTE`    | no         | Free-surface cap per IP. Default `20`.                              |
| `NEXT_PUBLIC_SITE_URL`     | yes        | Canonical site URL, including `https://`                            |
| `AGENT_SOLANA_SECRET_KEY`  | demo only  | Base58 64-byte Solana secret key. Never set this on Vercel.         |

Empty values count as unset. Error text names the variable and does not include the value.

## Deploy on Vercel

1. Import this GitHub repo in Vercel. Framework is Next.js. Node.js version is 22. Install command is `pnpm install --frozen-lockfile`.
2. Add an Upstash Redis database from the Vercel Marketplace. Copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` into the project environment.
3. On your machine, run `pnpm keys:generate`. Put the printed seed in `ATTESTATION_SECRET_KEY`. Do not commit it.
4. Set `COINGECKO_API_KEY` from the CoinGecko Analyst plan.
5. Set `X402_PAY_TO` to the Solana address that should receive USDC. Set `X402_NETWORK` to `solana-devnet` for a first deploy, or `solana` for mainnet.
6. For mainnet, set `CDP_API_KEY_ID` and `CDP_API_KEY_SECRET`. Devnet can leave them empty.
7. Set `NEXT_PUBLIC_SITE_URL` to the production origin, including `https://`. Set `X402_PRICE_USD` to `0.01` if you want the default written down.
8. Leave `RATE_LIMIT_PER_MINUTE` unset to keep 20 requests per minute per IP. Leave `AGENT_SOLANA_SECRET_KEY` unset.
9. Deploy with the Vercel dashboard, or with `vercel link` and then `vercel deploy --prod`.
10. From a checkout with dependencies installed, run `pnpm smoke --base-url https://your-domain`.

Expected: every check passes and the command exits 0. No code change is required after the environment is set.

The first forwarded IP is the client, which is what Vercel sets. Production without Upstash fails closed with `503` on free routes.

## Smoke test

`pnpm smoke --base-url <url>` checks health, the signer, an unpaid `402` for Solana, `/llms.txt`, `/openapi.json`, the home page plus the security headers, and that MCP lists `get_depth`. It never sends a payment.

A trailing slash is removed. `http` is allowed only for `localhost` and `127.0.0.1`. A check that hangs fails after 15 seconds, and the output names that check. Any failure exits 1.

## Demo agent

Fund a devnet key with devnet USDC. Set `AGENT_SOLANA_SECRET_KEY` to the base58 form of the 64-byte secret key (the same bytes as a Solana `id.json`). Keep it in `.env.local` only.

```bash
pnpm demo --base-url http://localhost:3000 --mint JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN
```

Expected: one x402 payment, then `attestation: valid`, then `BUY` when the verdict is `ok`. Otherwise the command prints `SKIP` and up to three reasons.

`--no-guard` prints `unguarded: BUY` and the expected exit cost in basis points. `--network solana-devnet` is the default name used when the wallet does not have enough USDC. A bad signature prints `REJECT: bad signature` and exits 1. A missing key exits 1 and names `AGENT_SOLANA_SECRET_KEY`. The key is never logged.

## Limits

- CLMM and DLMM pools are priced with a constant-product approximation. An unknown dex uses the same model and sets `isApproximate`.
- Organic volume uses the trades page CoinGecko returns for each included pool. The recorded fixtures keep 25 trades so the repo stays small.
- Eval labels were recorded after the collapse. The score checks that state. It does not predict the collapse.
- Pool and trade responses are cached for 60 seconds. Token info is cached for 1 hour.
- Free surfaces allow 20 requests per minute per IP by default.

## Hackathon

The submission needs a public repo, a demo video under 3 minutes, and a note on CoinGecko and Solana. The CoinGecko and Solana sections above are that note.
