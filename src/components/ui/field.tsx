import type { ComponentProps } from "react";

/** Uppercase label above a white 52px pill input. Error: "!" message below, in ink. */
export function Field({
  label,
  error,
  id,
  ...input
}: { label: string; error?: string; id: string } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-field rounded-pill line bg-surface px-[18px] text-[18px]"
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="m-0 text-small">
          ! {error}
        </p>
      )}
    </div>
  );
}
