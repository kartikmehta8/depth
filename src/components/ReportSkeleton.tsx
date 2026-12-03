/**
 * @file Report frame shown only while a successful report suspends.
 * It does not wrap the page, so a not-found or error status is already set.
 */

/**
 * Shows the report labels while values are still rendering.
 *
 * @returns Flat bars in the cost strip. No shimmer.
 */
export function ReportSkeleton() {
  return (
    <div className="stack">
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
    </div>
  );
}
