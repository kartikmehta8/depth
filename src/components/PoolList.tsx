/**
 * @file Pool list. A table from 768px up, stacked cards below, one DOM.
 */

import { formatUsdCompact } from "@/lib/format";

import type { ExclusionReason, ReportPool } from "@/lib/report/types";

const EXCLUSION_LABEL: Record<ExclusionReason, string> = {
  LOW_RESERVE: "Low reserve",
  PRICE_DEVIATION: "Price deviation",
  INVALID_RESERVE: "Invalid reserve",
};

/**
 * Prints whether a pool was included, and why it was left out.
 *
 * @param pool The pool row.
 * @returns A short status phrase.
 */
function poolStatus(pool: ReportPool): string {
  if (pool.included) {
    return "Included";
  }
  if (pool.excludedReason === undefined) {
    return "Excluded";
  }
  return `Excluded: ${EXCLUSION_LABEL[pool.excludedReason]}`;
}

/**
 * Lists pools. Long venue names wrap instead of widening the page.
 *
 * @param props.pools The pools from the report.
 * @returns The responsive table.
 */
export function PoolList({ pools }: { pools: readonly ReportPool[] }) {
  return (
    <section aria-labelledby="pools-heading" className="flex flex-col gap-3">
      <h2 id="pools-heading" className="text-lg font-medium">
        Pools
      </h2>
      {pools.length === 0 ? (
        <p>No pools returned.</p>
      ) : (
        <table className="pool-table">
          <caption className="sr-only">Pools used for this report</caption>
          <thead>
            <tr>
              <th scope="col">Venue</th>
              <th scope="col">Model</th>
              <th scope="col">Reserve</th>
              <th scope="col">Status</th>
              <th scope="col">Address</th>
            </tr>
          </thead>
          <tbody>
            {pools.map((pool) => (
              <tr key={pool.address}>
                <td data-label="Venue" className="break-words">
                  {pool.dexId}
                </td>
                <td data-label="Model">{pool.model}</td>
                <td data-label="Reserve">
                  {formatUsdCompact(pool.reserveUsd)}
                </td>
                <td data-label="Status">{poolStatus(pool)}</td>
                <td
                  data-label="Address"
                  className="break-all font-mono text-sm"
                >
                  {pool.address}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
