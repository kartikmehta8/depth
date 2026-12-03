/**
 * @file Loading state for a token report.
 * Labels stay visible. Values are flat bars. No shimmer.
 */

import { PageShell } from "@/components/SiteChrome";

/**
 * Shows the report frame while the report renders.
 *
 * @returns The loading state.
 */
export default function ReportLoading() {
  return (
    <PageShell current="report" showSearch>
      <p role="status">Loading report</p>
      <div className="kpi-strip" aria-hidden="true">
        <div className="kpi-cell">
          <p className="faint">Exit cost</p>
          <div className="h-6 w-24 rounded-full bg-raised" />
        </div>
        <div className="kpi-cell">
          <p className="faint">Manipulation cost</p>
          <div className="h-6 w-24 rounded-full bg-raised" />
        </div>
        <div className="kpi-cell">
          <p className="faint">Confidence</p>
          <div className="h-6 w-24 rounded-full bg-raised" />
        </div>
      </div>
      <div className="h-48 rounded-card bg-raised" aria-hidden="true" />
    </PageShell>
  );
}
