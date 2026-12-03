/**
 * @file Typed errors for the CoinGecko client.
 * Messages name the endpoint and never include the upstream body or the API key.
 */

/** Why a CoinGecko call failed. Callers map this to an HTTP problem. */
export type CoinGeckoErrorKind =
  | "not_found"
  | "rate_limited"
  | "plan_restricted"
  | "unavailable"
  | "invalid_response";

const SUMMARIES: Record<CoinGeckoErrorKind, string> = {
  not_found: "CoinGecko has no data",
  rate_limited: "CoinGecko rate limit reached",
  plan_restricted: "CoinGecko plan does not allow this request",
  unavailable: "CoinGecko is unavailable",
  invalid_response: "CoinGecko returned an invalid response",
};

/**
 * Failure from the CoinGecko onchain API, after retries are finished.
 */
export class CoinGeckoError extends Error {
  readonly kind: CoinGeckoErrorKind;
  readonly endpoint: string;
  readonly retryAfterMs?: number;
  readonly retryable: boolean;

  /**
   * Creates an error whose message names the endpoint and not the payload.
   *
   * @param kind The failure class.
   * @param endpoint The path that failed, without the query string.
   * @param options Retry timing. `retryable` defaults to true for rate limits and outages.
   */
  constructor(
    kind: CoinGeckoErrorKind,
    endpoint: string,
    options?: { retryAfterMs?: number; retryable?: boolean },
  ) {
    super(`${SUMMARIES[kind]} for ${endpoint}`);
    this.name = "CoinGeckoError";
    this.kind = kind;
    this.endpoint = endpoint;
    this.retryAfterMs = options?.retryAfterMs;
    this.retryable =
      options?.retryable ?? (kind === "rate_limited" || kind === "unavailable");
  }
}
