// @vitest-environment jsdom

/**
 * @file Tests that /docs lists the error rows and the price sentence.
 */

import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import DocsPage from "@/app/docs/page";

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

test("lists 429 and both 503 codes and states the price once per sentence", () => {
  render(<DocsPage />);

  expect(screen.getByText("429: RATE_LIMITED")).toBeTruthy();
  expect(screen.getByText("503: UPSTREAM_UNAVAILABLE")).toBeTruthy();
  expect(screen.getByText("503: PAYMENTS_NOT_CONFIGURED")).toBeTruthy();
  expect(
    screen.getAllByText("Each paid call costs $0.01.").length,
  ).toBeGreaterThan(0);
  expect(document.body.textContent).not.toContain("$0.01 per call");
});
