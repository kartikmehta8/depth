/**
 * @file Checks a live Depth deploy without paying.
 * `pnpm smoke --base-url <url>` exits 0 only when every check passes.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { EXAMPLE_MINTS } from "../src/lib/example-mints";
import { securityHeaders } from "../src/lib/security-headers";

/** How long one check may take before it fails. */
export const SMOKE_TIMEOUT_MS = 15_000;

/** One smoke result. `detail` names the failure and never includes a secret. */
export type SmokeCheck = {
  name: string;
  ok: boolean;
  detail: string;
};

type FetchImpl = typeof fetch;

/**
 * Normalizes a deploy URL. Localhost may be http. Every other host must be https.
 *
 * @param raw The URL from `--base-url`.
 * @returns The URL without a trailing slash.
 * @throws {Error} When the URL is invalid or not https outside localhost.
 */
export function normalizeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("Base URL is invalid.");
  }
  const localhost =
    url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const allowed =
    url.protocol === "https:" || (localhost && url.protocol === "http:");
  if (!allowed) {
    throw new Error("Base URL must be https, or http on localhost.");
  }
  return url.toString().replace(/\/+$/, "");
}

/**
 * Runs every free check against a deploy.
 *
 * @param rawBaseUrl The deploy URL, with or without a trailing slash.
 * @param options.fetchImpl Fetch implementation. Tests pass a stub.
 * @param options.timeoutMs Per-check limit. Defaults to 15 seconds.
 * @returns One result per check, in a stable order.
 */
export async function runSmoke(
  rawBaseUrl: string,
  options: { fetchImpl?: FetchImpl; timeoutMs?: number } = {},
): Promise<SmokeCheck[]> {
  const baseUrl = normalizeBaseUrl(rawBaseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? SMOKE_TIMEOUT_MS;
  const checks: SmokeCheck[] = [];
  for (const check of CHECKS) {
    checks.push(
      await runCheck(check.name, timeoutMs, () =>
        check.run(baseUrl, fetchImpl, timeoutMs),
      ),
    );
  }
  return checks;
}

/**
 * Returns 0 when every check passed.
 *
 * @param checks The smoke results.
 * @returns The process exit code.
 */
export function smokeExitCode(checks: SmokeCheck[]): number {
  return checks.every((check) => check.ok) ? 0 : 1;
}

const CHECKS: {
  name: string;
  run: (
    baseUrl: string,
    fetchImpl: FetchImpl,
    timeoutMs: number,
  ) => Promise<string>;
}[] = [
  { name: "health", run: checkHealth },
  { name: "signer", run: checkSigner },
  { name: "paid", run: checkPaid },
  { name: "llms", run: checkLlms },
  { name: "openapi", run: checkOpenApi },
  { name: "home", run: checkHome },
  { name: "mcp", run: checkMcp },
];

/**
 * Runs one check and turns a throw or a timeout into a failed result.
 *
 * @param name The check name, included in a timeout message.
 * @param timeoutMs The limit.
 * @param run The check. It returns a short success detail.
 * @returns The result.
 */
async function runCheck(
  name: string,
  timeoutMs: number,
  run: () => Promise<string>,
): Promise<SmokeCheck> {
  try {
    const detail = await withTimeout(run(), timeoutMs, name);
    return { name, ok: true, detail };
  } catch (error) {
    const detail = error instanceof Error ? error.message : `${name} failed`;
    return { name, ok: false, detail };
  }
}

/**
 * Rejects when work is still pending after the limit.
 * The timer is independent of whether the request honors an abort signal.
 *
 * @param work The pending work.
 * @param timeoutMs The limit.
 * @param name The check name.
 * @returns The work result.
 */
function withTimeout<T>(
  work: Promise<T>,
  timeoutMs: number,
  name: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${name} timed out`)),
      timeoutMs,
    );
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Fetches one path and aborts the socket when the check times out.
 *
 * @param baseUrl Normalized deploy URL.
 * @param path Path beginning with `/`.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @param init Extra request options.
 * @returns The response.
 */
async function request(
  baseUrl: string,
  path: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks the health route.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkHealth(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(baseUrl, "/api/health", fetchImpl, timeoutMs);
  if (response.status !== 200) {
    throw new Error(`health returned ${response.status}`);
  }
  const body = (await response.json()) as { status?: string };
  if (body.status !== "ok") {
    throw new Error("health body is not ok");
  }
  return "200";
}

/**
 * Checks that the signer route returns a public key.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkSigner(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(
    baseUrl,
    "/api/v1/signer",
    fetchImpl,
    timeoutMs,
  );
  if (response.status !== 200) {
    throw new Error(`signer returned ${response.status}`);
  }
  const body = (await response.json()) as { signer?: string };
  if (!body.signer) {
    throw new Error("signer is missing");
  }
  return "signer present";
}

/**
 * Checks that an unpaid depth call is a Solana 402 and sends no payment header.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkPaid(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const mint = EXAMPLE_MINTS[0]?.mint ?? "";
  const response = await request(
    baseUrl,
    `/api/v1/depth?mint=${mint}&size_usd=1000&side=sell`,
    fetchImpl,
    timeoutMs,
  );
  if (response.status !== 402) {
    throw new Error(`paid endpoint returned ${response.status}`);
  }
  const header = response.headers.get("payment-required") ?? "";
  const decoded = Buffer.from(header, "base64").toString("utf8");
  const body = await response.text();
  if (!/solana/i.test(`${header}\n${decoded}\n${body}`)) {
    throw new Error("402 did not name Solana");
  }
  return "402";
}

/**
 * Checks that llms.txt names the paid API and MCP.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkLlms(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(baseUrl, "/llms.txt", fetchImpl, timeoutMs);
  if (response.status !== 200) {
    throw new Error(`llms.txt returned ${response.status}`);
  }
  const text = await response.text();
  if (!text.includes("/api/v1/depth") || !text.includes("/api/mcp")) {
    throw new Error("llms.txt is missing the API links");
  }
  return "200";
}

/**
 * Checks that openapi.json parses and describes the paid route.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkOpenApi(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(
    baseUrl,
    "/openapi.json",
    fetchImpl,
    timeoutMs,
  );
  if (response.status !== 200) {
    throw new Error(`openapi.json returned ${response.status}`);
  }
  const body = (await response.json()) as { paths?: Record<string, unknown> };
  if (!body.paths?.["/api/v1/depth"]) {
    throw new Error("openapi.json has no depth path");
  }
  return "valid";
}

/**
 * Checks the home page and the security headers from issue #1.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkHome(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(baseUrl, "/", fetchImpl, timeoutMs);
  if (response.status !== 200) {
    throw new Error(`home returned ${response.status}`);
  }
  for (const header of securityHeaders) {
    if (response.headers.get(header.key) !== header.value) {
      throw new Error(`missing security header ${header.key}`);
    }
  }
  return "200";
}

/**
 * Checks that MCP lists the get_depth tool.
 *
 * @param baseUrl Normalized deploy URL.
 * @param fetchImpl The fetch implementation.
 * @param timeoutMs The limit.
 * @returns A success detail.
 */
async function checkMcp(
  baseUrl: string,
  fetchImpl: FetchImpl,
  timeoutMs: number,
): Promise<string> {
  const response = await request(baseUrl, "/api/mcp", fetchImpl, timeoutMs, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  if (response.status !== 200) {
    throw new Error(`mcp returned ${response.status}`);
  }
  const text = await response.text();
  if (!text.includes("get_depth")) {
    throw new Error("mcp did not list get_depth");
  }
  return "get_depth";
}

/**
 * Prints the checks and exits 1 when any fail.
 */
async function main(): Promise<void> {
  const baseUrl = readFlag(process.argv.slice(2), "--base-url");
  if (!baseUrl) {
    console.error("Missing --base-url");
    process.exit(1);
  }
  try {
    const checks = await runSmoke(baseUrl);
    for (const check of checks) {
      console.log(`${check.ok ? "ok" : "fail"} ${check.name}: ${check.detail}`);
    }
    process.exit(smokeExitCode(checks));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "smoke failed");
    process.exit(1);
  }
}

/**
 * Reads one `--name value` flag.
 *
 * @param args CLI args.
 * @param name The flag, including dashes.
 * @returns The value, or undefined when the flag is absent.
 */
function readFlag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  const value = index === -1 ? undefined : args[index + 1];
  return value?.startsWith("--") ? undefined : value;
}

const isDirect =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  void main();
}
