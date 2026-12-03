/**
 * @file Not-found state for a well-formed mint Depth does not know.
 */

import { PageShell } from "@/components/SiteChrome";
import { StatusPanel } from "@/components/StatusPanel";

/**
 * Renders the unknown-token page.
 *
 * @returns The not-found state.
 */
export default function ReportNotFound() {
  return (
    <PageShell current="report" showSearch>
      <StatusPanel
        title="Mint not found"
        detail="No token was found for this address."
      />
    </PageShell>
  );
}
