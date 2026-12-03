/**
 * @file Public price and site URL for the home and docs pages.
 * Payment setup can be missing while the UI is reviewed. The documented
 * default is $0.01, and the local site URL is only a stand-in.
 */

import "server-only";

import { getPaymentEnv, getPublicEnv } from "@/lib/env";
import { log } from "@/lib/log";

/** Used when NEXT_PUBLIC_SITE_URL is unset, so a preview still renders. */
export const DEFAULT_SITE_URL = "http://localhost:3000";

/** Documented price per paid call when payment settings are unset. */
export const DEFAULT_PRICE_USD = 0.01;

let warnedSite = false;
let warnedPrice = false;

/**
 * Returns the site URL and the price per call for display.
 * A missing setting is logged once and replaced with the documented default.
 * The log never includes the variable's value.
 *
 * @returns The canonical site URL and the USD price per paid call.
 */
export function readPublicCopy(): { siteUrl: string; priceUsd: number } {
  let siteUrl = DEFAULT_SITE_URL;
  let priceUsd = DEFAULT_PRICE_USD;
  try {
    siteUrl = getPublicEnv().siteUrl;
  } catch {
    if (!warnedSite) {
      warnedSite = true;
      log("warn", "NEXT_PUBLIC_SITE_URL is unset. Using the local default.");
    }
  }
  try {
    priceUsd = getPaymentEnv().priceUsd;
  } catch {
    if (!warnedPrice) {
      warnedPrice = true;
      log("warn", "Payment settings are unset. Using the default price.");
    }
  }
  return { siteUrl, priceUsd };
}
