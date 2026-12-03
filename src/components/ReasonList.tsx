/**
 * @file Reason list. An empty list says so, instead of rendering nothing.
 */

import type { ReportReason } from "@/lib/report/types";

const SEVERITY_LABEL: Record<ReportReason["severity"], string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

/**
 * Lists the report reasons as plain text.
 *
 * @param props.reasons The reasons from the report. Token text is untrusted.
 * @returns The list, or the empty state.
 */
export function ReasonList({ reasons }: { reasons: readonly ReportReason[] }) {
  return (
    <section aria-labelledby="reasons-heading" className="flex flex-col gap-3">
      <h2 id="reasons-heading" className="text-lg font-medium">
        Reasons
      </h2>
      {reasons.length === 0 ? (
        <p>No risks found</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reasons.map((reason) => (
            <li
              key={reason.code}
              className="rounded-card border border-border bg-raised p-4"
            >
              <p className="text-sm text-muted">
                {SEVERITY_LABEL[reason.severity]} · {reason.code}
              </p>
              <p className="mt-1 break-words">{reason.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
