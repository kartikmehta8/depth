/**
 * @file Shared panel for a report that cannot be shown.
 */

import Link from "next/link";

/**
 * Shows a short explanation and one next step.
 *
 * @param props.title The status heading.
 * @param props.detail What happened, when it is not already the title.
 * @param props.action The primary link. Defaults to search.
 * @param props.alert When true, the panel is an assertive alert.
 * @returns The panel.
 */
export function StatusPanel({
  title,
  detail,
  action = { href: "/", label: "Search another mint" },
  alert = false,
}: {
  title: string;
  detail?: string;
  action?: { href: string; label: string };
  alert?: boolean;
}) {
  return (
    <section className="surface stack" role={alert ? "alert" : undefined}>
      <h1 className="page-title">{title}</h1>
      {detail === undefined ? null : <p className="break-words">{detail}</p>}
      <Link className="btn-primary" href={action.href}>
        {action.label}
      </Link>
    </section>
  );
}
