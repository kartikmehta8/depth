/**
 * @file Mint search. Invalid addresses stay on the page.
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { MAX_MINT_INPUT_LENGTH, isSolanaMint } from "@/lib/mint";

import type { ExampleMint } from "@/lib/example-mints";
import type { ChangeEvent, FormEvent } from "react";

/**
 * Opens a report for a valid mint and explains a bad one in place.
 * Example chips are links, so they work with JavaScript off.
 *
 * @param props.examples The JUP, BONK, WIF, and JTO chips.
 * @returns The search form and the example chips.
 */
export function SearchForm({ examples }: { examples: readonly ExampleMint[] }) {
  const router = useRouter();
  const [mint, setMint] = useState("");
  const [error, setError] = useState<string | null>(null);

  /**
   * Trims the mint, then opens the report or shows the inline error.
   *
   * @param event The form submit event.
   */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = mint.trim();
    if (!isSolanaMint(trimmed)) {
      setError(
        trimmed.length === 0
          ? "Enter a mint address."
          : "Enter a Solana mint address.",
      );
      return;
    }
    setError(null);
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
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="mint" className="font-medium">
          Mint
        </label>
        <input
          id="mint"
          name="mint"
          value={mint}
          maxLength={MAX_MINT_INPUT_LENGTH}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={error === null ? undefined : "mint-error"}
          onChange={onMintChange}
          className="min-h-11 w-full rounded-control border border-border bg-raised px-3 font-mono text-base"
          placeholder="Solana mint address"
        />
        {error === null ? null : (
          <p id="mint-error" role="alert" className="text-avoid">
            {error}
          </p>
        )}
      </div>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent px-4 font-medium text-ink sm:w-fit"
      >
        Open report
      </button>
      <div>
        <p id="example-mints" className="text-sm text-muted">
          Examples
        </p>
        <ul
          aria-labelledby="example-mints"
          className="mt-2 flex flex-wrap gap-2"
        >
          {examples.map((example) => (
            <li key={example.mint}>
              <a
                href={`/t/${example.mint}`}
                className="inline-flex min-h-11 items-center rounded-control border border-border px-3 font-mono"
              >
                {example.symbol}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <noscript>
        <p>JavaScript is off. Use an example chip, or open /t/ and the mint.</p>
      </noscript>
    </form>
  );
}
