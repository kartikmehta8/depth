/**
 * @file Not-found state for a well-formed mint Depth does not know.
 * The mint comes from the request header the proxy sets. The page does not
 * receive the path when Next renders this file.
 */

import { headers } from "next/headers";

import { PageShell } from "@/components/SiteChrome";
import { StatusPanel } from "@/components/StatusPanel";

/**
 * Renders the unknown-token page and echoes the mint that was searched.
 *
 * @returns The not-found state.
 */
export default async function ReportNotFound() {
  const mint = (await headers()).get("x-depth-mint");
  return (
    <PageShell current="report" showSearch>
      <div className="stack">
        {mint === null || mint === "" ? null : (
          <p className="break-all font-mono text-sm" title={mint}>
            {mint}
          </p>
        )}
        <StatusPanel
          title="Mint not found"
          detail="No token was found for this address."
        />
      </div>
    </PageShell>
  );
}
