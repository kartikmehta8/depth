/**
 * @file Structured JSON logger that redacts secret-looking fields.
 * One call writes one line, so log drains can parse each event on its own.
 */

import "server-only";

const SECRET_PARTS = ["apikey", "token", "secret", "authorization", "password"];

/**
 * Reports whether a field name looks like a secret.
 * Matching is case-insensitive and ignores "_" and "-" so apiKey, api_key,
 * and API-KEY are treated the same.
 *
 * @param key The field name.
 * @returns True when the name contains a secret word.
 */
function isSecretKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[_-]/g, "");
  return SECRET_PARTS.some((part) => normalized.includes(part));
}

/**
 * Returns a copy of a log value with secret fields replaced.
 * A secret key is replaced whole, including when its value is an object.
 *
 * @param value Any JSON-like value.
 * @returns The same shape, with secret values set to "[redacted]".
 */
function redact(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redact(item));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      output[key] = isSecretKey(key) ? "[redacted]" : redact(inner);
    }
    return output;
  }
  return value;
}

/**
 * Writes one JSON log line.
 * Field values whose keys look like secrets are redacted. The message is
 * kept as given, with newlines removed so one event cannot break into two.
 *
 * @param level The severity.
 * @param message A fixed description of the event. Do not put secrets here.
 * @param fields Extra structured data. Secret-like keys are redacted.
 */
export function log(
  level: "info" | "warn" | "error",
  message: string,
  fields?: Record<string, unknown>,
): void {
  const entry: Record<string, unknown> = {
    level,
    message: message.replace(/[\r\n]/g, " "),
  };
  if (fields !== undefined) {
    entry.fields = redact(fields);
  }
  const line = `${JSON.stringify(entry)}\n`;
  if (level === "error") {
    process.stderr.write(line);
    return;
  }
  process.stdout.write(line);
}
