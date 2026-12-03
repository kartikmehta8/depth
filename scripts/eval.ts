/**
 * @file Scores the recorded fixtures and fails when labels do not separate.
 * The clock is the latest recordedAt, so the result does not drift with the wall clock.
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  parsePools,
  parseTokenInfo,
  parseTrades,
} from "../src/lib/coingecko/schemas";
import { computeDepth } from "../src/lib/depth/compute-depth";
import { assessToken, type Assessment } from "../src/lib/signals/assess-token";

/** Trade size used for every eval row. */
export const EVAL_SIZE_USD = 1_000;

/** One scored fixture row. */
export type EvalRow = {
  symbol: string;
  label: "established" | "collapsed";
  confidence: number;
  verdict: Assessment["verdict"];
  reasons: string[];
};

type Manifest = {
  tokens: {
    mint: string;
    symbol: string;
    label: "established" | "collapsed";
    recordedAt: string;
  }[];
};

/**
 * Scores every token in a fixture directory.
 *
 * @param root Directory that contains manifest.json. Defaults to the repo fixtures.
 * @returns One row per token.
 */
export function scoreFixtures(
  root = path.resolve(process.cwd(), "fixtures/coingecko"),
): EvalRow[] {
  const manifest = JSON.parse(
    readFileSync(path.join(root, "manifest.json"), "utf8"),
  ) as Manifest;
  const nowMs = Math.max(
    ...manifest.tokens.map((token) => Date.parse(token.recordedAt)),
  );
  return manifest.tokens.map((token) => {
    const directory = path.join(root, token.mint);
    const pools = parsePools(
      JSON.parse(
        readFileSync(path.join(directory, "pools.json"), "utf8"),
      ) as unknown,
      token.mint,
      token.mint,
    );
    const depth = computeDepth(
      pools.map((pool) => ({
        address: pool.address,
        dexId: pool.dexId,
        reserveUsd: pool.reserveUsd,
        priceUsd: pool.tokenPriceUsd,
      })),
      { sizeUsd: EVAL_SIZE_USD, side: "sell" },
    );
    const trades = readdirSync(directory)
      .filter((name) => name.startsWith("trades-"))
      .flatMap((name) =>
        parseTrades(
          JSON.parse(
            readFileSync(path.join(directory, name), "utf8"),
          ) as unknown,
          name,
        ),
      );
    const tokenInfo = parseTokenInfo(
      JSON.parse(
        readFileSync(path.join(directory, "info.json"), "utf8"),
      ) as unknown,
      token.mint,
    );
    const created = pools
      .map((pool) => Date.parse(pool.poolCreatedAt))
      .filter((value) => Number.isFinite(value));
    const oldestPoolCreatedAtMs =
      created.length === 0 ? null : Math.min(...created);
    const assessment = assessToken({
      depth,
      trades,
      tokenInfo,
      nowMs,
      oldestPoolCreatedAtMs,
      sizeUsd: EVAL_SIZE_USD,
    });
    return {
      symbol: token.symbol,
      label: token.label,
      confidence: assessment.confidence,
      verdict: assessment.verdict,
      reasons: assessment.reasons.slice(0, 3).map((reason) => reason.code),
    };
  });
}

/**
 * Reports whether every collapsed token scores below every established token.
 *
 * @param rows Scored rows.
 * @returns True when the labels separate.
 */
export function labelsSeparate(rows: readonly EvalRow[]): boolean {
  const established = rows
    .filter((row) => row.label === "established")
    .map((row) => row.confidence);
  const collapsed = rows
    .filter((row) => row.label === "collapsed")
    .map((row) => row.confidence);
  const lowestEstablished = Math.min(...established);
  const highestCollapsed = Math.max(...collapsed);
  return highestCollapsed < lowestEstablished;
}

/**
 * Prints the score table.
 *
 * @param rows Scored rows.
 */
export function formatEvalTable(rows: readonly EvalRow[]): string {
  const lines = ["symbol\tlabel\tconfidence\tverdict\treasons"];
  for (const row of rows) {
    lines.push(
      `${row.symbol}\t${row.label}\t${row.confidence}\t${row.verdict}\t${row.reasons.join(",")}`,
    );
  }
  return lines.join("\n");
}

const isDirect =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  const rows = scoreFixtures();
  process.stdout.write(`${formatEvalTable(rows)}\n`);
  if (!labelsSeparate(rows)) {
    process.stderr.write(
      "A collapsed token scored at or above an established token.\n",
    );
    process.exit(1);
  }
  process.stdout.write(
    "Every collapsed token scored below every established token.\n",
  );
}
