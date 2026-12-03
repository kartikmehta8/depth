/**
 * @file Error state for a token report. Next.js requires this file to be a client component.
 * The message stays generic so an upstream failure cannot leak internals.
 */

"use client";

import { PageShell } from "@/components/SiteChrome";
import { UnavailablePanel } from "@/components/UnavailablePanel";

/**
 * Shows a retry when the report cannot be loaded.
 * The error argument is ignored on purpose: its message can contain upstream text.
 *
 * @param props.reset Renders the segment again.
 * @returns The error state.
 */
export default function ReportError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  /**
   * Asks Next to render the segment again.
   */
  function onRetry() {
    reset();
  }

  return (
    <PageShell>
      <UnavailablePanel
        action={
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent px-4 font-medium text-ink sm:w-fit"
          >
            Try again
          </button>
        }
      />
    </PageShell>
  );
}
