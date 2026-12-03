// @vitest-environment jsdom

/**
 * @file Tests for the exit-cost chart.
 */

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ExitCurveChart } from "@/components/ExitCurveChart";

const curve = [
  { sizeUsd: 100, costBps: 12 },
  { sizeUsd: 1000, costBps: 40 },
  { sizeUsd: 50000, costBps: 186 },
];

test("renders one point per curve size and a text alternative", () => {
  const { container } = render(<ExitCurveChart curve={curve} />);

  expect(container.querySelectorAll("circle")).toHaveLength(curve.length);
  expect(screen.getByRole("img").getAttribute("aria-labelledby")).toBeTruthy();
  expect(screen.getByRole("table", { name: "Exit cost by size" })).toBeTruthy();
  expect(screen.getAllByRole("row")).toHaveLength(curve.length + 1);
});

test("says when the curve is empty", () => {
  render(<ExitCurveChart curve={[]} />);

  expect(screen.getByText("No curve for this token.")).toBeTruthy();
});
