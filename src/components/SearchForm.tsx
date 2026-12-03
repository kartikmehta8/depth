/**
 * @file Mint search. Invalid addresses stay on the page.
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { MAX_MINT_INPUT_LENGTH, isSolanaMint } from "@/lib/mint";

import type { ExampleMint } from "@/lib/example-mints";
import type { ChangeEvent, FormEvent } from "react";

const INVALID_MINT = "Enter a valid Solana mint address.";
const OFFLINE = "You are offline. Connect and try again.";

/**
 * Opens a report for a valid mint and explains a bad one in place.
 * Example chips are links, so they work with JavaScript off.
 *
 * @param props.examples The JUP, BONK, WIF, and JTO chips. Omitted on the compact bar.
 * @param props.variant Page stack, or the compact field in the top bar.
 * @returns The search form and, on the page variant, the example chips.
 */
export function SearchForm({
  examples = [],
  variant = "page",
}: {
  examples?: readonly ExampleMint[];
  variant?: "page" | "compact";
}) {
  const router = useRouter();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [mint, setMint] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldId = variant === "compact" ? "mint-bar" : "mint";
  const errorId = `${fieldId}-error`;

  /**
   * Clears the offline notice when the browser reconnects.
   */
  useEffect(() => {
    function onOnline() {
      setError((current) => (current === OFFLINE ? null : current));
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }
      const menu = document.querySelector("details.nav-sheet[open]");
      if (menu instanceof HTMLDetailsElement) {
        menu.open = false;
      }
    }
    window.addEventListener("online", onOnline);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  /**
   * Trims the mint, then opens the report or shows the inline error.
   *
   * @param event The form submit event.
   */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (navigator.onLine === false) {
      setError(OFFLINE);
      return;
    }
    const trimmed = mint.trim();
    if (!isSolanaMint(trimmed)) {
      setError(INVALID_MINT);
      fieldRef.current?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    router.push(`/t/${trimmed}`);
  }

  /**
   * Keeps the field in sync with what the reader typed.
   *
   * @param event The input event.
   */
  function onMintChange(event: ChangeEvent<HTMLInputElement>) {
    setMint(event.target.value);
  }

  return (
    <form
      className={variant === "page" ? "home-search stack" : "top-search"}
      onSubmit={onSubmit}
      noValidate
    >
      <div
        className={
          variant === "page" ? "stack" : "flex min-w-0 items-center gap-2"
        }
      >
        <label
          htmlFor={fieldId}
          className={variant === "page" ? "font-medium" : "sr-only"}
        >
          Mint address
        </label>
        <input
          ref={fieldRef}
          id={fieldId}
          name="mint"
          value={mint}
          maxLength={MAX_MINT_INPUT_LENGTH}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={error === null ? undefined : errorId}
          onChange={onMintChange}
          className={
            variant === "page"
              ? "field field-mono"
              : "field field-mono min-w-0 flex-1"
          }
          placeholder="Paste a mint address"
        />
        <button
          type="submit"
          className="btn-primary"
          aria-busy={busy}
          disabled={busy}
        >
          {busy ? "Searching" : "Search"}
        </button>
      </div>
      {error === null ? null : (
        <p id={errorId} role="alert" className="alert">
          {error}
        </p>
      )}
      {variant === "page" && examples.length > 0 ? (
        <div>
          <p id="example-mints" className="faint">
            Try an example
          </p>
          <ul
            aria-labelledby="example-mints"
            className="mt-2 flex flex-wrap gap-2"
          >
            {examples.map((example) => (
              <li key={example.mint}>
                <a
                  href={`/t/${example.mint}`}
                  className="chip"
                  aria-label={`Open report for ${example.symbol}`}
                >
                  {example.symbol}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}
