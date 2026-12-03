/**
 * @file Copies the report JSON. Client-only because the clipboard is.
 */

"use client";

import { useState } from "react";

/**
 * Copies the report document to the clipboard.
 *
 * @param props.json The report serialized on the server.
 * @returns The copy button and its result.
 */
export function CopyJsonButton({ json }: { json: string }) {
  const [message, setMessage] = useState<string | null>(null);

  /**
   * Writes the JSON and reports success or failure in the button's status.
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

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex min-h-11 items-center justify-center rounded-control border border-border px-4 font-medium"
      >
        Copy JSON
      </button>
      {message === null ? null : (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
    </div>
  );
}
