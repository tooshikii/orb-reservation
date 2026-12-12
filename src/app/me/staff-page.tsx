import type { ReactNode } from "react";
import { Header } from "@/components/ui/header";
import { Page } from "@/components/ui/page";
import { t } from "@/messages/en";

/** Stylist screen shell: header with "Stylist" (or a section) label, back arrow under S1. */
export function StaffPage({
  children,
  back,
  label = t.me.label,
  accent,
}: {
  children: ReactNode;
  back?: string;
  label?: string;
  accent?: string;
}) {
  return (
    <Page accent={accent}>
      <Header back={back} right={label} />
      {children}
    </Page>
  );
}

/** Uppercase section heading. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5" aria-label={title}>
      <h2 className="label m-0 font-normal">{title}</h2>
      {children}
    </section>
  );
}
