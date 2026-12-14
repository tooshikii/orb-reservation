"use client";

import { type FormEvent, useEffect, useState } from "react";
import { usePendingWrites } from "@/components/staff/pending-writes";
import { SavingTag } from "@/components/staff/saving-tag";
import { BottomBar, PrimaryButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { TwoWaySwitch } from "@/components/ui/two-way-switch";
import { nextRange } from "@/lib/staff-format";
import { t } from "@/messages/en";
import { hoursSchema } from "@/server/stylist/schemas";
import { type BookingLine, saveHoursAction } from "../actions";
import { BookingLines } from "../booking-lines";

export type Range = {
  weekday: number;
  startTime: string;
  endTime: string;
  everyOtherWeek: boolean;
};
type Row = Range & { key: number };

const time =
  "min-h-tap min-w-0 flex-1 rounded-pill line bg-surface px-3 text-body";

/** S4: Mon to Sun, Off or ranges, "every other week" per range, Save. */
export function HoursForm({
  initial,
  startsWeek: initialWeek,
}: {
  initial: Range[];
  startsWeek: "this" | "next";
}) {
  const { write, pending } = usePendingWrites();
  const [outside, setOutside] = useState<BookingLine[] | null>(null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(0);
  const [rows, setRows] = useState<Row[]>(
    initial.map((r, key) => ({ ...r, key })),
  );
  const [nextKey, setNextKey] = useState(initial.length);
  const [startsWeek, setStartsWeek] = useState(initialWeek);
  const h = t.me.hoursPage;
  const update = (key: number, patch: Partial<Range>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = (weekday: number) => {
    const last = rows.filter((r) => r.weekday === weekday).at(-1);
    setRows((rs) => [
      ...rs,
      {
        key: nextKey,
        weekday,
        ...nextRange(last?.endTime),
        everyOtherWeek: false,
      },
    ]);
    setNextKey((k) => k + 1);
  };
  const payload = rows.map(({ key: _, ...r }) => r);

  // "Saved ✓" on the button for 2 s.
  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(0), 2000);
    return () => clearTimeout(id);
  }, [saved]);

  /** O3: the rows already show the new values; save in the background. */
  const save = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const input = { ranges: payload, startsWeek };
    const parsed = hoursSchema.safeParse(input);
    if (!parsed.success) {
      const key = parsed.error.issues[0]?.message as keyof typeof h.errors;
      setError(h.errors[key] ?? h.errors.generic);
      return;
    }
    setError(undefined);
    setOutside(null);
    setSaved((n) => n + 1);
    write({
      key: "hours",
      value: payload,
      send: () => saveHoursAction(input),
      rollback: t.optimistic.rollback("save", h.yourHours),
      onSuccess: (d) => setOutside(d.outside),
    });
  };

  return (
    <form onSubmit={save} className="flex flex-1 flex-col gap-4">
      <input type="hidden" name="ranges" value={JSON.stringify(payload)} />
      <input type="hidden" name="startsWeek" value={startsWeek} />
      <ul className="m-0 flex list-none flex-col p-0 line-t">
        {t.me.weekdaysLong.map((name, i) => {
          const weekday = i + 1;
          const day = rows.filter((r) => r.weekday === weekday);
          return (
            <li
              key={name}
              className="flex flex-col gap-2 line-b py-3"
              aria-label={name}
            >
              <div className="flex items-center justify-between">
                <b>{name}</b>
                {day.length === 0 && (
                  <span className="text-muted">{h.off}</span>
                )}
              </div>
              {day.map((r) => (
                <div key={r.key} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      step={900}
                      aria-label={`${name} ${h.from}`}
                      value={r.startTime}
                      onChange={(e) =>
                        update(r.key, { startTime: e.target.value })
                      }
                      className={time}
                    />
                    <span aria-hidden="true">–</span>
                    <input
                      type="time"
                      step={900}
                      aria-label={`${name} ${h.to}`}
                      value={r.endTime}
                      onChange={(e) =>
                        update(r.key, { endTime: e.target.value })
                      }
                      className={time}
                    />
                    <button
                      type="button"
                      aria-label={`${h.remove} ${name} ${r.startTime}`}
                      onClick={() =>
                        setRows((rs) => rs.filter((x) => x.key !== r.key))
                      }
                      className="tap flex size-tap shrink-0 items-center justify-center rounded-pill line hover:bg-surface"
                    >
                      ×
                    </button>
                  </div>
                  <Check
                    checked={r.everyOtherWeek}
                    onChange={(e) =>
                      update(r.key, { everyOtherWeek: e.target.checked })
                    }
                  >
                    {h.everyOther}
                  </Check>
                </div>
              ))}
              <button
                type="button"
                onClick={() => add(weekday)}
                aria-label={`${h.add} ${name}`}
                className="tap self-start min-h-tap text-small underline hover:text-muted"
              >
                {h.add}
              </button>
            </li>
          );
        })}
      </ul>
      {rows.some((r) => r.everyOtherWeek) && (
        <TwoWaySwitch
          name="startsWeekSwitch"
          legend={h.startsWeek}
          value={startsWeek}
          onChange={setStartsWeek}
          options={[
            { value: "this", label: h.thisWeek },
            { value: "next", label: h.nextWeek },
          ]}
        />
      )}
      {error && (
        <p role="alert" className="m-0">
          ! {error}
        </p>
      )}
      {outside &&
        (outside.length ? (
          <BookingLines
            title={t.me.outsideTitle}
            hint={t.me.outsideHint}
            items={outside}
          />
        ) : (
          <output className="block">{h.savedNone}</output>
        ))}
      {"hours" in pending && (
        <span className="self-end">
          <SavingTag />
        </span>
      )}
      <BottomBar>
        <PrimaryButton arrow={saved ? "" : undefined}>
          {saved ? t.optimistic.saved : h.save}
        </PrimaryButton>
      </BottomBar>
    </form>
  );
}
