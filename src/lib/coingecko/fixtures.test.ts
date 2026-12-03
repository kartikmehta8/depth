/**
 * @file Checks that every recorded CoinGecko fixture matches the client schemas.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vitest";
import { z } from "zod";

import { EXAMPLE_MINTS } from "@/lib/example-mints";
import {
  parseOhlcv,
  parsePools,
  parseTokenInfo,
  parseTrades,
} from "@/lib/coingecko/schemas";

const FIXTURE_ROOT = path.resolve(process.cwd(), "fixtures/coingecko");
const MAX_BYTES = 5 * 1024 * 1024;

const manifestSchema = z.object({
  note: z.string().min(1),
  tokens: z
    .array(
      z.object({
        mint: z.string().min(32),
        symbol: z.string().min(1),
        label: z.enum(["established", "collapsed"]),
        reason: z.string().min(1),
        recordedAt: z.string().datetime(),
      }),
    )
    .length(20),
});

/**
 * Lists files under a directory.
 *
 * @param directory The directory to walk.
 * @returns Absolute file paths.
 */
function filesIn(directory: string): string[] {
  const entries = readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(fullPath) : [fullPath];
  });
}

test("parses 10 established and 10 collapsed fixtures under 5 MB", () => {
  const manifest = manifestSchema.parse(
    JSON.parse(readFileSync(path.join(FIXTURE_ROOT, "manifest.json"), "utf8")),
  );
  const established = manifest.tokens.filter(
    (token) => token.label === "established",
  );
  const collapsed = manifest.tokens.filter(
    (token) => token.label === "collapsed",
  );
  expect(established).toHaveLength(10);
  expect(collapsed).toHaveLength(10);
  expect(manifest.note.toLowerCase()).toContain("after the collapse");

  for (const example of EXAMPLE_MINTS) {
    expect(manifest.tokens.some((token) => token.mint === example.mint)).toBe(
      true,
    );
  }

  const files = filesIn(FIXTURE_ROOT);
  const totalBytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
  expect(totalBytes).toBeLessThan(MAX_BYTES);

  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  if (apiKey) {
    for (const file of files) {
      expect(readFileSync(file, "utf8")).not.toContain(apiKey);
    }
  }

  for (const token of manifest.tokens) {
    const directory = path.join(FIXTURE_ROOT, token.mint);
    const names = readdirSync(directory);
    expect(names).toContain("pools.json");
    expect(names).toContain("info.json");
    const pools = parsePools(
      JSON.parse(readFileSync(path.join(directory, "pools.json"), "utf8")),
      token.mint,
      `fixtures/${token.mint}/pools.json`,
    );
    expect(pools.length).toBeGreaterThan(0);
    parseTokenInfo(
      JSON.parse(readFileSync(path.join(directory, "info.json"), "utf8")),
      `fixtures/${token.mint}/info.json`,
    );
    const tradeFiles = names.filter((name) => name.startsWith("trades-"));
    const ohlcvFiles = names.filter((name) => name.startsWith("ohlcv-"));
    expect(tradeFiles.length).toBeGreaterThan(0);
    expect(ohlcvFiles).toHaveLength(1);
    for (const name of tradeFiles) {
      parseTrades(
        JSON.parse(readFileSync(path.join(directory, name), "utf8")),
        `fixtures/${token.mint}/${name}`,
      );
    }
    for (const name of ohlcvFiles) {
      const candles = parseOhlcv(
        JSON.parse(readFileSync(path.join(directory, name), "utf8")),
        `fixtures/${token.mint}/${name}`,
      );
      expect(candles.length).toBeGreaterThan(0);
    }
    if (token.label === "collapsed") {
      expect(token.reason).toMatch(/Dropped \d+(\.\d+)?%/);
    }
  }
});
