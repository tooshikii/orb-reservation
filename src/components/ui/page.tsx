import type { ReactNode } from "react";

/** 390px-first page column with 20px side margins. Sets the stylist accent. Long words (handles, emails) wrap. */
export function Page({
  children,
  accent,
}: {
  children: ReactNode;
  accent?: string;
}) {
  return (
    <div
      data-accent={accent}
      className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-page pt-3 pb-6 wrap-anywhere"
    >
      {children}
    </div>
  );
}

export function Title({
  children,
  size = "l",
}: {
  children: ReactNode;
  size?: "xl" | "l";
}) {
  return (
    <h1
      className={`m-0 font-display leading-[1.05] ${size === "xl" ? "text-display-xl" : "text-display-l"}`}
    >
      {children}
    </h1>
  );
}
