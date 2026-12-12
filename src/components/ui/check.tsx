import type { ComponentProps, ReactNode } from "react";

/** Checkbox with its label, 44px tap height. */
export function Check({
  children,
  ...input
}: { children: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className="flex min-h-tap cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-ink"
        {...input}
      />
      <span>{children}</span>
    </label>
  );
}
