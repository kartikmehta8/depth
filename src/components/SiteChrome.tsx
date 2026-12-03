/**
 * @file Shared page chrome: skip link, 48px top bar, and the canvas.
 */

import Link from "next/link";

import { SearchForm } from "@/components/SearchForm";

import type { ReactNode } from "react";

type CurrentPage = "home" | "docs" | "report";

/**
 * Renders the wordmark, primary links, and the compact search when asked.
 *
 * @param props.current Which destination is open, so the matching link is bright.
 * @param props.showSearch Compact mint search. Off on the home page.
 * @returns The top bar.
 */
export function SiteHeader({
  current,
  showSearch = false,
}: {
  current: CurrentPage;
  showSearch?: boolean;
}) {
  const homeClass = current === "home" ? "nav-link is-active" : "nav-link";
  const docsClass = current === "docs" ? "nav-link is-active" : "nav-link";

  const links = (
    <>
      <Link className={homeClass} href="/">
        Home
      </Link>
      <Link className={docsClass} href="/docs">
        Docs
      </Link>
    </>
  );

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="wordmark" href="/">
          <span className="wordmark-tick" aria-hidden="true" />
          Depth
        </Link>
        <nav className="nav-inline" aria-label="Primary">
          {links}
        </nav>
        <details className="nav-sheet">
          <summary className="menu-button" aria-label="Open menu">
            Menu
          </summary>
          <nav aria-label="Primary">
            {links}
            {showSearch ? (
              <div className="menu-search">
                <SearchForm variant="page" />
              </div>
            ) : null}
          </nav>
        </details>
        {showSearch ? (
          <div className="top-search bar-search">
            <SearchForm variant="compact" />
          </div>
        ) : null}
      </div>
    </header>
  );
}

/**
 * Wraps a page with the header, a skip link, and the centered canvas.
 *
 * @param props.current Which destination is open.
 * @param props.showSearch Compact mint search in the top bar.
 * @param props.children The page body.
 * @returns The chrome around one page.
 */
export function PageShell({
  children,
  current,
  showSearch = false,
}: {
  children: ReactNode;
  current: CurrentPage;
  showSearch?: boolean;
}) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader current={current} showSearch={showSearch} />
      <main id="main" className="canvas">
        {children}
      </main>
    </>
  );
}
