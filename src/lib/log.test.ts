/**
 * @file Tests for the JSON logger and secret redaction.
 */

import { afterEach, describe, expect, test, vi } from "vitest";

import { log } from "@/lib/log";

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Captures one stdout log line and returns the parsed event.
 *
 * @param fields Extra fields passed to the logger.
 * @returns The parsed JSON event.
 */
function capture(fields?: Record<string, unknown>): {
  level: string;
  message: string;
  fields?: Record<string, unknown>;
} {
  const write = vi
    .spyOn(process.stdout, "write")
    .mockImplementation(() => true);
  log("info", "request finished", fields);
  expect(write).toHaveBeenCalledTimes(1);
  const line = String(write.mock.calls[0]?.[0]);
  expect(line.endsWith("\n")).toBe(true);
  expect(line.trim().split("\n")).toHaveLength(1);
  return JSON.parse(line) as {
    level: string;
    message: string;
    fields?: Record<string, unknown>;
  };
}

describe("log", () => {
  test("writes one JSON line", () => {
    const event = capture({ mint: "abc" });

    expect(event).toEqual({
      level: "info",
      message: "request finished",
      fields: { mint: "abc" },
    });
  });

  test("redacts secret keys in any case, including nested objects", () => {
    const event = capture({
      apiKey: "cg-live",
      Token: "header-value",
      nested: {
        SECRET: "seed",
        authorization: "Bearer abc",
        password: "hunter2",
        api_key: "again",
        "API-KEY": "third",
        mint: "ok",
      },
      items: [{ token: "hide-me" }, { name: "visible" }],
    });

    expect(event.fields).toEqual({
      apiKey: "[redacted]",
      Token: "[redacted]",
      nested: {
        SECRET: "[redacted]",
        authorization: "[redacted]",
        password: "[redacted]",
        api_key: "[redacted]",
        "API-KEY": "[redacted]",
        mint: "ok",
      },
      items: [{ token: "[redacted]" }, { name: "visible" }],
    });
    expect(JSON.stringify(event)).not.toContain("cg-live");
    expect(JSON.stringify(event)).not.toContain("hunter2");
    expect(JSON.stringify(event)).not.toContain("hide-me");
  });

  test("writes errors to stderr as one JSON line", () => {
    const write = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    log("error", "upstream failed\nsecond", { status: 503 });

    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toEqual({
      level: "error",
      message: "upstream failed second",
      fields: { status: 503 },
    });
  });
});
