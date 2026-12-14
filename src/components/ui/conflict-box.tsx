import type { ReactNode, Ref } from "react";
import { t } from "@/messages/en";

/** "Someone just took this time" box (C3, S6). Takes focus from its caller. */
export function ConflictBox({
  ref,
  children,
}: {
  ref: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="flex flex-col gap-1 rounded-card line bg-surface px-5 py-3"
    >
      <b>! {t.errors.conflict}</b>
      {children}
    </div>
  );
}
