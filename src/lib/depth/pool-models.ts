/**
 * @file Maps a CoinGecko dex id to a pool model.
 * Unknown ids are treated as constant-product and marked approximate.
 */

import type { PoolModel } from "@/lib/depth/types";

/**
 * Dex ids seen in the recorded fixtures.
 * Orca here is Whirlpool, and Meteora ids that say dlmm are concentrated.
 */
const DEX_MODELS: Record<string, PoolModel> = {
  raydium: "cpmm",
  pumpswap: "cpmm",
  "raydium-clmm": "clmm",
  orca: "clmm",
  "meteora-damm-v2": "clmm",
  meteora: "dlmm",
  "meteora-dlmm": "dlmm",
  "meteora-dlmm-pro": "dlmm",
};

/**
 * Resolves the model for a dex id.
 *
 * @param dexId The CoinGecko dex relationship id.
 * @returns The model, and whether the cost from it is an approximation.
 */
export function modelFor(dexId: string): {
  model: PoolModel;
  approximate: boolean;
} {
  const model = DEX_MODELS[dexId];
  if (model === undefined) {
    return { model: "cpmm", approximate: true };
  }
  return { model, approximate: model !== "cpmm" };
}
