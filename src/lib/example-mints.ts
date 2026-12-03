/**
 * @file Mints the home page offers as search chips.
 * The UI imports this module. It has no secrets and no server-only import.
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
