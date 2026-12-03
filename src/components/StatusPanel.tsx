/**
 * @file Shared panel for a report that cannot be priced.
 */

import Link from "next/link";

/**
 * Shows a short explanation and a way back to search.
 *
 * @param props.title The status heading.
 * @param props.detail What the reader can do next.
 * @returns The panel.
 */
export function StatusPanel({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <section className="flex max-w-xl flex-col gap-4 rounded-card border border-border bg-raised p-5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="break-words">{detail}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent px-4 font-medium text-ink sm:w-fit"
      >
        Search another mint
      </Link>
    </section>
  );
}
