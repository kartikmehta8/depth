/**
 * @file x402 paywall for the depth route.
 * Settlement happens only after the handler returns a status under 400.
 */

import { HTTPFacilitatorClient, x402ResourceServer } from "@x402/core/server";
import { withX402 } from "@x402/next";
import { ExactSvmScheme } from "@x402/svm/exact/server";
import type { NextRequest, NextResponse } from "next/server";

import { getPaymentEnv, type PaymentEnv } from "@/lib/env";

const NETWORKS = {
  solana: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
  "solana-devnet": "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1",
} as const;

const DEFAULT_FACILITATORS = {
  solana: "https://api.cdp.coinbase.com/platform/v2/x402",
  "solana-devnet": "https://x402.org/facilitator",
} as const;

/**
 * CAIP-2 network id for the configured Solana cluster.
 *
 * @param network The env network name.
 * @returns The CAIP-2 id.
 */
export function caip2Network(
  network: PaymentEnv["network"],
): `${string}:${string}` {
  return NETWORKS[network];
}

/**
 * Price string the paywall advertises.
 *
 * @param priceUsd The configured price.
 * @returns A string such as "$0.01".
 */
export function priceLabel(priceUsd: number): string {
  return `$${priceUsd}`;
}

/**
 * Wraps a handler so unpaid calls get 402 and paid calls settle after success.
 *
 * @param handler The route handler.
 * @param payment Payment settings.
 * @returns The wrapped handler.
 */
export function paywallFor(
  handler: (request: NextRequest) => Promise<NextResponse>,
  payment: PaymentEnv,
): (request: NextRequest) => Promise<NextResponse> {
  const network = caip2Network(payment.network);
  const facilitatorUrl =
    payment.facilitatorUrl ?? DEFAULT_FACILITATORS[payment.network];
  const facilitator = new HTTPFacilitatorClient({
    url: facilitatorUrl,
    createAuthHeaders:
      payment.cdpApiKeyId !== undefined && payment.cdpApiKeySecret !== undefined
        ? cdpAuthHeaders(payment.cdpApiKeyId, payment.cdpApiKeySecret)
        : undefined,
  });
  const server = new x402ResourceServer(facilitator).register(
    network,
    new ExactSvmScheme(),
  );
  return withX402(
    handler,
    {
      accepts: [
        {
          scheme: "exact",
          price: priceLabel(payment.priceUsd),
          network,
          payTo: payment.payTo,
        },
      ],
      description: "Depth report for one Solana token",
      mimeType: "application/json",
    },
    server,
  );
}

/**
 * Builds facilitator auth headers from the CDP key pair.
 * The secret is sent only to the configured facilitator, never to the caller.
 *
 * @param keyId CDP key id.
 * @param keySecret CDP key secret.
 * @returns A header factory.
 */
function cdpAuthHeaders(
  keyId: string,
  keySecret: string,
): () => Promise<{
  verify: Record<string, string>;
  settle: Record<string, string>;
  supported: Record<string, string>;
}> {
  return async () => {
    const headers = {
      Authorization: `Bearer ${keyId}`,
      "X-CDP-API-KEY-SECRET": keySecret,
    };
    return { verify: headers, settle: headers, supported: headers };
  };
}

/**
 * Reads payment settings, or null when they are not configured.
 *
 * @returns Payment settings, or null.
 */
export function readPaymentEnv(): PaymentEnv | null {
  try {
    return getPaymentEnv();
  } catch {
    return null;
  }
}
