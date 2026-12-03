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
    <PageShell>
      <StatusPanel
        title="Token not found"
        detail="That mint is a Solana address, and Depth has no token for it."
      />
    </PageShell>
  );
}
