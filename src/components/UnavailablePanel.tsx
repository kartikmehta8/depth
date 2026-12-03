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
    <section className="surface stack" role="alert">
      <h1 className="page-title">Could not load this report</h1>
      <p>Try again in a moment.</p>
      {action}
    </section>
  );
}
