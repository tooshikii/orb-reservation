import type { ComponentProps } from "react";

/** Uppercase label above a white rounded text area. Error: "!" message below. */
export function TextArea({
  label,
  error,
  id,
  ...props
}: { label: string; error?: string; id: string } & ComponentProps<"textarea">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="rounded-card line bg-surface p-4"
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="m-0 text-small">
          ! {error}
        </p>
      )}
    </div>
  );
}
