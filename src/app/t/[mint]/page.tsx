/**
 * @file Server-rendered token report. Loads data through the adapter only.
 */

import type { Metadata } from "next";

import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { PageShell } from "@/components/SiteChrome";
import { ReportView } from "@/components/ReportView";
import { SizeSideForm } from "@/components/SizeSideForm";
import { StatusPanel } from "@/components/StatusPanel";
import { UnavailablePanel } from "@/components/UnavailablePanel";
import { loadReportPage } from "@/lib/report/adapter";

export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{ mint: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
  const retryHref = `/t/${encodeURIComponent(mint)}`;

  if (result.status === 404) {
    notFound();
  }
  if (result.status === 503) {
    return (
      <PageShell current="report" showSearch>
        <UnavailablePanel
          action={
            <a className="btn-primary" href={retryHref}>
              Retry
            </a>
          }
        />
      </PageShell>
    );
  }

  return (
    <PageShell current="report" showSearch>
      {result.status === 200 ? (
        <ReportView report={result.report} locale={locale} />
      ) : null}
      {result.status === 400 ? (
        <div className="stack">
          <h1 className="report-title break-all" title={mint}>
            {mint}
          </h1>
          <SizeSideForm sizeUsd={1000} side="sell" error={result.detail} />
        </div>
      ) : null}
      {result.status === 422 ? (
        <div className="stack">
          <p className="break-all font-mono text-sm" title={mint}>
            {mint}
          </p>
          <StatusPanel
            title="No usable pools"
            detail="No included pool passed the reserve and price filters."
          />
        </div>
      ) : null}
      {result.status === 429 ? (
        <StatusPanel
          title={`Too many reports just now. Try again in ${result.retryAfterSec} seconds.`}
          action={{ href: retryHref, label: "Retry" }}
          alert
        />
      ) : null}
    </PageShell>
  );
}
