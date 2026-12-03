/**
 * @file Plain SVG exit-cost curve. Log size on x, percent on y.
 */

import { useId } from "react";

import { formatBpsAsPercent, formatUsdCompact } from "@/lib/format";

import type { ExitCurvePoint } from "@/lib/report/types";

const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 280;
const PAD_LEFT = 56;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

/**
 * Builds the accessible summary of a curve.
 *
 * @param curve The plotted points, in size order.
 * @returns One sentence a screen reader can use for the chart.
 */
function curveLabel(curve: readonly ExitCurvePoint[]): string {
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (first === undefined || last === undefined) {
    return "Exit cost curve with no points.";
  }
  return `Exit cost curve from ${formatUsdCompact(first.sizeUsd)} at ${formatBpsAsPercent(first.costBps)} to ${formatUsdCompact(last.sizeUsd)} at ${formatBpsAsPercent(last.costBps)}.`;
}

/**
 * Maps a trade size onto the log x axis.
 *
 * @param sizeUsd The point size.
 * @param minSize The smallest size on the curve.
 * @param maxSize The largest size on the curve.
 * @returns The x coordinate inside the view box.
 */
function xForSize(sizeUsd: number, minSize: number, maxSize: number): number {
  const width = VIEW_WIDTH - PAD_LEFT - PAD_RIGHT;
  if (maxSize <= minSize) {
    return PAD_LEFT + width / 2;
  }
  const span = Math.log(maxSize) - Math.log(minSize);
  const offset = Math.log(sizeUsd) - Math.log(minSize);
  return PAD_LEFT + (offset / span) * width;
}

/**
 * Maps a basis-point cost onto the y axis. Zero is the baseline.
 *
 * @param costBps The point cost.
 * @param maxBps The highest cost on the curve.
 * @returns The y coordinate inside the view box.
 */
function yForCost(costBps: number, maxBps: number): number {
  const height = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const top = Math.max(maxBps, 1);
  return PAD_TOP + (1 - costBps / top) * height;
}

/**
 * Draws the exit curve and a hidden table of the same points.
 *
 * @param props.curve One point per trade size.
 * @returns The chart, or a sentence when the curve is empty.
 */
export function ExitCurveChart({
  curve,
}: {
  curve: readonly ExitCurvePoint[];
}) {
  const titleId = useId();
  if (curve.length === 0) {
    return (
      <section aria-labelledby="curve-heading">
        <h2 id="curve-heading" className="text-lg font-medium">
          Exit cost curve
        </h2>
        <p className="mt-3 text-muted">No curve for this token.</p>
      </section>
    );
  }
  const ordered = [...curve].sort(
    (left, right) => left.sizeUsd - right.sizeUsd,
  );
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const maxBps = Math.max(...ordered.map((point) => point.costBps), 1);
  const label = curveLabel(ordered);
  const coordinates = ordered.map((point) => ({
    point,
    x: xForSize(point.sizeUsd, first.sizeUsd, last.sizeUsd),
    y: yForCost(point.costBps, maxBps),
  }));
  const line = coordinates.map((entry) => `${entry.x},${entry.y}`).join(" ");
  const baseline = VIEW_HEIGHT - PAD_BOTTOM;

  return (
    <section aria-labelledby="curve-heading" className="flex flex-col gap-3">
      <h2 id="curve-heading" className="text-lg font-medium">
        Exit cost curve
      </h2>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="h-auto w-full"
      >
        <title id={titleId}>{label}</title>
        <line
          x1={PAD_LEFT}
          y1={baseline}
          x2={VIEW_WIDTH - PAD_RIGHT}
          y2={baseline}
          stroke="var(--color-border)"
        />
        <polyline
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          points={line}
        />
        {coordinates.map((entry) => (
          <circle
            key={entry.point.sizeUsd}
            data-size={entry.point.sizeUsd}
            cx={entry.x}
            cy={entry.y}
            r="4"
            fill="var(--color-accent)"
          />
        ))}
        <text
          x={PAD_LEFT}
          y={VIEW_HEIGHT - 12}
          fill="currentColor"
          fontSize="12"
        >
          {formatUsdCompact(first.sizeUsd)}
        </text>
        <text
          x={VIEW_WIDTH - PAD_RIGHT}
          y={VIEW_HEIGHT - 12}
          fill="currentColor"
          fontSize="12"
          textAnchor="end"
        >
          {formatUsdCompact(last.sizeUsd)}
        </text>
        <text x="8" y={PAD_TOP + 12} fill="currentColor" fontSize="12">
          {formatBpsAsPercent(maxBps)}
        </text>
        <text x="8" y={baseline} fill="currentColor" fontSize="12">
          0%
        </text>
      </svg>
      <table className="sr-only">
        <caption>Exit cost by size</caption>
        <thead>
          <tr>
            <th scope="col">Size</th>
            <th scope="col">Exit cost</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((point) => (
            <tr key={point.sizeUsd}>
              <td>{formatUsdCompact(point.sizeUsd)}</td>
              <td>{formatBpsAsPercent(point.costBps)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
