/**
 * @file Loading state for a token report.
 */

import { PageShell } from "@/components/SiteChrome";

/**
 * Shows a quiet placeholder while the report renders.
 *
 * @returns The loading state.
 */
export default function ReportLoading() {
  return (
    <PageShell>
      <p role="status">Loading report</p>
      <div className="grid gap-3 md:grid-cols-3" aria-hidden="true">
        <div className="h-24 rounded-card border border-border bg-raised" />
        <div className="h-24 rounded-card border border-border bg-raised" />
        <div className="h-24 rounded-card border border-border bg-raised" />
      </div>
      <div
        className="h-48 rounded-card border border-border bg-raised"
        aria-hidden="true"
      />
    </PageShell>
  );
}
