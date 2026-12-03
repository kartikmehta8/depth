/**
 * @file Contrast checks for the field outline and placeholder.
 */

import { readFileSync } from "node:fs";

import { expect, test } from "vitest";

/**
 * Relative luminance of a hex color.
 *
 * @param hex Six digits, without a hash.
 * @returns Luminance from 0 to 1.
 */
function luminance(hex: string): number {
  const channel = (pair: string) => {
    const value = Number.parseInt(pair, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(hex.slice(0, 2)) +
    0.7152 * channel(hex.slice(2, 4)) +
    0.0722 * channel(hex.slice(4, 6))
  );
}

/**
 * Contrast ratio of two hex colors.
 *
 * @param left A #rrggbb color.
 * @param right A #rrggbb color.
 * @returns The WCAG contrast ratio.
 */
function contrast(left: string, right: string): number {
  const lighter = Math.max(luminance(left.slice(1)), luminance(right.slice(1)));
  const darker = Math.min(luminance(left.slice(1)), luminance(right.slice(1)));
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Reads one custom property from the stylesheet.
 *
 * @param css The stylesheet.
 * @param name The property, including the leading dashes.
 * @returns The hex value.
 */
function color(css: string, name: string): string {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (match?.[1] === undefined) {
    throw new Error(`missing ${name}`);
  }
  return match[1].toLowerCase();
}

test("the field outline clears 3:1 and the placeholder clears text contrast", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const control = color(css, "--control");
  const themeControl = color(css, "--color-control");
  const ground = color(css, "--ground");
  const surface = color(css, "--surface");
  const faint = color(css, "--faint");

  expect(themeControl).toBe(control);
  expect(control).not.toBe("#7ad4e8");
  expect(contrast(control, ground)).toBeGreaterThanOrEqual(3);
  expect(contrast(control, surface)).toBeGreaterThanOrEqual(3);
  expect(contrast(faint, surface)).toBeGreaterThanOrEqual(4.5);
});
