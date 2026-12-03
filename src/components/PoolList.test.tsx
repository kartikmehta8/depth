// @vitest-environment jsdom

/**
 * @file Tests for one pool and twenty pools, including a long venue name.
 */

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { PoolList } from "@/components/PoolList";
import { EDGE_MINTS } from "@/lib/example-mints";
import { loadReportPage } from "@/lib/report/adapter";

test("renders one pool", async () => {
  const result = await loadReportPage({
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    searchParams: {},
  });
  if (result.status !== 200) {
    throw new Error("expected the WIF fixture");
  }

  render(<PoolList pools={result.report.pools} />);

  expect(screen.getAllByRole("row")).toHaveLength(2);
  expect(screen.getByText("Orca")).toBeTruthy();
});

test("renders twenty pools and wraps a long venue name", async () => {
  const result = await loadReportPage({
    mint: EDGE_MINTS.twentyPools,
    searchParams: {},
  });
  if (result.status !== 200) {
    throw new Error("expected the twenty-pool fixture");
  }
  const longName =
    "Very Long Decentralized Exchange Name That Must Wrap On A Phone";

  render(<PoolList pools={result.report.pools} />);

  expect(screen.getAllByRole("row")).toHaveLength(21);
  const cell = screen.getByText(longName);
  expect(cell.className).toContain("break-words");
  expect(screen.getByText("Excluded: Low reserve")).toBeTruthy();
});
