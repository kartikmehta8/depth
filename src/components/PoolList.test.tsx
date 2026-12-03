// @vitest-environment jsdom

/**
 * @file Tests for one pool and twenty pools, including a long venue name.
 */

import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { PoolList } from "@/components/PoolList";
import { samplePool } from "@/test/sample-report";

test("renders one pool", () => {
  render(<PoolList pools={[samplePool()]} />);

  expect(screen.getAllByRole("row")).toHaveLength(2);
  expect(screen.getByText("Orca")).toBeTruthy();
});

test("renders twenty pools and wraps a long venue name", () => {
  const longName =
    "Very Long Decentralized Exchange Name That Must Wrap On A Phone";
  const pools = Array.from({ length: 20 }, (_, index) =>
    samplePool({
      address: `pool-${index}`,
      dexId: index === 0 ? longName : "Orca",
      included: index !== 1,
      excludedReason: index === 1 ? "LOW_RESERVE" : undefined,
    }),
  );

  render(<PoolList pools={pools} />);

  const tables = screen.getAllByRole("table");
  const summary = screen.getByText("Show all 20");
  expect(tables).toHaveLength(2);
  expect(summary.closest("details")?.open).toBe(false);
  expect(within(tables[0]!).getAllByRole("row")).toHaveLength(7);
  expect(within(tables[1]!).getAllByRole("row")).toHaveLength(15);
  const cell = screen.getByText(longName);
  expect(cell.className).toContain("break-words");
  expect(screen.getByText("Excluded: Low reserve")).toBeTruthy();
});
