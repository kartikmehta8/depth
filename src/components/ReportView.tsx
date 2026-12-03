/**
 * @file The full report. Server-rendered from a DepthReport.
 */

import { AttestationDetails } from "@/components/AttestationDetails";
import { CopyJsonButton } from "@/components/CopyJsonButton";
import { ExitCurveChart } from "@/components/ExitCurveChart";
import { PoolList } from "@/components/PoolList";
import { ReasonList } from "@/components/ReasonList";
import { SizeSideForm } from "@/components/SizeSideForm";
import { StatTile } from "@/components/StatTile";
import { VerdictBadge } from "@/components/VerdictBadge";
import {
  formatBpsAsPercent,
  formatConfidence,
  formatOptionalPercent,
  formatPriceUsd,
  formatRatio,
  formatTimestamp,
  formatUsdCompact,
} from "@/lib/format";

import type { DepthReport } from "@/lib/report/types";

/**
 * Splits a trailing percent so the unit can sit in the small suffix.
 *
 * @param formatted A figure that may end in %.
 * @returns The number and the optional unit.
 */
function splitPercent(formatted: string): { figure: string; unit?: string } {
  if (formatted.endsWith("%")) {
    return { figure: formatted.slice(0, -1), unit: "%" };
  }
  return { figure: formatted };
}

/**
 * Shortens a mint in the middle. The title attribute keeps the full value.
 *
 * @param value The full mint.
 * @returns A shortened label.
 */
function midTruncate(value: string): string {
  if (value.length <= 18) {
    return value;
  }
  return `${value.slice(0, 8)}...${value.slice(-8)}`;
}

/**
 * Renders one report: verdict, costs, curve, reasons, pools, and attestation.
 * Symbol, venue, and reason text are printed as text.
 *
 * @param props.report The report to show.
 * @param props.locale The viewer's language tag for the generated time.
 * @returns The report sections.
 */
export function ReportView({
  report,
  locale = "en-US",
}: {
  report: DepthReport;
  locale?: string;
}) {
  const sideLabel = report.query.side === "buy" ? "Buy" : "Sell";
  const exit = splitPercent(formatBpsAsPercent(report.exitCostBps));
  const confidence = splitPercent(formatConfidence(report.confidence));
  const json = JSON.stringify(report, null, 2);
  const announcement = `Report ready. Verdict ${report.verdict}. Exit cost ${formatBpsAsPercent(report.exitCostBps)} for ${formatUsdCompact(report.query.sizeUsd)} ${report.query.side}.`;

  return (
    <article className="stack">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <header className="stack">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="stack">
            <div className="flex flex-wrap items-center gap-3">
              <h1 tabIndex={-1} className="report-title break-words">
                {report.token.symbol}
              </h1>
              <VerdictBadge verdict={report.verdict} />
            </div>
            <p className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm" title={report.token.mint}>
                {midTruncate(report.token.mint)}
              </span>
              <CopyJsonButton
                json={report.token.mint}
                label="Copy mint"
                tone="quiet"
              />
            </p>
          </div>
          <div className="stack items-start">
            <p className="meta">
              Generated {formatTimestamp(report.generatedAt, locale)}
            </p>
            <CopyJsonButton json={json} />
            <p className="faint">Pool and price data from CoinGecko.</p>
          </div>
        </div>
        <p className="meta">
          {sideLabel} {formatUsdCompact(report.query.sizeUsd)}
          {report.isApproximate ? ". Approximate pool model" : ""}
        </p>
        <p className="faint">
          Price {formatPriceUsd(report.priceUsd)}
          {" · "}
          Liquidity {formatUsdCompact(report.totalLiquidityUsd)}
          {" · "}
          Dispersion {formatOptionalPercent(report.priceDispersionPct)}
          {" · "}
          Organic volume{" "}
          {report.organicVolumeRatio === null
            ? "-"
            : formatRatio(report.organicVolumeRatio)}
          {" · "}
          Top 10 holders{" "}
          {report.top10HolderPct === null
            ? "-"
            : formatOptionalPercent(report.top10HolderPct)}
        </p>
      </header>
      <nav className="jumps" aria-label="On this page">
        <a href="#costs">Costs</a>
        <a href="#reasons">Reasons</a>
        <a href="#pools">Pools</a>
        <a href="#attestation">Attestation</a>
      </nav>
      <SizeSideForm sizeUsd={report.query.sizeUsd} side={report.query.side} />
      <section id="costs" aria-labelledby="costs-heading" className="stack">
        <h2 id="costs-heading" className="sr-only">
          Costs
        </h2>
        <dl className="kpi-strip">
          <StatTile label="Exit cost" value={exit.figure} unit={exit.unit} />
          <StatTile
            label="Manipulation cost"
            value={formatUsdCompact(report.manipulationCostUsd)}
            unit="USD"
          />
          <StatTile
            label="Confidence"
            value={confidence.figure}
            unit={confidence.unit}
          />
        </dl>
      </section>
      <div className="split">
        <ExitCurveChart
          curve={report.exitCurve}
          sizeUsd={report.query.sizeUsd}
          selectedCost={formatBpsAsPercent(report.exitCostBps)}
        />
        <ReasonList reasons={report.reasons} />
      </div>
      <PoolList pools={report.pools} />
      <AttestationDetails attestation={report.attestation} />
    </article>
  );
}
