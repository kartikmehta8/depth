/**
 * @file One cell of the divided cost strip.
 */

/**
 * Shows a single report figure with its label.
 *
 * @param props.label The name of the figure.
 * @param props.value The formatted figure, without its unit suffix.
 * @param props.unit A short suffix such as % or USD.
 * @returns The cell.
 */
export function StatTile({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="kpi-cell">
      <dt>{label}</dt>
      <dd>
        <span className="kpi-value">{value}</span>
        {unit === undefined ? null : <span className="kpi-unit">{unit}</span>}
      </dd>
    </div>
  );
}
