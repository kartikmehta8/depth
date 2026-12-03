/**
 * @file Verdict badge. The word and the icon carry the meaning, not the color.
 */

import type { Verdict } from "@/lib/report/types";

const VERDICT_LABEL: Record<Verdict, string> = {
  ok: "OK",
  caution: "Caution",
  avoid: "Avoid",
};

const VERDICT_CLASS: Record<Verdict, string> = {
  ok: "text-ok",
  caution: "text-caution",
  avoid: "text-avoid",
};

/**
 * Draws the small status icon beside the verdict word.
 *
 * @param props.verdict The verdict the icon matches.
 * @returns A decorative icon. The adjacent word is the accessible name.
 */
function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict === "ok") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
        <path
          fill="currentColor"
          d="M9.2 16.6 4.8 12.2l1.4-1.4 3 3 8-8 1.4 1.4-9.4 9.4Z"
        />
      </svg>
    );
  }
  if (verdict === "caution") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
        <path fill="currentColor" d="M11 4h2v10h-2V4Zm0 12h2v2h-2v-2Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="currentColor"
        d="m12 4 8 14H4L12 4Zm-1 5v5h2V9h-2Zm0 6v2h2v-2h-2Z"
      />
    </svg>
  );
}

/**
 * Shows the report verdict as text plus an icon.
 *
 * @param props.verdict The report verdict.
 * @returns The badge.
 */
export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return (
    <p
      className={`inline-flex min-h-11 items-center gap-2 font-medium ${VERDICT_CLASS[verdict]}`}
    >
      <VerdictIcon verdict={verdict} />
      <span>{VERDICT_LABEL[verdict]}</span>
    </p>
  );
}
