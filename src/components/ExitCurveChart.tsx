/**
 * @file Plain SVG exit-cost curve. Log size on x, percent on y.
 * Axis labels are HTML so they stay 12px when the plot scales.
 * The plot uses the curve it is given. It does not add a size of its own.
 */

import { useId } from "react";

import { formatBpsAsPercent, formatUsdCompact } from "@/lib/format";

import type { ExitCurvePoint } from "@/lib/report/types";

const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 220;
const PAD = 12;

/**
 * Keeps the first cost for each size, then sorts by size.
 * A repeated size would draw two circles on the same x.
 *
 * @param curve The points from the report, in any order.
 * @returns One point per size, smallest first.
 */
function uniqueBySize(curve: readonly ExitCurvePoint[]): ExitCurvePoint[] {
  const bySize = new Map<number, ExitCurvePoint>();
  for (const point of curve) {
    if (!bySize.has(point.sizeUsd)) {
      bySize.set(point.sizeUsd, point);
    }
  }
  return [...bySize.values()].sort(
    (left, right) => left.sizeUsd - right.sizeUsd,
  );
}

/**
 * Builds the accessible summary of a curve.
 *
 * @param curve The plotted points, in size order.
 * @param selected The cost at the chosen size, when the page has one.
 * @returns One sentence a screen reader can use for the chart.
 */
function curveLabel(
  curve: readonly ExitCurvePoint[],
  selected: string | undefined,
): string {
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (first === undefined || last === undefined) {
    return "Exit cost curve with no points.";
  }
  const span = `Exit cost rises from ${formatBpsAsPercent(first.costBps)} at ${formatUsdCompact(first.sizeUsd)} to ${formatBpsAsPercent(last.costBps)} at ${formatUsdCompact(last.sizeUsd)}.`;
  if (selected === undefined) {
    return span;
  }
  return `${span} At the selected size it is ${selected}.`;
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
  const width = VIEW_WIDTH - PAD * 2;
  if (maxSize <= minSize) {
    return PAD + width / 2;
  }
  const span = Math.log(maxSize) - Math.log(minSize);
  const offset = Math.log(sizeUsd) - Math.log(minSize);
  return PAD + (offset / span) * width;
}

/**
 * Maps a basis-point cost onto the y axis. Zero is the baseline.
 *
 * @param costBps The point cost.
 * @param maxBps The highest cost on the curve.
 * @returns The y coordinate inside the view box.
 */
function yForCost(costBps: number, maxBps: number): number {
  const height = VIEW_HEIGHT - PAD * 2;
  const top = Math.max(maxBps, 1);
  return PAD + (1 - costBps / top) * height;
}

/**
 * Picks four sizes to print under the plot.
 *
 * @param curve The points, already sorted.
 * @returns At most four labels, including the ends.
 */
function axisLabels(curve: readonly ExitCurvePoint[]): ExitCurvePoint[] {
  if (curve.length <= 4) {
    return [...curve];
  }
  const last = curve.length - 1;
  const indexes = [0, Math.round(last / 3), Math.round((last * 2) / 3), last];
  const unique = [...new Set(indexes)];
  return unique
    .map((index) => curve[index])
    .filter((point) => point !== undefined);
}

/**
 * Draws the exit curve, the sounding line, and a hidden table of the points.
 * The sounding line sits on the curve point whose size matches the query.
 * A size the curve does not contain is not drawn and is not clamped to the edge.
 *
 * @param props.curve One point per trade size. Repeated sizes collapse.
 * @param props.sizeUsd The selected trade size. Draws the sounding line when that size is on the curve.
 * @param props.selectedCostBps The exit cost at that size, in basis points, for the visible label.
 * @returns The chart, or a sentence when the curve is empty.
 */
export function ExitCurveChart({
  curve,
  sizeUsd,
  selectedCostBps,
}: {
  curve: readonly ExitCurvePoint[];
  sizeUsd?: number;
  selectedCostBps?: number;
}) {
  const titleId = useId();
  if (curve.length === 0) {
    return (
      <section aria-labelledby="curve-heading">
        <h2 id="curve-heading" className="section-title">
          Exit cost by size
        </h2>
        <p className="mt-3 text-muted">No curve for this token.</p>
      </section>
    );
  }
  const ordered = uniqueBySize(curve);
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const maxBps = Math.max(...ordered.map((point) => point.costBps), 1);
  const selected = ordered.find((point) => point.sizeUsd === sizeUsd);
  const labelBps = selectedCostBps ?? selected?.costBps;
  const selectedText =
    labelBps === undefined ? undefined : formatBpsAsPercent(labelBps);
  const label = curveLabel(ordered, selectedText);
  const coordinates = ordered.map((point) => ({
    point,
    x: xForSize(point.sizeUsd, first.sizeUsd, last.sizeUsd),
    y: yForCost(point.costBps, maxBps),
  }));
  const line = coordinates.map((entry) => `${entry.x},${entry.y}`).join(" ");
  const baseline = VIEW_HEIGHT - PAD;
  const soundX =
    selected === undefined
      ? undefined
      : xForSize(selected.sizeUsd, first.sizeUsd, last.sizeUsd);
  const selectedLine =
    sizeUsd === undefined || selectedText === undefined
      ? undefined
      : `Selected ${formatUsdCompact(sizeUsd)} · ${selectedText}`;

  return (
    <section aria-labelledby="curve-heading" className="stack">
      <h2 id="curve-heading" className="section-title">
        Exit cost by size
      </h2>
      {selectedLine === undefined ? null : (
        <p className="chart-selected">{selectedLine}</p>
      )}
      <div className="chart-frame">
        <div className="chart-y" aria-hidden="true">
          <span>{formatBpsAsPercent(maxBps)}</span>
          <span>{formatBpsAsPercent(0)}</span>
        </div>
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          className="chart-plot"
          preserveAspectRatio="none"
        >
          <title id={titleId}>{label}</title>
          {[0, 1, 2, 3].map((step) => {
            const y = PAD + ((VIEW_HEIGHT - PAD * 2) * step) / 3;
            return (
              <line
                key={step}
                x1={PAD}
                y1={y}
                x2={VIEW_WIDTH - PAD}
                y2={y}
                stroke="#2b2b2b"
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#7ad4e8"
            strokeWidth="2"
            points={line}
          />
          {soundX === undefined ? null : (
            <line
              data-sounding="selected"
              x1={soundX}
              y1={PAD}
              x2={soundX}
              y2={baseline}
              stroke="#7ad4e8"
              strokeWidth="1"
            />
          )}
          {coordinates.map((entry) => (
            <circle
              key={entry.point.sizeUsd}
              data-size={entry.point.sizeUsd}
              cx={entry.x}
              cy={entry.y}
              r={entry.point.sizeUsd === sizeUsd ? 6 : 3}
              fill="#7ad4e8"
            />
          ))}
        </svg>
      </div>
      <div className="chart-x" aria-hidden="true">
        {axisLabels(ordered).map((point) => (
          <span key={point.sizeUsd}>{formatUsdCompact(point.sizeUsd)}</span>
        ))}
      </div>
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
