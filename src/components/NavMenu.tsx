/**
 * @file Phone menu. The summary name changes while it is open, and Escape
 * closes it and returns focus to that summary.
 */

"use client";

import { useEffect, useRef, useState } from "react";

import { SearchForm } from "@/components/SearchForm";

import type { ReactNode, SyntheticEvent } from "react";

/**
 * Renders the phone navigation sheet.
 *
 * @param props.children The Home and Docs links.
 * @param props.showSearch Mint search inside the open sheet.
 * @returns The details menu.
 */
export function NavMenu({
  children,
  showSearch = false,
}: {
  children: ReactNode;
  showSearch?: boolean;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  /**
   * Closes the sheet and puts focus back on the control that opened it.
   */
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }
      const menu = detailsRef.current;
      if (menu === null || !menu.open) {
        return;
      }
      menu.open = false;
      setOpen(false);
      menu.querySelector("summary")?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  /**
   * Keeps the accessible name in step with the open state.
   *
   * @param event The details toggle event.
   */
  function onToggle(event: SyntheticEvent<HTMLDetailsElement>) {
    setOpen(event.currentTarget.open);
  }

  return (
    <details ref={detailsRef} className="nav-sheet" onToggle={onToggle}>
      <summary
        className="menu-button"
        aria-label={open ? "Close menu" : "Open menu"}
      >
        Menu
      </summary>
      <nav aria-label="Primary">
        {children}
        {showSearch ? (
          <div className="menu-search">
            <SearchForm variant="page" />
          </div>
        ) : null}
      </nav>
    </details>
  );
}
