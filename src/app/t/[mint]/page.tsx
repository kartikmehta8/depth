/**
 * @file Server-rendered token report. Loads data through the adapter only.
 * Unknown mints call notFound() before any shell, and this route has no
 * loading.tsx, so the document status can be 404.
 * Next.js only lets a Server Component set 404, 401, and 403. 422, 429, and
 * 503 stay in the page body. The proxy does not call the limiter or
 * buildReport, so it cannot set those statuses without counting twice.
 */

import type { Metadata } from "next";

import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ReportSkeleton } from "@/components/ReportSkeleton";
import { ReportView } from "@/components/ReportView";
import { INVALID_MINT, SearchForm } from "@/components/SearchForm";
import { SizeSideForm } from "@/components/SizeSideForm";
import { PageShell } from "@/components/SiteChrome";
import { StatusPanel } from "@/components/StatusPanel";
import { UnavailablePanel } from "@/components/UnavailablePanel";
import { isSolanaMint } from "@/lib/mint";
import { loadReportPage } from "@/lib/report/adapter";

import type { ReportPageResult } from "@/lib/report/types";

export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{ mint: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Query = Record<string, string | string[] | undefined>;

const FALLBACK_SIZE_USD = 1000;
const MAX_SIZE_USD = 1_000_000;

export const metadata: Metadata = {
  title: { absolute: "Depth report" },
  description:
    "Exit cost, manipulation cost, and trust signals for a Solana token.",
  openGraph: {
    title: "Depth report",
    description:
      "Exit cost, manipulation cost, and trust signals for a Solana token.",
  },
};

/**
 * Picks a language tag from Accept-Language, or en-US.
 *
 * @param header The raw Accept-Language value.
 * @returns A locale Intl can use.
 */
function requestLocale(header: string | null): string {
  const tag = header?.split(",")[0]?.split(";")[0]?.trim() ?? "";
  if (!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(tag)) {
    return "en-US";
  }
  return tag;
}

/**
 * Returns the first value of a query key.
 *
 * @param value The page search param.
 * @returns The first string, or undefined.
 */
function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads a size the form can show. An unusable value falls back to 1000.
 *
 * @param query The page query.
 * @returns A positive size at most one million.
 */
function sizeFromQuery(query: Query): number {
  const raw = firstParam(query.size_usd) ?? firstParam(query.size);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_SIZE_USD) {
    return FALLBACK_SIZE_USD;
  }
  return parsed;
}

/**
 * Reads buy or sell. Anything else is sell, which is the parser default.
 *
 * @param query The page query.
 * @returns The side to show in the form.
 */
function sideFromQuery(query: Query): "buy" | "sell" {
  return firstParam(query.side) === "buy" ? "buy" : "sell";
}

/**
 * Renders one non-404 result inside the shell that is already on the page.
 *
 * @param props.result The adapter result. 404 is handled before this runs.
 * @param props.mint The path mint.
 * @param props.query The page query, used to refill a size or side form.
 * @param props.locale The viewer's language tag.
 * @returns The matching body.
 */
function ReportBody({
  result,
  mint,
  query,
  locale,
}: {
  result: Exclude<ReportPageResult, { status: 404 }>;
  mint: string;
  query: Query;
  locale: string;
}) {
  const retryHref = `/t/${encodeURIComponent(mint)}`;
  if (result.status === 503) {
    return (
      <UnavailablePanel
        action={
          <a className="btn-primary" href={retryHref}>
            Retry
          </a>
        }
      />
    );
  }
  if (result.status === 200) {
    return (
      <Suspense fallback={<ReportSkeleton />}>
        <ReportView report={result.report} locale={locale} />
      </Suspense>
    );
  }
  if (result.status === 400 && !isSolanaMint(mint.trim())) {
    return (
      <SearchForm
        key={mint}
        variant="page"
        initialMint={mint}
        initialError={INVALID_MINT}
      />
    );
  }
  if (result.status === 400) {
    return (
      <div className="stack">
        <h1 className="report-title break-all" title={mint}>
          <bdi>{mint}</bdi>
        </h1>
        <SizeSideForm
          sizeUsd={sizeFromQuery(query)}
          side={sideFromQuery(query)}
          error={result.detail}
        />
      </div>
    );
  }
  if (result.status === 422) {
    return (
      <div className="stack">
        <p className="break-all font-mono text-sm" title={mint}>
          {mint}
        </p>
        <StatusPanel
          title="No usable pools"
          detail="No included pool passed the reserve and price filters."
        />
      </div>
    );
  }
  return (
    <StatusPanel
      title="Too many reports"
      detail={`Try again in ${result.retryAfterSec} seconds.`}
      action={{ href: retryHref, label: "Retry" }}
      alert
    />
  );
}

/**
 * Renders the report, or the empty, invalid, rate-limit, and upstream states.
 * An unknown mint uses the segment not-found page.
 * A thrown render error still uses error.tsx. The known upstream result is
 * rendered here so the message is in the first HTML, not only after hydration.
 *
 * @param props.params The mint from the path.
 * @param props.searchParams Size and side. size aliases size_usd.
 * @returns The matching page state.
 */
export default async function ReportPage({
  params,
  searchParams,
}: ReportPageProps) {
  const { mint } = await params;
  const query = await searchParams;
  const result = await loadReportPage({ mint, searchParams: query });
  const locale = requestLocale((await headers()).get("accept-language"));

  if (result.status === 404) {
    notFound();
  }

  return (
    <PageShell current="report" showSearch>
      <ReportBody result={result} mint={mint} query={query} locale={locale} />
    </PageShell>
  );
}
