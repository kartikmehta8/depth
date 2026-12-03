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
  formatOptionalPercent,
  formatPriceUsd,
  formatRatio,
  formatTimestamp,
  formatUsd,
  formatUsdCompact,
  formatConfidence,
} from "@/lib/format";

import type { DepthReport } from "@/lib/report/types";

/**
 * Renders one report: verdict, costs, curve, reasons, pools, and attestation.
 * Symbol, venue, and reason text are printed as text.
 *
 * @param props.report The report to show.
 * @returns The report sections.
 */
export function ReportView({ report }: { report: DepthReport }) {
  const sideLabel = report.query.side === "buy" ? "Buy" : "Sell";
  const json = JSON.stringify(report, null, 2);

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          {sideLabel} {formatUsd(report.query.sizeUsd)} ·{" "}
          {formatTimestamp(report.generatedAt)}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">
            {report.token.symbol}
          </h1>
          <VerdictBadge verdict={report.verdict} />
        </div>
        <p className="break-all font-mono text-sm text-muted">
          {report.token.mint}
        </p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted">Price</dt>
            <dd className="font-mono">{formatPriceUsd(report.priceUsd)}</dd>
          </div>
          <div>
            <dt className="text-muted">Liquidity</dt>
            <dd className="font-mono">
              {formatUsdCompact(report.totalLiquidityUsd)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Price dispersion</dt>
            <dd className="font-mono">
              {formatOptionalPercent(report.priceDispersionPct)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Organic volume</dt>
            <dd className="font-mono">
              {formatRatio(report.organicVolumeRatio)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Top 10 holders</dt>
            <dd className="font-mono">
              {formatOptionalPercent(report.top10HolderPct)}
            </dd>
          </div>
        </dl>
        {report.isApproximate ? (
          <p className="text-sm text-muted">
            Some pools were approximated or excluded.
          </p>
        ) : null}
      </header>
      <SizeSideForm sizeUsd={report.query.sizeUsd} side={report.query.side} />
      <div className="grid gap-3 md:grid-cols-3">
        <StatTile
          label={`Exit cost at ${formatUsd(report.query.sizeUsd)}`}
          value={formatBpsAsPercent(report.exitCostBps)}
          detail={`${sideLabel} side`}
        />
        <StatTile
          label="Manipulation cost"
          value={formatUsdCompact(report.manipulationCostUsd)}
          detail="USD to move the price"
        />
        <StatTile
          label="Confidence"
          value={formatConfidence(report.confidence)}
        />
      </div>
      <ExitCurveChart curve={report.exitCurve} />
      <ReasonList reasons={report.reasons} />
      <PoolList pools={report.pools} />
      <AttestationDetails attestation={report.attestation} />
      <CopyJsonButton json={json} />
    </article>
  );
}
