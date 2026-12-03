/**
 * @file Tests that the UI ships self-hosted fonts and does not call Google Fonts.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

test("ships IBM Plex woff2 files and the OFL license", () => {
  const license = readFileSync(path.join(root, "public/fonts/OFL.txt"), "utf8");
  expect(license).toContain("SIL Open Font License");
  for (const file of [
    "IBMPlexSans-Regular.woff2",
    "IBMPlexSans-Medium.woff2",
    "IBMPlexSans-SemiBold.woff2",
    "IBMPlexMono-Regular.woff2",
    "IBMPlexMono-Medium.woff2",
  ]) {
    const bytes = readFileSync(path.join(root, "public/fonts", file));
    expect(bytes.subarray(0, 4).toString("ascii")).toBe("wOF2");
  }
});

test("does not reference a Google font host", () => {
  const css = readFileSync(path.join(root, "src/app/globals.css"), "utf8");

  expect(css).toContain("/fonts/IBMPlexSans-Regular.woff2");
  expect(css).toContain("prefers-reduced-motion");
  expect(css).not.toContain("fonts.googleapis.com");
  expect(css).not.toContain("fonts.gstatic.com");
});
