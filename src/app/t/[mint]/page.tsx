/**
 * @file Server-rendered token report. Loads data through the adapter only.
 */

import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { PageShell } from "@/components/SiteChrome";
import { ReportView } from "@/components/ReportView";
import { StatusPanel } from "@/components/StatusPanel";
import { UnavailablePanel } from "@/components/UnavailablePanel";
import { loadReportPage } from "@/lib/report/adapter";

export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{ mint: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "Report",
  description:
    "Exit cost, manipulation cost, and trust signals for a Solana token.",
  openGraph: {
    title: "Depth report",
    description:
      "Exit cost, manipulation cost, and trust signals for a Solana token.",
  },
};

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

  if (result.status === 404) {
    notFound();
  }
  if (result.status === 503) {
    return (
      <PageShell>
        <UnavailablePanel
          action={
            <a
              href={`/t/${encodeURIComponent(mint)}`}
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent px-4 font-medium text-ink sm:w-fit"
            >
              Try again
            </a>
          }
        />
      </PageShell>
    );
  }

  return (
    <PageShell>
      {result.status === 200 ? <ReportView report={result.report} /> : null}
      {result.status === 400 ? (
        <StatusPanel title="That query is not valid" detail={result.detail} />
      ) : null}
      {result.status === 422 ? (
        <StatusPanel
          title="No usable pools"
          detail="Depth cannot price an exit or a manipulation for this mint. There is no pool it can use."
        />
      ) : null}
      {result.status === 429 ? (
        <StatusPanel
          title="Slow down"
          detail={`The free report limit is 20 per minute. Try again in ${result.retryAfterSec} seconds.`}
        />
      ) : null}
    </PageShell>
  );
}
