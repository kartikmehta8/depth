// @vitest-environment jsdom

/**
 * @file Tests for the exit-cost chart.
 */

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ExitCurveChart } from "@/components/ExitCurveChart";
import { formatUsdCompact } from "@/lib/format";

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

test("plots a 250000 sell once and labels 13.00 percent on that point", () => {
  const extended = [
    { sizeUsd: 100, costBps: 12 },
    { sizeUsd: 100_000, costBps: 577 },
    { sizeUsd: 250_000, costBps: 1300 },
    { sizeUsd: 250_000, costBps: 1300 },
  ];
  const { container } = render(
    <ExitCurveChart
      curve={extended}
      sizeUsd={250_000}
      selectedCostBps={1300}
    />,
  );
  const circles = container.querySelectorAll('circle[data-size="250000"]');
  const sounding = container.querySelector("[data-sounding='selected']");

  expect(container.querySelectorAll("circle")).toHaveLength(3);
  expect(circles).toHaveLength(1);
  expect(sounding?.getAttribute("x1")).toBe(circles[0]?.getAttribute("cx"));
  expect(
    screen.getByText(`Selected ${formatUsdCompact(250_000)} · 13.00%`),
  ).toBeTruthy();
  expect(container.querySelector(".chart-y")?.textContent).toContain("13.00%");
  expect(container.querySelector(".chart-x")?.textContent).toContain(
    formatUsdCompact(250_000),
  );
  expect(container.querySelector(".chart-x")?.textContent).not.toContain(
    formatUsdCompact(1_000_000),
  );
  expect(screen.getByRole("img").querySelector("title")?.textContent).toContain(
    "13.00%",
  );
  expect(screen.getAllByRole("row")).toHaveLength(4);
  expect(screen.getByRole("cell", { name: "13.00%" })).toBeTruthy();
});

test("keeps the 100000 grid when the selected size is already on it", () => {
  const grid = [
    { sizeUsd: 100, costBps: 12 },
    { sizeUsd: 50_000, costBps: 309 },
    { sizeUsd: 100_000, costBps: 577 },
  ];
  const { container } = render(
    <ExitCurveChart curve={grid} sizeUsd={50_000} selectedCostBps={309} />,
  );
  const selected = container.querySelector('circle[data-size="50000"]');
  const sounding = container.querySelector("[data-sounding='selected']");

  expect(container.querySelectorAll("circle")).toHaveLength(3);
  expect(sounding?.getAttribute("x1")).toBe(selected?.getAttribute("cx"));
  expect(container.querySelector(".chart-y")?.textContent).toContain("5.77%");
  expect(container.querySelector(".chart-y")?.textContent).not.toContain(
    "13.00%",
  );
  expect(
    screen.getByText(`Selected ${formatUsdCompact(50_000)} · 3.09%`),
  ).toBeTruthy();
});

test("does not draw a sounding line for a size the curve does not contain", () => {
  const { container } = render(
    <ExitCurveChart curve={curve} sizeUsd={1_000_000} selectedCostBps={1300} />,
  );

  expect(container.querySelector("[data-sounding='selected']")).toBeNull();
  expect(container.querySelectorAll("circle")).toHaveLength(curve.length);
  expect(container.querySelector(".chart-y")?.textContent).toContain("1.86%");
});
