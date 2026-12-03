/**
 * @file Tests that the report proxy forwards the mint and rejects a bad query.
 */

import { NextRequest } from "next/server";
import { expect, test } from "vitest";

import { proxy } from "@/proxy";

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

test("forwards a valid mint and does not set a status", () => {
  const response = proxy(new NextRequest(`http://depth.test/t/${MINT}`));

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("x-middleware-request-x-depth-mint")).toBe(MINT);
});

test("returns 400 for a mint that is not an address and still forwards it", () => {
  const response = proxy(
    new NextRequest("http://depth.test/t/not-a-mint?size=1", {
      headers: { "x-depth-mint": "spoofed" },
    }),
  );

  expect(response.status).toBe(400);
  expect(response.headers.get("x-middleware-request-x-depth-mint")).toBe(
    "not-a-mint",
  );
});

test("strips header breaks from the forwarded mint", () => {
  const response = proxy(
    new NextRequest("http://depth.test/t/bad%0D%0ASet-Cookie%3A%20x"),
  );

  expect(response.status).toBe(400);
  expect(response.headers.get("x-middleware-request-x-depth-mint")).toBe(
    "badSet-Cookie: x",
  );
});
