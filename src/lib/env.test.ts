/**
 * @file Tests for environment getters.
 */

import { afterEach, describe, expect, test } from "vitest";

import {
  getAttestationEnv,
  getCoinGeckoEnv,
  getPaymentEnv,
  getPublicEnv,
  getRateLimitEnv,
} from "@/lib/env";

const TOUCHED = [
  "COINGECKO_API_KEY",
  "ATTESTATION_SECRET_KEY",
  "X402_PAY_TO",
  "X402_NETWORK",
  "X402_PRICE_USD",
  "X402_FACILITATOR_URL",
  "CDP_API_KEY_ID",
  "CDP_API_KEY_SECRET",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "NEXT_PUBLIC_SITE_URL",
  "NODE_ENV",
] as const;

const env = process.env as Record<string, string | undefined>;
const previous = new Map<string, string | undefined>();

for (const name of TOUCHED) {
  previous.set(name, env[name]);
}

afterEach(() => {
  for (const name of TOUCHED) {
    const value = previous.get(name);
    if (value === undefined) {
      delete env[name];
    } else {
      env[name] = value;
    }
  }
});

/**
 * Sets variables for one test. Undefined deletes the variable.
 *
 * @param values Names and values to apply.
 */
function setEnv(values: Record<string, string | undefined>): void {
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) {
      delete env[name];
    } else {
      env[name] = value;
    }
  }
}

describe("getCoinGeckoEnv", () => {
  test("returns the api key", () => {
    setEnv({ COINGECKO_API_KEY: "cg-test-key" });

    expect(getCoinGeckoEnv()).toEqual({ apiKey: "cg-test-key" });
  });

  test("treats an empty string as missing and does not echo a value", () => {
    setEnv({ COINGECKO_API_KEY: "   " });

    expect(() => getCoinGeckoEnv()).toThrowError(
      "Missing environment variable COINGECKO_API_KEY",
    );
  });
});

describe("getAttestationEnv", () => {
  test("names ATTESTATION_SECRET_KEY when it is missing", () => {
    setEnv({ ATTESTATION_SECRET_KEY: undefined });

    expect(() => getAttestationEnv()).toThrowError(
      "Missing environment variable ATTESTATION_SECRET_KEY",
    );
  });
});

describe("getPaymentEnv", () => {
  test("defaults the price to 0.01 and skips CDP keys on devnet", () => {
    setEnv({
      X402_PAY_TO: "PayToAddress111111111111111111111111111111",
      X402_NETWORK: "solana-devnet",
      X402_PRICE_USD: undefined,
      X402_FACILITATOR_URL: undefined,
      CDP_API_KEY_ID: undefined,
      CDP_API_KEY_SECRET: undefined,
    });

    expect(getPaymentEnv()).toEqual({
      payTo: "PayToAddress111111111111111111111111111111",
      network: "solana-devnet",
      priceUsd: 0.01,
    });
  });

  test("rejects a network outside the allowed pair without echoing values", () => {
    setEnv({
      X402_PAY_TO: "secret-pay-to",
      X402_NETWORK: "ethereum",
      X402_PRICE_USD: "secret-price",
    });

    expect(() => getPaymentEnv()).toThrowError(
      "Invalid environment variable X402_NETWORK. Allowed values: solana, solana-devnet.",
    );
    try {
      getPaymentEnv();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("ethereum");
      expect(message).not.toContain("secret-pay-to");
      expect(message).not.toContain("secret-price");
    }
  });

  test("rejects a non-numeric, zero, or negative price", () => {
    setEnv({
      X402_PAY_TO: "PayToAddress111111111111111111111111111111",
      X402_NETWORK: "solana-devnet",
    });

    for (const price of ["nope", "0", "-1", "NaN", "Infinity"]) {
      setEnv({ X402_PRICE_USD: price });
      expect(() => getPaymentEnv()).toThrowError(
        "Invalid environment variable X402_PRICE_USD. Expected a positive number.",
      );
    }
  });

  test("names the missing CDP credential on solana mainnet", () => {
    setEnv({
      X402_PAY_TO: "PayToAddress111111111111111111111111111111",
      X402_NETWORK: "solana",
      X402_PRICE_USD: "0.02",
      CDP_API_KEY_ID: undefined,
      CDP_API_KEY_SECRET: "cdp-secret",
    });

    expect(() => getPaymentEnv()).toThrowError(
      "Missing environment variable CDP_API_KEY_ID",
    );

    setEnv({ CDP_API_KEY_ID: "cdp-id", CDP_API_KEY_SECRET: "" });

    expect(() => getPaymentEnv()).toThrowError(
      "Missing environment variable CDP_API_KEY_SECRET",
    );
  });

  test("returns mainnet settings when CDP credentials are set", () => {
    setEnv({
      X402_PAY_TO: "PayToAddress111111111111111111111111111111",
      X402_NETWORK: "solana",
      X402_PRICE_USD: "0.02",
      X402_FACILITATOR_URL: "https://facilitator.example/pay",
      CDP_API_KEY_ID: "cdp-id",
      CDP_API_KEY_SECRET: "cdp-secret",
    });

    expect(getPaymentEnv()).toEqual({
      payTo: "PayToAddress111111111111111111111111111111",
      network: "solana",
      priceUsd: 0.02,
      facilitatorUrl: "https://facilitator.example/pay",
      cdpApiKeyId: "cdp-id",
      cdpApiKeySecret: "cdp-secret",
    });
  });
});

describe("getRateLimitEnv", () => {
  test("returns null outside production when Upstash is unset", () => {
    setEnv({
      NODE_ENV: "development",
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    });

    expect(getRateLimitEnv()).toBeNull();
  });

  test("throws in production when Upstash is unset", () => {
    setEnv({
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    });

    expect(() => getRateLimitEnv()).toThrowError(
      "Missing environment variable UPSTASH_REDIS_REST_URL",
    );
  });

  test("names the missing half of a partial Upstash pair", () => {
    setEnv({
      NODE_ENV: "development",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "",
    });

    expect(() => getRateLimitEnv()).toThrowError(
      "Missing environment variable UPSTASH_REDIS_REST_TOKEN",
    );
  });
});

describe("getPublicEnv", () => {
  test("returns the site url", () => {
    setEnv({ NEXT_PUBLIC_SITE_URL: "https://depth.example" });

    expect(getPublicEnv()).toEqual({ siteUrl: "https://depth.example" });
  });

  test("names NEXT_PUBLIC_SITE_URL when it is missing", () => {
    setEnv({ NEXT_PUBLIC_SITE_URL: undefined });

    expect(() => getPublicEnv()).toThrowError(
      "Missing environment variable NEXT_PUBLIC_SITE_URL",
    );
  });
});

describe("import time", () => {
  test("does not read environment variables while the module loads", async () => {
    for (const name of TOUCHED) {
      delete env[name];
    }

    await expect(import("@/lib/env")).resolves.toBeTruthy();
  });
});
