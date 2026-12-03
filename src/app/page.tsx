/**
 * @file Home page: the value line, mint search, examples, and agent entry points.
 */

import { PageShell } from "@/components/SiteChrome";
import { SearchForm } from "@/components/SearchForm";
import { EXAMPLE_MINTS } from "@/lib/example-mints";
import { formatUsd } from "@/lib/format";
import { readPublicCopy } from "@/lib/public-copy";

export const dynamic = "force-dynamic";

/**
 * Renders the search page.
 *
 * @returns The home page.
 */
export default function HomePage() {
  const { siteUrl, priceUsd } = readPublicCopy();
  const curl = `curl -sS "${siteUrl}/api/v1/depth?mint=${EXAMPLE_MINTS[0]?.mint ?? ""}&size_usd=1000&side=sell"`;

  return (
    <PageShell>
      <div className="flex max-w-3xl flex-col gap-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
          Exit cost and manipulation cost for long-tail Solana tokens.
        </h1>
        <SearchForm examples={EXAMPLE_MINTS} />
        <section
          aria-labelledby="agents-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="agents-heading" className="text-lg font-medium">
            For agents
          </h2>
          <p>
            Paid calls are {formatUsd(priceUsd)} USDC on Solana. The browser
            report is free and rate limited.
          </p>
          <div>
            <h3 className="text-sm text-muted">curl</h3>
            <pre className="mt-2 overflow-x-auto rounded-card border border-border bg-raised p-4 font-mono text-sm whitespace-pre-wrap break-all">
              {curl}
            </pre>
          </div>
          <p>
            MCP URL:{" "}
            <a className="break-all underline" href={`${siteUrl}/api/mcp`}>
              {siteUrl}/api/mcp
            </a>
          </p>
          <p>
            Human docs live on{" "}
            <a className="underline" href="/docs">
              /docs
            </a>
            .
          </p>
        </section>
      </div>
    </PageShell>
  );
}
