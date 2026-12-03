/**
 * @file Shared copy for a report that could not be loaded.
 * The report page and error.tsx both use it so the words stay the same.
 */

import type { ReactNode } from "react";

/**
 * Explains that the report failed, without naming the upstream service.
 *
 * @param props.action The retry control. A link on the server page, a button in error.tsx.
 * @returns The unavailable panel.
 */
export function UnavailablePanel({ action }: { action: ReactNode }) {
  return (
    <section className="flex max-w-xl flex-col gap-4 rounded-card border border-border bg-raised p-5">
      <h1 className="text-2xl font-semibold tracking-tight">
        Report unavailable
      </h1>
      <p>
        Depth could not load this report. Nothing else is wrong with the page.
      </p>
      {action}
    </section>
  );
}
