// @vitest-environment jsdom

/**
 * @file Tests for report page states and the missing loading shell.
 */

import { existsSync } from "node:fs";
import path from "node:path";

import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import ReportPage from "@/app/t/[mint]/page";
import { sampleReport } from "@/test/sample-report";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

const { loadReportPage, notFound } = vi.hoisted(() => ({
  loadReportPage: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "accept-language": "en-US" }),
}));

vi.mock("next/navigation", () => ({
  notFound,
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("@/lib/report/adapter", () => ({
  loadReportPage,
}));

beforeEach(() => {
  loadReportPage.mockReset();
  notFound.mockClear();
});

test("the report route does not stream a loading shell", () => {
  expect(existsSync(path.join(import.meta.dirname, "loading.tsx"))).toBe(false);
});

test("calls notFound before rendering a shell for an unknown mint", async () => {
  loadReportPage.mockResolvedValue({ status: 404, code: "TOKEN_NOT_FOUND" });

  await expect(
    ReportPage({
      params: Promise.resolve({ mint: MINT }),
      searchParams: Promise.resolve({}),
    }),
  ).rejects.toThrow("NEXT_NOT_FOUND");
  expect(notFound).toHaveBeenCalledOnce();
});

test("asks for a valid mint and does not show the size form", async () => {
  loadReportPage.mockResolvedValue({
    status: 400,
    code: "INVALID_QUERY",
    detail: "mint must be a Solana address.",
  });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: "not-a-mint" }),
    searchParams: Promise.resolve({}),
  });
  render(ui);

  const invalid = screen
    .getAllByRole("textbox", { name: "Mint address" })
    .find((field) => field.getAttribute("aria-invalid") === "true");
  expect((invalid as HTMLInputElement | undefined)?.value).toBe("not-a-mint");
  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a valid Solana mint address.",
  );
  expect(screen.queryByRole("spinbutton")).toBeNull();
});

test("keeps the size form when the mint is valid and the size is not", async () => {
  loadReportPage.mockResolvedValue({
    status: 400,
    code: "INVALID_QUERY",
    detail: "side must be buy or sell.",
  });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: MINT }),
    searchParams: Promise.resolve({ size_usd: "250000", side: "nope" }),
  });
  render(ui);

  expect(screen.getByRole("alert").textContent).toBe(
    "side must be buy or sell.",
  );
  expect(
    (
      screen.getByRole("spinbutton", {
        name: "Size in USD",
      }) as HTMLInputElement
    ).value,
  ).toBe("250000");
  expect(screen.queryByText("Enter a valid Solana mint address.")).toBeNull();
});

test("uses a short rate-limit heading and a detail line", async () => {
  loadReportPage.mockResolvedValue({
    status: 429,
    code: "RATE_LIMITED",
    retryAfterSec: 12,
  });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: MINT }),
    searchParams: Promise.resolve({}),
  });
  render(ui);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Too many reports",
  );
  expect(screen.getByText("Try again in 12 seconds.")).toBeTruthy();
});

test("echoes the mint when no pool is usable", async () => {
  loadReportPage.mockResolvedValue({
    status: 422,
    code: "NO_LIQUIDITY",
    mint: MINT,
  });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: MINT }),
    searchParams: Promise.resolve({}),
  });
  render(ui);

  expect(screen.getByText(MINT)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "No usable pools" })).toBeTruthy();
});

test("uses a short heading when the report cannot be loaded", async () => {
  loadReportPage.mockResolvedValue({
    status: 503,
    code: "UPSTREAM_UNAVAILABLE",
    retryAfterSec: 30,
  });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: MINT }),
    searchParams: Promise.resolve({}),
  });
  render(ui);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Could not load this report",
  );
  expect(screen.getByText("Try again in a moment.")).toBeTruthy();
});

test("renders a report when the adapter succeeds", async () => {
  loadReportPage.mockResolvedValue({ status: 200, report: sampleReport() });
  const ui = await ReportPage({
    params: Promise.resolve({ mint: MINT }),
    searchParams: Promise.resolve({}),
  });
  render(ui);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("JUP");
  expect(screen.queryByText("Loading report")).toBeNull();
});
