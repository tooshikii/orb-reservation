import Link from "next/link";
import type { ReactNode } from "react";
import { FORWARD } from "./page-transition";

/** 60px row: bold title + muted sub-line, "›" right. Rules between rows. */
export function SettingsRow({
  href,
  title,
  sub,
}: {
  href: string;
  title: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <Link
      href={href}
      transitionTypes={FORWARD}
      className="tap flex min-h-button items-center justify-between gap-3 line-b py-2 no-underline hover:bg-surface"
    >
      <span className="flex flex-col">
        <b>{title}</b>
        {sub && <span className="text-small text-muted">{sub}</span>}
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  );
}
