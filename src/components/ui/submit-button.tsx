"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { isSymbol, primaryClass, secondary } from "./button";
import { OrbLoader } from "./orb-loader";

/**
 * L3 submit for server-confirmed actions. Disabled at once while the form is pending;
 * after 300 ms the label becomes `pendingLabel` and the arrow an inline loader.
 * Label and verb share one grid cell, so the button keeps its width.
 */
export function SubmitButton({
  children,
  pendingLabel,
  arrow = "→",
  look = "primary",
  pending: forced,
  disabled,
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "type"> & {
  children: ReactNode;
  pendingLabel: string;
  arrow?: ReactNode;
  look?: "primary" | "secondary";
  /** Override the form status (tests, or a pending state from elsewhere). */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = forced ?? status.pending;
  const cell = "[grid-area:1/1]";
  const label = (
    <span className="grid">
      <span className={pending ? `${cell} before-300` : cell}>{children}</span>
      {pending && <span className={`${cell} after-300`}>{pendingLabel}</span>}
    </span>
  );
  if (look === "secondary")
    return (
      <button
        type="submit"
        disabled={disabled || pending}
        className={`${secondary} ${className}`}
        {...props}
      >
        {label}
      </button>
    );
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`${primaryClass(pending)} ${className}`}
      {...props}
    >
      {label}
      <span className="grid justify-items-end">
        <span
          aria-hidden={isSymbol(arrow) || undefined}
          className={pending ? `${cell} before-300` : cell}
        >
          {arrow}
        </span>
        {pending && (
          <span className={`${cell} after-300`}>
            <OrbLoader size="inline" label={pendingLabel} hideLabel />
          </span>
        )}
      </span>
    </button>
  );
}

/** L4: secondary link beside a pending primary. Disabled, opacity .4. Must sit in the form. */
export function PendingSecondaryLink({
  className = "",
  ...props
}: ComponentProps<typeof Link>) {
  const { pending } = useFormStatus();
  return (
    <Link
      aria-disabled={pending || undefined}
      tabIndex={pending ? -1 : undefined}
      className={`${secondary} ${pending ? "pointer-events-none opacity-40" : ""} ${className}`}
      {...props}
    />
  );
}

/** Form fields read-only while the form is pending (L3). */
export function PendingFieldset({
  className = "",
  ...props
}: ComponentProps<"fieldset">) {
  const { pending } = useFormStatus();
  return (
    <fieldset
      disabled={pending}
      className={`m-0 min-w-0 border-0 p-0 ${className}`}
      {...props}
    />
  );
}
