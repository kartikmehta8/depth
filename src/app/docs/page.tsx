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
  title: "Docs",
  description: "How to read a Depth report and call the API.",
  openGraph: {
    title: "Depth docs",
    description: "How to read a Depth report and call the API.",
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

  return (
    <PageShell>
      <article className="flex max-w-3xl flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">Docs</h1>
          <p>
            Depth answers two questions: what a trade will cost to exit, and how
            cheap it is to fake the price. The browser, the paid API, and MCP
            share one report.
          </p>
        </header>
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Call the paid API</h2>
          <p>
            Each paid call costs {formatUsd(priceUsd)} USDC. A call without
            payment returns 402.
          </p>
          <pre className="overflow-x-auto rounded-card border border-border bg-raised p-4 font-mono text-sm whitespace-pre-wrap break-all">
            {`curl -sS "${siteUrl}/api/v1/depth?mint=${jup}&size_usd=1000&side=sell"`}
          </pre>
          <p>
            The report page does not call that URL. It builds the report on the
            server. MCP is at{" "}
            <span className="break-all font-mono">{siteUrl}/api/mcp</span>, tool{" "}
            <span className="font-mono">get_depth</span>.
          </p>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Query</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>mint: required, base58, 32 bytes.</li>
            <li>
              size_usd: USD notional, default 1000. size is an alias. Max
              1000000.
            </li>
            <li>side: buy or sell. Default sell.</li>
          </ul>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">What you get back</h2>
          <p>
            Exit cost in basis points, a curve by size, manipulation cost in
            USD, confidence, a verdict (ok, caution, or avoid), reasons, pools,
            and an Ed25519 attestation.
          </p>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Errors</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>400 INVALID_QUERY: bad mint, size, or side.</li>
            <li>404 TOKEN_NOT_FOUND: the mint is well formed and unknown.</li>
            <li>
              422 NO_LIQUIDITY: no usable pool. The page shows an empty report.
            </li>
            <li>
              429 RATE_LIMITED: the free surfaces share 20 requests per minute
              per IP.
            </li>
            <li>503 UPSTREAM_UNAVAILABLE: CoinGecko failed. Try again.</li>
          </ul>
        </section>
      </article>
    </PageShell>
  );
}
