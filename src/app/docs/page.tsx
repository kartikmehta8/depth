/**
 * @file Human docs rendered from src/lib/docs/openapi.ts.
 * The same module feeds /llms.txt and /openapi.json.
 */

import type { Metadata } from "next";

import { PageShell } from "@/components/SiteChrome";
import {
  depthQueryParameters,
  llmsText,
  openApiDocument,
} from "@/lib/docs/openapi";
import { formatUsd } from "@/lib/format";
import { readPublicCopy } from "@/lib/public-copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Depth docs" },
  description: "How to call Depth from an agent or a script.",
  openGraph: {
    title: "Depth docs",
    description: "How to call Depth from an agent or a script.",
  },
};

type DocsBlock = { kind: "text"; text: string } | { kind: "url"; href: string };

type DocsSection = {
  id: string;
  heading: string;
  blocks: DocsBlock[];
};

/**
 * Turns one llms.txt list line into text plus a URL that must not break.
 *
 * @param line A markdown list line.
 * @returns Blocks for that line.
 */
function blocksForLine(line: string): DocsBlock[] {
  const match = line.match(/\[([^\]]+)\]\(([^)]+)\)/);
  if (match === null) {
    return [{ kind: "text", text: line.replace(/^- /, "") }];
  }
  const label = match[1] ?? "";
  const href = match[2] ?? "";
  const start = (match.index ?? 0) + match[0].length;
  const after = line.slice(start).trim();
  const text = after.startsWith(":")
    ? `${label}${after}`
    : `${label}. ${after}`.trim();
  return [
    { kind: "text", text },
    { kind: "url", href },
  ];
}

/**
 * Splits llms.txt into headed sections. URLs stay in their own blocks.
 *
 * @param source The llms.txt body.
 * @returns Sections after the opening title.
 */
function sectionsFromLlms(source: string): {
  quote: string;
  sections: DocsSection[];
} {
  const sections: DocsSection[] = [];
  let quote = "";
  let current: DocsSection | undefined;
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("## ")) {
      const heading = line.slice(3);
      current = {
        id: heading.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        heading,
        blocks: [],
      };
      sections.push(current);
      continue;
    }
    if (line.startsWith("> ")) {
      quote = line.slice(2);
      continue;
    }
    if (line === "" || line.startsWith("# ") || current === undefined) {
      continue;
    }
    current.blocks.push(...blocksForLine(line));
  }
  return { quote, sections };
}

/**
 * Renders the human version of the API contract from the OpenAPI module.
 *
 * @returns The docs page.
 */
export default function DocsPage() {
  const { siteUrl, priceUsd } = readPublicCopy();
  const parsed = sectionsFromLlms(llmsText(siteUrl));
  const responses = openApiDocument.paths["/api/v1/depth"].get.responses;
  const errorItems = Object.entries(responses).filter(
    ([status]) => status !== "200",
  );
  const toc = [
    ...parsed.sections.map((section) => ({
      href: `#${section.id}`,
      label: section.heading,
    })),
    { href: "#query", label: "Query" },
    { href: "#errors", label: "Errors" },
  ];
  const links = (
    <ul className="stack">
      {toc.map((item) => (
        <li key={item.href}>
          <a href={item.href}>{item.label}</a>
        </li>
      ))}
    </ul>
  );

  return (
    <PageShell current="docs" showSearch>
      <div className="docs-layout">
        <details className="toc-phone surface">
          <summary>On this page</summary>
          <nav aria-label="On this page">{links}</nav>
        </details>
        <nav className="toc-wide" aria-label="On this page">
          <p className="section-title">On this page</p>
          {links}
        </nav>
        <article className="stack">
          <header className="stack">
            <h1 className="page-title">Docs</h1>
            <p>{parsed.quote}</p>
            <p>Each paid call costs {formatUsd(priceUsd)} per call.</p>
          </header>
          {parsed.sections.map((section) => (
            <section key={section.id} id={section.id} className="stack">
              <h2 className="section-title">{section.heading}</h2>
              {section.blocks.map((block) =>
                block.kind === "url" ? (
                  <p key={block.href} className="url-code">
                    {block.href}
                  </p>
                ) : (
                  <p key={block.text}>{block.text}</p>
                ),
              )}
            </section>
          ))}
          <section id="query" className="stack">
            <h2 className="section-title">Query</h2>
            <ul className="stack list-disc pl-5">
              {depthQueryParameters.map((parameter) => (
                <li key={parameter.name}>
                  {parameter.name}: {parameter.description}
                  {parameter.required ? " Required." : ""}
                </li>
              ))}
            </ul>
          </section>
          <section id="errors" className="stack">
            <h2 className="section-title">Errors</h2>
            <ul className="stack list-disc pl-5">
              {errorItems.map(([status, response]) => (
                <li key={status}>
                  {status}: {response.description}
                </li>
              ))}
            </ul>
          </section>
        </article>
      </div>
    </PageShell>
  );
}
