// @vitest-environment jsdom

/**
 * @file Tests for the phone menu name and Escape.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { NavMenu } from "@/components/NavMenu";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

test("names the menu Close while it is open and Escape returns focus", () => {
  render(
    <NavMenu>
      <span>Home</span>
    </NavMenu>,
  );
  const summary = screen.getByText("Menu").closest("summary");
  const menu = summary?.parentElement;
  if (!(menu instanceof HTMLDetailsElement) || summary === null) {
    throw new Error("menu did not render");
  }

  expect(summary.getAttribute("aria-label")).toBe("Open menu");
  menu.open = true;
  fireEvent(menu, new Event("toggle"));
  expect(summary.getAttribute("aria-label")).toBe("Close menu");

  summary.focus();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(menu.open).toBe(false);
  expect(summary.getAttribute("aria-label")).toBe("Open menu");
  expect(document.activeElement).toBe(summary);
});
