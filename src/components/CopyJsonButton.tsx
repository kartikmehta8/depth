/**
 * @file Copies text to the clipboard. Client-only because the clipboard is.
 */

"use client";

import { useEffect, useState } from "react";

/**
 * Copies a string and reports success or failure.
 *
 * @param props.json The text to copy. For the report, this is the JSON.
 * @param props.label The idle accessible name.
 * @param props.tone Filled pill, or quiet text for a second copy control.
 * @returns The copy button and its result.
 */
export function CopyJsonButton({
  json,
  label = "Copy report JSON",
  tone = "quiet",
}: {
  json: string;
  label?: string;
  tone?: "primary" | "quiet";
}) {
  const [message, setMessage] = useState<string | null>(null);

  /**
   * Returns the button to its idle label after a successful copy.
   */
  useEffect(() => {
    if (message !== "Copied") {
      return;
    }
    const timer = setTimeout(() => {
      setMessage(null);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [message]);

  /**
   * Writes the text and reports success or failure in a live region.
   */
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(json);
      setMessage("Copied");
    } catch {
      setMessage("Copy failed");
    }
  }

  /**
   * Starts the copy. onCopy handles its own failure.
   */
  function onClick() {
    void onCopy();
  }

  const idle =
    message === "Copied" || message === "Copy failed" ? message : label;

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={tone === "quiet" ? "btn-quiet" : "btn-primary"}
      >
        <CopyIcon />
        {idle}
      </button>
      <p role="status" className="sr-only">
        {message ?? ""}
      </p>
    </>
  );
}

/**
 * Draws a two-sheet copy mark. It is hidden from the accessible name.
 *
 * @returns The icon.
 */
function CopyIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="5.5"
        y="5.5"
        width="8"
        height="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M3 10.5V2.5h8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
