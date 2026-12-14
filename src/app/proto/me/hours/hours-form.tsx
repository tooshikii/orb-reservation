"use client";

import { startTransition, useOptimistic, useRef, useState } from "react";
import { BottomBar, PrimaryButton } from "@/components/ui/button";
import { dateLabel } from "@/lib/format";
import { SavingTag } from "../../_components/rollback-toast";
import {
  api,
  type Clash,
  type Hours,
  read,
  rollback,
  toasts,
} from "../../_lib/stylist-db";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const time =
  "min-h-tap w-[100px] min-w-0 rounded-pill line bg-surface px-2 text-small disabled:line-dashed disabled:text-muted";
const same = (a: Hours[], b: Hours[]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** O3: rows keep the new values, button "Saved ✓" for 2 s; failure puts back the last saved hours + toast. */
export function HoursForm() {
  const [confirmed, setConfirmed] = useState(read.hours);
  const [saved, setSaved] = useOptimistic(confirmed);
  const [draft, setDraft] = useState(confirmed);
  const [outside, setOutside] = useState<Clash[]>([]);
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saving = !same(saved, confirmed);

  const edit = (weekday: number, patch: Partial<Hours>) =>
    setDraft((d) =>
      d.map((h) => (h.weekday === weekday ? { ...h, ...patch } : h)),
    );

  function save(values: Hours[]) {
    toasts.clear();
    setDraft(values);
    setFlash(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlash(false), 2000);
    startTransition(async () => {
      setSaved(values);
      try {
        const r = await api.saveHours(values);
        startTransition(() => {
          setConfirmed(r.hours);
          setOutside(r.outside);
        });
      } catch {
        clearTimeout(timer.current);
        setFlash(false);
        setDraft(read.hours());
        rollback(
          "Couldn't save your working hours. They're back as they were.",
          () => save(values),
        );
      }
    });
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(draft);
      }}
    >
      <ul className="m-0 flex list-none flex-col p-0">
        {draft.map((h) => (
          <li
            key={h.weekday}
            className="flex min-h-button items-center gap-2 line-b py-2"
          >
            <b className="w-10 shrink-0">{DAYS[h.weekday - 1]}</b>
            <label className="flex min-h-tap flex-1 items-center gap-1.5 text-small">
              <input
                type="checkbox"
                checked={h.off}
                onChange={(e) => edit(h.weekday, { off: e.target.checked })}
                className="size-5 accent-ink"
              />
              Off
            </label>
            <input
              type="time"
              step={900}
              aria-label={`${DAYS[h.weekday - 1]} from`}
              value={h.start}
              disabled={h.off}
              onChange={(e) => edit(h.weekday, { start: e.target.value })}
              className={time}
            />
            <span aria-hidden="true">–</span>
            <input
              type="time"
              step={900}
              aria-label={`${DAYS[h.weekday - 1]} to`}
              value={h.end}
              disabled={h.off}
              onChange={(e) => edit(h.weekday, { end: e.target.value })}
              className={time}
            />
          </li>
        ))}
      </ul>
      <p className="m-0 text-label text-muted">
        Tip: make Thu or Fri end at 12:00 to see bookings outside the hours.
      </p>
      {outside.length > 0 && !saving && (
        <div className="flex flex-col gap-1 rounded-card line bg-surface px-[18px] py-3.5">
          <b>
            ! {outside.length}{" "}
            {outside.length === 1 ? "booking is" : "bookings are"} now outside
            your hours
          </b>
          {outside.map((c) => {
            const [d, t] = c.when.split(" ");
            return (
              <span key={c.when}>
                {dateLabel(d)} {t} · {c.who}
              </span>
            );
          })}
          <span className="text-small text-muted">
            They stay booked. Message these clients to move them.
          </span>
        </div>
      )}
      <BottomBar>
        {saving && (
          <span className="self-end">
            <SavingTag />
          </span>
        )}
        <PrimaryButton arrow={flash ? "" : "→"}>
          {flash ? "Saved ✓" : "Save"}
        </PrimaryButton>
      </BottomBar>
    </form>
  );
}
