/**
 * @file The only module that reads process.env.
 * Each getter validates the variables its caller needs, and only when called,
 * so a build or an unrelated route does not fail on unused secrets.
 */

import "server-only";

import { z } from "zod";

const NETWORKS = ["solana", "solana-devnet"] as const;

const networkSchema = z.enum(NETWORKS);
const positiveSchema = z.number().finite().positive();
const absoluteUrlSchema = z.string().url();

export type PaymentNetwork = (typeof NETWORKS)[number];

/** Payment settings for the x402 paywall. */
export type PaymentEnv = {
  payTo: string;
  network: PaymentNetwork;
  priceUsd: number;
  facilitatorUrl?: string;
  cdpApiKeyId?: string;
  cdpApiKeySecret?: string;
};

/** Upstash REST credentials. */
export type RateLimitEnv = {
  url: string;
  token: string;
};

/** Public site settings safe to expose to the browser. */
export type PublicEnv = {
  siteUrl: string;
};

/** CoinGecko Pro credentials. */
export type CoinGeckoEnv = {
  apiKey: string;
};

/** Ed25519 signing seed, still base64, for the attestation signer. */
export type AttestationEnv = {
  secretKey: string;
};

/**
 * Returns a trimmed environment value.
 * A missing variable and a blank one are both treated as unset.
 *
 * @param name The environment variable name.
 * @returns The trimmed value, or undefined when it is unset or blank.
 */
function readEnv(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return undefined;
  }
  return trimmed;
}

/**
 * Returns a required environment value.
 *
 * @param name The environment variable name.
 * @returns The trimmed value.
 * @throws {Error} When the variable is missing or blank. The message names
 * the variable and never includes a value.
 */
function requireEnv(name: string): string {
  const value = readEnv(name);
  if (value === undefined) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

/**
 * Parses a value and replaces Zod's message, which can echo the input.
 *
 * @param schema The schema to apply.
 * @param value The candidate value.
 * @param message The safe error message when parsing fails.
 * @returns The parsed value.
 * @throws {Error} When parsing fails. The message is the one passed in.
 */
function parseValue<T>(
  schema: z.ZodType<T>,
  value: unknown,
  message: string,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(message);
  }
  return parsed.data;
}

/**
 * Returns the CoinGecko API key.
 *
 * @returns The key from COINGECKO_API_KEY.
 * @throws {Error} When COINGECKO_API_KEY is missing or blank.
 */
export function getCoinGeckoEnv(): CoinGeckoEnv {
  return { apiKey: requireEnv("COINGECKO_API_KEY") };
}

/**
 * Returns the attestation signing seed.
 * Format checks beyond non-empty live with the signer, which is the only caller.
 *
 * @returns The base64 seed from ATTESTATION_SECRET_KEY.
 * @throws {Error} When ATTESTATION_SECRET_KEY is missing or blank.
 */
export function getAttestationEnv(): AttestationEnv {
  const secretKey = requireEnv("ATTESTATION_SECRET_KEY");
  const decoded = Buffer.from(secretKey, "base64");
  if (decoded.length !== 32) {
    throw new Error(
      "Invalid environment variable ATTESTATION_SECRET_KEY. Expected base64 for 32 bytes.",
    );
  }
  return { secretKey };
}

/**
 * Returns x402 payment settings.
 * Mainnet settlement needs Coinbase CDP credentials. Devnet does not.
 *
 * @returns Payee, network, price, and optional facilitator and CDP credentials.
 * @throws {Error} When a required variable is missing or a value is invalid.
 * The message names the variable and never includes a value.
 */
export function getPaymentEnv(): PaymentEnv {
  const payTo = requireEnv("X402_PAY_TO");
  const network = parseValue(
    networkSchema,
    requireEnv("X402_NETWORK"),
    "Invalid environment variable X402_NETWORK. Allowed values: solana, solana-devnet.",
  );
  const priceRaw = readEnv("X402_PRICE_USD");
  const priceUsd =
    priceRaw === undefined
      ? 0.01
      : parseValue(
          positiveSchema,
          Number(priceRaw),
          "Invalid environment variable X402_PRICE_USD. Expected a positive number.",
        );
  const facilitatorRaw = readEnv("X402_FACILITATOR_URL");
  const facilitatorUrl =
    facilitatorRaw === undefined
      ? undefined
      : parseValue(
          absoluteUrlSchema,
          facilitatorRaw,
          "Invalid environment variable X402_FACILITATOR_URL. Expected an absolute URL.",
        );
  const cdpApiKeyId = readEnv("CDP_API_KEY_ID");
  const cdpApiKeySecret = readEnv("CDP_API_KEY_SECRET");
  if (network === "solana") {
    if (cdpApiKeyId === undefined) {
      throw new Error("Missing environment variable CDP_API_KEY_ID");
    }
    if (cdpApiKeySecret === undefined) {
      throw new Error("Missing environment variable CDP_API_KEY_SECRET");
    }
  }
  return {
    payTo,
    network,
    priceUsd,
    ...(facilitatorUrl === undefined ? {} : { facilitatorUrl }),
    ...(cdpApiKeyId === undefined ? {} : { cdpApiKeyId }),
    ...(cdpApiKeySecret === undefined ? {} : { cdpApiKeySecret }),
  };
}

/**
 * Returns Upstash credentials, or null outside production when they are unset.
 * Production fails closed so a deploy cannot serve unlimited free traffic.
 *
 * @returns The REST URL and token, or null in non-production when both are unset.
 * @throws {Error} In production when either variable is missing, and outside
 * production when only one of the pair is set.
 */
export function getRateLimitEnv(): RateLimitEnv | null {
  const url = readEnv("UPSTASH_REDIS_REST_URL");
  const token = readEnv("UPSTASH_REDIS_REST_TOKEN");
  const production = process.env.NODE_ENV === "production";
  if (url === undefined && token === undefined) {
    if (production) {
      throw new Error("Missing environment variable UPSTASH_REDIS_REST_URL");
    }
    return null;
  }
  if (url === undefined) {
    throw new Error("Missing environment variable UPSTASH_REDIS_REST_URL");
  }
  if (token === undefined) {
    throw new Error("Missing environment variable UPSTASH_REDIS_REST_TOKEN");
  }
  return {
    url: parseValue(
      absoluteUrlSchema,
      url,
      "Invalid environment variable UPSTASH_REDIS_REST_URL. Expected an absolute URL.",
    ),
    token,
  };
}

/**
 * Returns the free-surface limit per minute. Unset means 20.
 *
 * @returns A positive integer.
 * @throws {Error} When the value is not a positive integer. The value is not included.
 */
export function getRateLimitPerMinute(): number {
  const raw = readEnv("RATE_LIMIT_PER_MINUTE");
  if (raw === undefined) {
    return 20;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(
      "Invalid environment variable RATE_LIMIT_PER_MINUTE. Expected a positive integer.",
    );
  }
  return parsed;
}

/**
 * Returns public site settings.
 *
 * @returns The canonical site URL.
 * @throws {Error} When NEXT_PUBLIC_SITE_URL is missing or not an absolute URL.
 */
export function getPublicEnv(): PublicEnv {
  return {
    siteUrl: parseValue(
      absoluteUrlSchema,
      requireEnv("NEXT_PUBLIC_SITE_URL"),
      "Invalid environment variable NEXT_PUBLIC_SITE_URL. Expected an absolute URL.",
    ),
  };
}
