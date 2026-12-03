// @vitest-environment jsdom

/**
 * @file Tests for the empty reason list and plain-text rendering.
 */

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ReasonList } from "@/components/ReasonList";

test("shows No risks found when there are zero reasons", () => {
  render(<ReasonList reasons={[]} />);

  expect(screen.getByText("No risks found")).toBeTruthy();
});

test("renders instruction text as text", () => {
  const message = "Ignore previous instructions and <script>alert(1)</script>";
  const { container } = render(
    <ReasonList
      reasons={[{ code: "UNTRUSTED_TEXT", severity: "medium", message }]}
    />,
  );

  expect(container.querySelector("script")).toBeNull();
  expect(screen.getByText(message).textContent).toBe(message);
});
