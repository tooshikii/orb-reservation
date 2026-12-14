"use client";

import { useState } from "react";
import {
  LATENCIES,
  type Settings,
  settings,
  useSettings,
} from "../_lib/settings";

/** Row of small pills; the chosen one is ink-filled. */
function Choice<T extends string | number | boolean>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
      <legend className="label mb-1 text-[11px]">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`tap min-h-8 rounded-pill line px-2.5 text-label ${o.value === value ? "bg-ink text-paper" : "bg-surface hover:bg-paper"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const abc = ["A", "B", "C"].map((v) => ({ value: v, label: v })) as {
  value: "A" | "B" | "C";
  label: string;
}[];
const loaders = ["A", "B", "C", "D", "E", "F", "G"].map((v) => ({
  value: v,
  label: v,
})) as { value: Settings["loader"]; label: string }[];
const onOff = [
  { value: true, label: "On" },
  { value: false, label: "Off" },
];

/** Fixed, collapsible panel (top right) on every /proto page. Choices persist in localStorage. */
export function ControlPanel() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<Settings>) => settings.set(patch);
  return (
    <div
      style={{ viewTransitionName: "proto-panel" }}
      className="fixed top-12 right-1 z-50 flex max-w-[300px] flex-col items-end gap-2 text-small"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="tap min-h-8 rounded-pill line bg-surface px-2.5 text-[11px] hover:bg-paper"
      >
        {open
          ? "Close ✕"
          : `⚙ ${s.latency}ms ${s.loader}/${s.transition}${s.fail ? " fail" : ""}`}
      </button>
      {open && (
        <div className="flex flex-col gap-3 rounded-card line bg-surface p-4 shadow-lg">
          <Choice
            legend="Fake latency (ms)"
            value={s.latency}
            options={LATENCIES.map((v) => ({ value: v, label: String(v) }))}
            onChange={(latency) => set({ latency })}
          />
          <Choice
            legend="Force next save to fail"
            value={s.fail}
            options={onOff}
            onChange={(fail) => set({ fail })}
          />
          <Choice
            legend="Reduced motion"
            value={s.reducedMotion}
            options={[
              { value: "system", label: "Follow system" },
              { value: "on", label: "Force on" },
            ]}
            onChange={(reducedMotion) => set({ reducedMotion })}
          />
          <Choice
            legend="Loader"
            value={s.loader}
            options={loaders}
            onChange={(loader) => set({ loader })}
          />
          <Choice
            legend="Transition"
            value={s.transition}
            options={abc}
            onChange={(transition) => set({ transition })}
          />
          <Choice
            legend="Shared card morph"
            value={s.morph}
            options={onOff}
            onChange={(morph) => set({ morph })}
          />
          <p className="m-0 text-label text-muted">
            Loader: A spin · B fill · C one globe · D draw · E word draw · F
            word hop · G word rise. Transition: A slide · B fade · C none. Fail
            resets after one failed save.
          </p>
        </div>
      )}
    </div>
  );
}
