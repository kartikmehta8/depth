// @vitest-environment jsdom

/**
 * @file Tests that an unknown mint is echoed on the not-found page.
 */

import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import ReportNotFound from "@/app/t/[mint]/not-found";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const headerStore = new Headers();

vi.mock("next/headers", () => ({
  headers: async () => headerStore,
}));

vi.mock("next/navigation", () => ({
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

test("echoes the mint the proxy forwarded", async () => {
  headerStore.set("x-depth-mint", MINT);
  render(await ReportNotFound());

  expect(screen.getByText(MINT)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Mint not found" })).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Search another mint" }),
  ).toBeTruthy();
});
