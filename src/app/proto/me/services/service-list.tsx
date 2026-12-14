"use client";

import { startTransition, useOptimistic, useState } from "react";
import { aboutTime, price } from "@/lib/format";
import { SavingTag } from "../../_components/rollback-toast";
import { api, read, rollback, toasts } from "../../_lib/stylist-db";

/** Pill switch: accent + knob right when on. Colour change only, no slide. */
function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`tap flex h-9 w-16 shrink-0 items-center rounded-pill line p-1 ${on ? "justify-end bg-accent" : "justify-start bg-surface"}`}
    >
      <span className="size-7 rounded-pill bg-ink" />
    </button>
  );
}

/** O1: toggle flips at once; "Saving…" only after 1 s; failure → rollback + toast. */
export function ServiceList() {
  const [confirmed, setConfirmed] = useState(read.services);
  const [list, setOptimistic] = useOptimistic(
    confirmed,
    (s, p: { id: string; hidden: boolean }) =>
      s.map((x) => (x.id === p.id ? { ...x, hidden: p.hidden } : x)),
  );

  function setHidden(id: string, name: string, hidden: boolean) {
    toasts.clear();
    startTransition(async () => {
      setOptimistic({ id, hidden });
      try {
        const rows = await api.setHidden(id, hidden);
        startTransition(() => setConfirmed(rows));
      } catch {
        rollback(
          `Couldn't ${hidden ? "hide" : "show"} ${name}. It's back as it was.`,
          () => setHidden(id, name, hidden),
        );
      }
    });
  }

  return (
    <>
      <ul className="m-0 flex list-none flex-col p-0">
        {list.map((s) => {
          const saving =
            confirmed.find((c) => c.id === s.id)?.hidden !== s.hidden;
          return (
            <li
              key={s.id}
              className="flex min-h-button items-center gap-3 line-b py-3"
            >
              <span className="flex flex-1 flex-col">
                <b>{s.name}</b>
                <span className="text-small text-muted">
                  {[
                    aboutTime(s.durationMin).replace("About ", ""),
                    s.gapLengthMin && `gap ${s.gapLengthMin} min`,
                    price(s.priceCents, s.priceFrom),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {saving && <SavingTag />}
              <span className="text-small text-muted">
                {s.hidden ? "Hidden" : "Shown"}
              </span>
              <Switch
                on={!s.hidden}
                label={`Show ${s.name}`}
                onChange={(on) => setHidden(s.id, s.name, !on)}
              />
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled
        className="min-h-field rounded-pill line px-5 text-muted"
      >
        + Add a service (not in prototype)
      </button>
    </>
  );
}
