/**
 * @file OpenAPI stays aligned with the query parser.
 */

import { expect, test } from "vitest";

import { GET as llmsRoute } from "@/app/llms.txt/route";
import { GET as openApiRoute } from "@/app/openapi.json/route";
import { llmsText, openApiDocument } from "@/lib/docs/openapi";
import { DEPTH_QUERY_PARAMETERS } from "@/lib/http/parse-depth-query";

test("documents every depth query parameter the parser accepts", () => {
  const parameters = openApiDocument.paths["/api/v1/depth"].get.parameters.map(
    (parameter) => parameter.name,
  );

  expect(parameters).toEqual([...DEPTH_QUERY_PARAMETERS]);
  expect(JSON.stringify(openApiDocument)).toContain("/api/v1/depth");
});

test("/openapi.json is valid JSON and lists the depth query parameters", async () => {
  const response = await openApiRoute(
    new Request("http://localhost/openapi.json"),
  );
  const body = (await response.json()) as {
    paths: { "/api/v1/depth": { get: { parameters: { name: string }[] } } };
  };

  expect(response.status).toBe(200);
  expect(
    body.paths["/api/v1/depth"].get.parameters.map(
      (parameter) => parameter.name,
    ),
  ).toEqual([...DEPTH_QUERY_PARAMETERS]);
});

test("/llms.txt links the paid endpoint and the MCP URL", async () => {
  const response = await llmsRoute(new Request("http://localhost/llms.txt"));
  const text = await response.text();

  expect(response.headers.get("content-type")).toContain("text/plain");
  expect(text).toContain("http://localhost:3000/api/v1/depth");
  expect(text).toContain("http://localhost:3000/api/mcp");
});

test("llms.txt names the paid endpoint and the MCP URL", () => {
  const text = llmsText("https://depth.example/");

  expect(text).toContain("https://depth.example/api/v1/depth");
  expect(text).toContain("https://depth.example/api/mcp");
  expect(text).toContain("size_usd");
  expect(text).toContain("untrusted");
});
