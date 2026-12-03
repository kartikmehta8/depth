/**
 * @file Display formatters for USD, basis points, prices, and timestamps.
 * The report math stays in the engine. These functions only print it.
 */

const NARROW_SPACE = /[\u00a0\u202f]/g;

/**
 * Replaces locale spaces so snapshots and tests stay stable.
 *
 * @param value A formatted number string.
 * @returns The same text with ordinary spaces.
 */
function normalizeSpaces(value: string): string {
  return value.replace(NARROW_SPACE, " ");
}

/**
 * Formats a finite number, or a fallback when the value cannot be shown.
 *
 * @param value The candidate number.
 * @param format The formatter for finite values.
 * @returns The formatted text, or "n/a".
 */
function formatFinite(
  value: number,
  format: (finite: number) => string,
): string {
  if (!Number.isFinite(value)) {
    return "n/a";
  }
  return format(value);
}

/**
 * Prints a USD amount with cents, for prices of a call and trade sizes.
 *
 * @param value The amount in USD.
 * @returns A currency string such as "$0.01" or "$50,000", or "n/a".
 */
export function formatUsd(value: number): string {
  return formatFinite(value, (finite) =>
    normalizeSpaces(
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(finite),
    ),
  );
}

/**
 * Prints a large USD amount in compact form.
 *
 * @param value The amount in USD.
 * @returns A short currency string such as "$1.2B" or "$4.2K", or "n/a".
 */
export function formatUsdCompact(value: number): string {
  return formatFinite(value, (finite) =>
    normalizeSpaces(
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 1,
        minimumFractionDigits: 0,
      }).format(finite),
    ),
  );
}

/**
 * Expands a scientific string from toPrecision into a plain decimal.
 *
 * @param precise The result of toPrecision, possibly with an exponent.
 * @returns A decimal string with the same significant digits.
 */
function expandPrecision(precise: string): string {
  const match = /^(-?)(\d+(?:\.\d+)?)e([+-]?\d+)$/i.exec(precise);
  if (match === null) {
    return precise;
  }
  const sign = match[1] ?? "";
  const coefficient = match[2] ?? "";
  const exponent = Number(match[3]);
  const digits = coefficient.replace(".", "");
  if (exponent >= 0) {
    const whole = coefficient.replace(".", "");
    const missing = exponent - (coefficient.split(".")[1]?.length ?? 0);
    return `${sign}${whole}${"0".repeat(Math.max(0, missing))}`;
  }
  const zeros = "0".repeat(Math.abs(exponent) - 1);
  return `${sign}0.${zeros}${digits}`;
}

/**
 * Prints a token price. Tiny prices keep 3 significant digits.
 *
 * @param value The price in USD.
 * @returns A currency string. Values under one cent keep significant digits.
 */
export function formatPriceUsd(value: number): string {
  return formatFinite(value, (finite) => {
    const absolute = Math.abs(finite);
    if (absolute !== 0 && absolute < 0.01) {
      return `$${expandPrecision(finite.toPrecision(3))}`;
    }
    return formatUsd(finite);
  });
}

/**
 * Prints basis points as a percent.
 *
 * @param costBps The cost in basis points. 100 basis points is 1 percent.
 * @returns A percent string with two decimal places, such as "13.00%", or "n/a".
 */
export function formatBpsAsPercent(costBps: number): string {
  return formatFinite(costBps, (finite) => {
    const text = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(finite / 100);
    return `${text}%`;
  });
}

/**
 * Prints a confidence score as a percent.
 * The engine scores 0 through 100. The number is already a percent.
 *
 * @param value The confidence from the report.
 * @returns A percent string such as "74%", or "n/a".
 */
export function formatConfidence(value: number): string {
  return formatFinite(value, (finite) => {
    const text = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    }).format(finite);
    return `${text}%`;
  });
}

/**
 * Prints a ratio from 0 to 1 as a percent.
 *
 * @param value The ratio, or null when the signal is missing.
 * @returns A percent string, or "n/a" when the value is missing.
 */
export function formatRatio(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  return formatFinite(value, (finite) => {
    const text = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    }).format(finite * 100);
    return `${text}%`;
  });
}

/**
 * Prints an already-percent figure, or "n/a" when it is missing.
 *
 * @param value The percent, or null.
 * @returns A percent string with up to one decimal, or "n/a".
 */
export function formatOptionalPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "n/a";
  }
  const text = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
  }).format(value);
  return `${text}%`;
}

/**
 * Prints an ISO timestamp with Intl in the requested locale.
 * The clock stays in UTC so the instant does not shift with the server zone.
 *
 * @param value The timestamp string.
 * @param locale A BCP 47 tag. Defaults to en-US.
 * @returns A locale date and time, or the original text when it is not a date.
 */
export function formatTimestamp(value: string, locale = "en-US"): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    return value;
  }
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(parsed));
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(parsed));
  }
}
