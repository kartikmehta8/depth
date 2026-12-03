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
 * @param props.error A query rejection, shown under the fields.
 * @returns The controls.
 */
export function SizeSideForm({
  sizeUsd,
  side,
  error,
}: {
  sizeUsd: number;
  side: TradeSide;
  error?: string;
}) {
  return (
    <form method="get" className="query-form">
      <div className="query-row">
        <div className="grow stack">
          <label htmlFor="size" className="font-medium">
            Size in USD
          </label>
          <div className="size-field">
            <span className="sounding-tick" aria-hidden="true" />
            <input
              id="size"
              name="size"
              type="number"
              inputMode="decimal"
              min={0}
              max={1000000}
              step="any"
              defaultValue={sizeUsd}
            />
          </div>
        </div>
        <fieldset className="side-field">
          <legend className="font-medium">Side</legend>
          <div className="segment">
            <label>
              <input
                type="radio"
                name="side"
                value="buy"
                defaultChecked={side === "buy"}
              />
              <span>Buy</span>
            </label>
            <label>
              <input
                type="radio"
                name="side"
                value="sell"
                defaultChecked={side === "sell"}
              />
              <span>Sell</span>
            </label>
          </div>
        </fieldset>
        <button type="submit" className="btn-primary query-submit">
          Update
        </button>
      </div>
      {error === undefined ? null : (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
    </form>
  );
}
