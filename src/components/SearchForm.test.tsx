// @vitest-environment jsdom

/**
 * @file Tests for mint search validation and trimming.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { SearchForm } from "@/components/SearchForm";
import { EXAMPLE_MINTS } from "@/lib/example-mints";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

beforeEach(() => {
  push.mockReset();
});

test("shows an inline error and does not navigate for an invalid mint", () => {
  render(<SearchForm examples={EXAMPLE_MINTS} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Mint address" }), {
    target: { value: "not a mint" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));

  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a valid Solana mint address.",
  );
  expect(push).not.toHaveBeenCalled();
});

test("trims spaces and a trailing newline before opening the report", () => {
  const mint = EXAMPLE_MINTS[0]?.mint ?? "";
  render(<SearchForm examples={EXAMPLE_MINTS} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Mint address" }), {
    target: { value: `  ${mint}\n` },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));

  expect(push).toHaveBeenCalledWith(`/t/${mint}`);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("shows a prefilled mint and its error before submit", () => {
  render(
    <SearchForm
      initialMint="not-a-mint"
      initialError="Enter a valid Solana mint address."
    />,
  );

  expect(
    (screen.getByRole("textbox", { name: "Mint address" }) as HTMLInputElement)
      .value,
  ).toBe("not-a-mint");
  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a valid Solana mint address.",
  );
  expect(push).not.toHaveBeenCalled();
});

test("asks for a mint when the field is blank", () => {
  render(<SearchForm examples={EXAMPLE_MINTS} />);

  fireEvent.click(screen.getByRole("button", { name: "Search" }));

  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a valid Solana mint address.",
  );
});
