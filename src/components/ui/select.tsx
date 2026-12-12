import type { ComponentProps } from "react";

/** Uppercase label above a white 52px pill select. */
export function Select({
  label,
  error,
  id,
  children,
  ...props
}: { label: string; error?: string; id: string } & ComponentProps<"select">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        className="min-h-field rounded-pill line bg-surface px-[18px] text-body"
        {...props}
      >
        {children}
      </select>
      {error && <p className="m-0 text-small">! {error}</p>}
    </div>
  );
}
