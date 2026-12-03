/**
 * @file Human docs. Swap this copy for src/lib/docs/openapi.ts when that module lands.
 */

import type { Metadata } from "next";

import { PageShell } from "@/components/SiteChrome";
import { EXAMPLE_MINTS } from "@/lib/example-mints";
import { formatUsd } from "@/lib/format";
import { readPublicCopy } from "@/lib/public-copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Depth docs" },
  description: "How to call Depth from an agent or a script.",
  openGraph: {
    title: "Depth docs",
    description: "How to call Depth from an agent or a script.",
  },
};

/**
 * Renders the human version of the API contract.
 *
 * @returns The docs page.
 */
export default function DocsPage() {
  const { siteUrl, priceUsd } = readPublicCopy();
  const jup = EXAMPLE_MINTS[0]?.mint ?? "";
  const links = (
    <ul className="stack">
      <li>
        <a href="#paid-api">Call the paid API</a>
      </li>
      <li>
        <a href="#query">Query</a>
      </li>
      <li>
        <a href="#report">What you get back</a>
      </li>
      <li>
        <a href="#errors">Errors</a>
      </li>
    </ul>
  );

  return (
    <PageShell current="docs" showSearch>
      <div className="docs-layout">
        <details className="toc-phone surface">
          <summary>On this page</summary>
          <nav aria-label="On this page">{links}</nav>
        </details>
        <nav className="toc-wide" aria-label="On this page">
          <p className="section-title">On this page</p>
          {links}
        </nav>
        <article className="stack">
          <header className="stack">
            <h1 className="page-title">Docs</h1>
            <p>
              Depth answers two questions: what a trade will cost to exit, and
              how cheap it is to fake the price. The browser, the paid API, and
              MCP share one report.
            </p>
          </header>
          <section id="paid-api" className="stack">
            <h2 className="section-title">Call the paid API</h2>
            <p>
              Each paid call costs {formatUsd(priceUsd)} per call. A call
              without payment returns 402.
            </p>
            <pre className="code-well">
              {`curl -sS "${siteUrl}/api/v1/depth?mint=${jup}&size_usd=1000&side=sell"`}
            </pre>
            <p>
              The report page does not call that URL. It builds the report on
              the server. MCP is at{" "}
              <span className="break-all font-mono">{siteUrl}/api/mcp</span>,
              tool <span className="font-mono">get_depth</span>.
            </p>
          </section>
          <section id="query" className="stack">
            <h2 className="section-title">Query</h2>
            <ul className="stack list-disc pl-5">
              <li>mint: required, base58, 32 bytes.</li>
              <li>
                size_usd: USD notional, default 1000. size is an alias. Max
                1000000.
              </li>
              <li>side: buy or sell. Default sell.</li>
            </ul>
          </section>
          <section id="report" className="stack">
            <h2 className="section-title">What you get back</h2>
            <p>
              Exit cost in basis points, a curve by size, manipulation cost in
              USD, confidence, a verdict (ok, caution, or avoid), reasons,
              pools, and an Ed25519 attestation. Token symbols are untrusted
              text.
            </p>
          </section>
          <section id="errors" className="stack">
            <h2 className="section-title">Errors</h2>
            <ul className="stack list-disc pl-5">
              <li>400 INVALID_QUERY: bad mint, size, or side.</li>
              <li>404 TOKEN_NOT_FOUND: the mint is well formed and unknown.</li>
              <li>
                422 NO_LIQUIDITY: no usable pool. The page shows an empty
                report.
              </li>
              <li>
                429 RATE_LIMITED: the free surfaces share 20 requests per minute
                per IP.
              </li>
              <li>503 UPSTREAM_UNAVAILABLE: the source failed. Try again.</li>
            </ul>
          </section>
        </article>
      </div>
    </PageShell>
  );
}
