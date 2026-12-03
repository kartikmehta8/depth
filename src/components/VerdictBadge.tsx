/**
 * @file Verdict badge. The word and the icon carry the meaning, not the color.
 */

import type { Verdict } from "@/lib/report/types";

const VERDICT_WORD: Record<Verdict, string> = {
  ok: "Ok",
  caution: "Caution",
  avoid: "Avoid",
};

/**
 * Draws the outline icon beside the verdict word.
 *
 * @param props.verdict The verdict the icon matches.
 * @returns A decorative icon. The word is the accessible name.
 */
function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict === "ok") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          d="m5 12 4 4 10-10"
        />
      </svg>
    );
  }
  if (verdict === "caution") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          d="M12 4 3 20h18L12 4Zm0 6v5m0 2v1"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <circle
        cx="12"
        cy="12"
        r="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path stroke="currentColor" strokeWidth="2" d="M8 12h8" />
    </svg>
  );
}

/**
 * Shows the report verdict as a word, an icon, and the pill pair.
 *
 * @param props.verdict The report verdict.
 * @returns The badge.
 */
export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return (
    <p
      className={`verdict verdict-${verdict}`}
      aria-label={`Verdict: ${verdict}`}
    >
      <VerdictIcon verdict={verdict} />
      <span>{VERDICT_WORD[verdict]}</span>
    </p>
  );
}
