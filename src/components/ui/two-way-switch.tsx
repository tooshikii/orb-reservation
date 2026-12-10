"use client";

/** Outlined pill with two halves; the chosen half is ink-filled. A radio group underneath. */
export function TwoWaySwitch<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="label mb-1.5">{legend}</legend>
      <div className="grid grid-cols-2 overflow-hidden rounded-pill line">
        {options.map((o) => (
          <label
            key={o.value}
            className={`tap flex min-h-12 cursor-pointer items-center justify-center has-focus-visible:outline-2 ${value === o.value ? "bg-ink text-paper" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
