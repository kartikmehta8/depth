/**
 * @file Tests for the health route.
 */

import { expect, test } from "vitest";

import { GET } from "@/app/api/health/route";

test("returns 200 and a status of ok", async () => {
  const response = GET();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  await expect(response.json()).resolves.toEqual({ status: "ok" });
});
