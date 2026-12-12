import type { ReactNode } from "react";

/** Accent fill + ink outline. Booking summary on C2/C3, "You're booked" on C4. */
export function SummaryCard({
  children,
  action,
  big,
}: {
  children: ReactNode;
  action?: ReactNode;
  big?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-card line bg-accent ${big ? "flex-col items-start gap-3 px-5 py-6" : "px-[18px] py-[10px]"}`}
    >
      <div className="flex flex-col gap-0.5">{children}</div>
      {action}
    </div>
  );
}
