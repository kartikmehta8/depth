/**
 * @file Tests for the fixture recorder command.
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

import { expect, test } from "vitest";

import { recordFixtures } from "./record-fixtures";

test("exits 1 and writes nothing when COINGECKO_API_KEY is missing", async () => {
  const previous = process.env.COINGECKO_API_KEY;
  delete process.env.COINGECKO_API_KEY;
  const outDir = mkdtempSync(path.join(tmpdir(), "depth-fixtures-"));

  try {
    await expect(recordFixtures(["--out", outDir])).resolves.toBe(1);
    expect(spawnSync("ls", [outDir], { encoding: "utf8" }).stdout).toBe("");
  } finally {
    if (previous === undefined) {
      delete process.env.COINGECKO_API_KEY;
    } else {
      process.env.COINGECKO_API_KEY = previous;
    }
  }
});

test("the CLI names COINGECKO_API_KEY and does not create the output directory", () => {
  const outDir = path.join(tmpdir(), `depth-fixtures-cli-${process.pid}`);
  const result = spawnSync(
    "pnpm",
    ["exec", "tsx", "scripts/record-fixtures.ts", "--out", outDir],
    {
      cwd: path.resolve(import.meta.dirname, ".."),
      env: { ...process.env, COINGECKO_API_KEY: "" },
      encoding: "utf8",
    },
  );

  expect(result.status).toBe(1);
  expect(result.stderr).toContain(
    "Missing environment variable COINGECKO_API_KEY",
  );
  expect(result.stderr).not.toContain("super-secret");
  const listed = spawnSync("ls", [outDir], { encoding: "utf8" });
  expect(listed.status).not.toBe(0);
});
