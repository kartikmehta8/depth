/**
 * @file Size and side controls. A GET form, so it works with JavaScript off.
 */

import type { TradeSide } from "@/lib/report/types";

/**
 * Reloads the report with a new size or side.
 * The form submits to the current path and replaces the query string.
 *
 * @param props.sizeUsd The size currently shown.
 * @param props.side The side currently shown.
 * @returns The controls.
 */
export function SizeSideForm({
  sizeUsd,
  side,
}: {
  sizeUsd: number;
  side: TradeSide;
}) {
  return (
    <form
      method="get"
      className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label htmlFor="size" className="font-medium">
          Size in USD
        </label>
        <input
          id="size"
          name="size"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          defaultValue={sizeUsd}
          className="min-h-11 w-full rounded-control border border-border bg-raised px-3 font-mono"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label htmlFor="side" className="font-medium">
          Side
        </label>
        <select
          id="side"
          name="side"
          defaultValue={side}
          className="min-h-11 w-full rounded-control border border-border bg-raised px-3"
        >
          <option value="sell">Sell</option>
          <option value="buy">Buy</option>
        </select>
      </div>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent px-4 font-medium text-ink"
      >
        Update report
      </button>
    </form>
  );
}
