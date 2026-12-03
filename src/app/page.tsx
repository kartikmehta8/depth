/**
 * @file Placeholder home page. The report UI replaces this later.
 */

/**
 * Renders the temporary landing line so the app has a route to boot.
 *
 * @returns The placeholder home page.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-full max-w-3xl flex-col gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Depth</h1>
      <p className="text-lg">
        Exit cost and manipulation cost for long-tail Solana tokens.
      </p>
    </main>
  );
}
