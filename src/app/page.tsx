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
    <PageShell current="home">
      <div className="home-column">
        <h1 className="page-title">
          What will this trade cost, and how cheap is it to fake the price?
        </h1>
        <p className="subline">
          Search a Solana mint. Read a signed depth report.
        </p>
        <SearchForm examples={EXAMPLE_MINTS} />
        <section aria-labelledby="agents-heading" className="stack">
          <h2 id="agents-heading" className="section-title">
            For agents
          </h2>
          <p>
            Paid calls are {formatUsd(priceUsd)} per call. The browser report is
            free and rate limited.
          </p>
          <p>
            MCP URL:{" "}
            <a className="break-all underline" href={`${siteUrl}/api/mcp`}>
              {siteUrl}/api/mcp
            </a>
          </p>
          <div>
            <h3 className="faint">curl</h3>
            <pre className="code-well">{curl}</pre>
          </div>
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
