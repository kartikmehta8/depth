/**
 * @file Shared page chrome: skip link, header, and the content column.
 */

import Link from "next/link";

import type { ReactNode } from "react";

/**
 * Renders the top bar with the wordmark and the docs link.
 *
 * @returns The site header.
 */
export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Depth
        </Link>
        <nav aria-label="Site">
          <Link href="/docs" className="inline-flex min-h-11 items-center px-2">
            Docs
          </Link>
        </nav>
      </div>
    </header>
  );
}

/**
 * Wraps a page with the header, a skip link, and a centered column.
 *
 * @param props.children The page body.
 * @returns The chrome around one page.
 */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <SiteHeader />
      <main
        id="content"
        className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
      >
        {children}
      </main>
    </>
  );
}
