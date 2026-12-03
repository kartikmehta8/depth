/**
 * @file One labeled number on the report.
 */

/**
 * Shows a single report figure with its label.
 *
 * @param props.label The name of the figure.
 * @param props.value The formatted figure.
 * @param props.detail Optional context under the value.
 * @returns The tile.
 */
export function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <section className="rounded-card border border-border bg-raised p-4">
      <h2 className="text-sm text-muted">{label}</h2>
      <p className="mt-2 font-mono text-2xl font-medium">{value}</p>
      {detail === undefined ? null : (
        <p className="mt-1 text-sm text-muted">{detail}</p>
      )}
    </section>
  );
}
