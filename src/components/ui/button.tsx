import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Ink pill classes. A pending button stays ink (L3); only "not allowed yet" greys out. */
export const primaryClass = (pending = false) =>
  `tap flex min-h-button w-full items-center justify-between rounded-pill bg-ink px-6 font-display text-display-s text-paper no-underline hover:bg-muted ${pending ? "disabled:bg-ink" : "disabled:bg-muted"}`;
const primary = primaryClass();
export const secondary =
  "tap flex min-h-field items-center justify-center rounded-pill line px-5 text-body no-underline hover:bg-surface";

/** A lone arrow or plus is decoration; a word like "Next →" must be read out. */
export const isSymbol = (n: ReactNode) =>
  typeof n === "string" && /^[→+]$/.test(n.trim());

type Content = { children: ReactNode; arrow?: ReactNode };

/** Ink pill, Unbounded 18, 60px. One per screen. Text left, arrow right. */
export function PrimaryButton({
  children,
  arrow = "→",
  ...props
}: Content & ComponentProps<"button">) {
  return (
    <button type="submit" className={primary} {...props}>
      <span>{children}</span>
      <span aria-hidden={isSymbol(arrow) || undefined}>{arrow}</span>
    </button>
  );
}

export function PrimaryLink({
  children,
  arrow = "→",
  ...props
}: Content & ComponentProps<typeof Link>) {
  return (
    <Link className={primary} {...props}>
      <span>{children}</span>
      <span aria-hidden={isSymbol(arrow) || undefined}>{arrow}</span>
    </Link>
  );
}

/** 1.5px ink outline, 52px, mono 16. */
export function SecondaryButton({
  className = "",
  ...props
}: ComponentProps<"button">) {
  return (
    <button type="button" className={`${secondary} ${className}`} {...props} />
  );
}

export function SecondaryLink({
  className = "",
  ...props
}: ComponentProps<typeof Link>) {
  return <Link className={`${secondary} ${className}`} {...props} />;
}

/** Underlined link with a 44px tap height. */
export function TextLink({ className = "", ...props }: ComponentProps<"a">) {
  return (
    <a
      className={`tap inline-flex min-h-tap items-center underline hover:text-muted ${className}`}
      {...props}
    />
  );
}

/** Primary action pinned 28px from the bottom on booking steps. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-bottom-bar
      className="sticky bottom-0 -mx-page mt-auto flex flex-col gap-2 bg-paper px-page pt-3 pb-7"
    >
      {children}
    </div>
  );
}
