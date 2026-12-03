/**
 * @file Reason list. An empty list says so, instead of rendering nothing.
 * Severity is a word and an icon. Internal codes stay off the page.
 */

import type { ReportReason } from "@/lib/report/types";

const SEVERITY_LABEL: Record<ReportReason["severity"], string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

const SEVERITY_ORDER: Record<ReportReason["severity"], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

/**
 * Lists the report reasons as plain text, critical first.
 *
 * @param props.reasons The reasons from the report. Token text is untrusted.
 * @returns The list, or the empty state.
 */
export function ReasonList({ reasons }: { reasons: readonly ReportReason[] }) {
  const ordered = [...reasons].sort(
    (left, right) =>
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity],
  );

  return (
    <section
      id="reasons"
      aria-labelledby="reasons-heading"
      className="surface stack"
    >
      <h2 id="reasons-heading" className="section-title">
        Reasons
      </h2>
      {ordered.length === 0 ? (
        <p>No risks found</p>
      ) : (
        <ul className="stack">
          {ordered.map((reason) => (
            <li key={reason.code} className="stack">
              <p className="flex items-center gap-2 text-sm font-medium">
                <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3">
                  <circle cx="6" cy="6" r="4" fill="currentColor" />
                </svg>
                {SEVERITY_LABEL[reason.severity]}
              </p>
              <p className="break-words">{reason.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
