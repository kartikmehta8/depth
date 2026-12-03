/**
 * @file Mints the home page offers as search chips, plus UI edge-case mints.
 * The UI imports this module. It has no secrets and no server-only import.
 * Edge mints are valid addresses the mock uses for empty and failure states.
 */

/** A token chip on the home page. */
export type ExampleMint = {
  symbol: string;
  mint: string;
};

/** Established tokens shown as examples. These four are recorded in the fixtures. */
export const EXAMPLE_MINTS = [
  { symbol: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "WIF", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
  { symbol: "JTO", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL" },
] as const;

/**
 * Valid mints that the mock treats as special pages.
 * `unknown` is well formed and intentionally absent from the catalog.
 */
export const EDGE_MINTS = {
  zeroReasons: "29d2S7vB453rNYFdR5Ycwt7y9haRT5fwVwL9zTmBhfV2",
  twentyPools: "3JF3sEqM796hk5WFqA6EtmEwJQ9quALszsfJyvXNQKy3",
  scriptSymbol: "4Ss5JMkXAD9Z7cktFEdrqeMuT6jGMF1pVozTyPHZ6zT4",
  noLiquidity: "5bV6jUfhDHCQVA1WfKBUnXUsboJgoKgkzkKcxr3joew5",
  rateLimited: "6k78AbasGMFFrhG95Pj6jQbqkVt7FQMhVgemxJovWKR6",
  upstream: "7tj9biW3KRJ7EEWmVUGigHiouCTXhV2dzcyvwma7Cyu7",
  unknown: "93MB2qRDNVLxbmmPuYpLdAqn3u2x9ZhaVZK5wELHueP8",
} as const;
