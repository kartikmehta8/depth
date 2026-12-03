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

/** Pools shown before the "Show all" disclosure. */
const VISIBLE_POOLS = 6;

/**
 * Prints why a pool was left out.
 *
 * @param pool The pool row.
 * @returns A short reason, or a dash when the pool is included.
 */
function exclusionText(pool: ReportPool): string {
  if (pool.included || pool.excludedReason === undefined) {
    return "-";
  }
  return `Excluded: ${EXCLUSION_LABEL[pool.excludedReason]}`;
}

/**
 * Renders one pool table. Phone CSS turns each row into a card.
 *
 * @param props.pools The rows in this table.
 * @param props.caption The accessible name of the table.
 * @returns The table.
 */
function PoolTable({
  pools,
  caption,
}: {
  pools: readonly ReportPool[];
  caption: string;
}) {
  return (
    <table className="pool-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">DEX</th>
          <th scope="col">Model</th>
          <th scope="col">Reserve</th>
          <th scope="col">Included</th>
          <th scope="col">Reason</th>
          <th scope="col">Address</th>
        </tr>
      </thead>
      <tbody>
        {pools.map((pool) => (
          <tr
            key={pool.address}
            className={pool.included ? undefined : "is-excluded"}
          >
            <td data-label="DEX" className="break-words">
              {pool.dexId}
            </td>
            <td data-label="Model">{pool.model}</td>
            <td data-label="Reserve">{formatUsdCompact(pool.reserveUsd)}</td>
            <td data-label="Included">{pool.included ? "Yes" : "No"}</td>
            <td data-label="Reason">{exclusionText(pool)}</td>
            <td
              data-label="Address"
              className="break-all font-mono text-sm"
              title={pool.address}
            >
              {pool.address}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Lists pools. Long venue names wrap instead of widening the page.
 * More than six pools stay behind a disclosure so the phone page stays short.
 *
 * @param props.pools The pools from the report.
 * @returns The responsive tables.
 */
export function PoolList({ pools }: { pools: readonly ReportPool[] }) {
  const hidden = pools.length > VISIBLE_POOLS;
  return (
    <section id="pools" aria-labelledby="pools-heading" className="stack">
      <h2 id="pools-heading" className="section-title">
        Pools
      </h2>
      <p className="faint">{pools.length} pools</p>
      {pools.length === 0 ? (
        <p>No pools returned.</p>
      ) : (
        <>
          <PoolTable
            pools={hidden ? pools.slice(0, VISIBLE_POOLS) : pools}
            caption="Pools used for this report"
          />
          {hidden ? (
            <details className="pool-more">
              <summary>Show all {pools.length}</summary>
              <PoolTable
                pools={pools.slice(VISIBLE_POOLS)}
                caption="Remaining pools"
              />
            </details>
          ) : null}
        </>
      )}
    </section>
  );
}
