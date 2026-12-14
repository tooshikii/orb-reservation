"use client";

import { startTransition, useOptimistic, useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { dateLabel } from "@/lib/format";
import { SavingTag } from "../../_components/rollback-toast";
import { dayFromToday } from "../../_lib/fake-data";
import {
  api,
  type Clash,
  read,
  rollback,
  type TimeOff,
  toasts,
} from "../../_lib/stylist-db";

type Row = TimeOff & { saving?: boolean };
type Action = { type: "add"; row: Row } | { type: "remove"; id: string };

const range = (r: TimeOff) =>
  r.from === r.to
    ? `${dateLabel(r.from)}`
    : `${dateLabel(r.from)} – ${dateLabel(r.to)}`;

const when = (c: Clash) => {
  const [d, t] = c.when.split(" ");
  return `${dateLabel(d)} ${t}`;
};

/** O2: new item at the top (accent, "Saving…" from the start); remove disappears at once. */
export function TimeOffList() {
  const [confirmed, setConfirmed] = useState(read.timeOff);
  const [clashes, setClashes] = useState<Record<string, Clash[]>>({});
  const [list, apply] = useOptimistic<Row[], Action>(confirmed, (s, a) =>
    a.type === "add" ? [a.row, ...s] : s.filter((x) => x.id !== a.id),
  );
  const [form, setForm] = useState<{ from: string; to: string } | null>(null);

  function add(from: string, to: string) {
    toasts.clear();
    setForm(null);
    startTransition(async () => {
      apply({
        type: "add",
        row: { id: `tmp-${Date.now()}`, from, to, saving: true },
      });
      try {
        const { row, clashes: found } = await api.addTimeOff(from, to);
        startTransition(() => {
          setConfirmed(read.timeOff());
          setClashes((c) => ({ ...c, [row.id]: found }));
        });
      } catch {
        // Reopen the form with what was typed, so nothing is lost.
        setForm({ from, to });
        rollback("Couldn't add your time off. It's back as it was.", () =>
          add(from, to),
        );
      }
    });
  }

  function remove(row: TimeOff) {
    toasts.clear();
    startTransition(async () => {
      apply({ type: "remove", id: row.id });
      try {
        await api.removeTimeOff(row.id);
        startTransition(() => setConfirmed(read.timeOff()));
      } catch {
        rollback(
          `Couldn't remove time off on ${range(row)}. It's back as it was.`,
          () => remove(row),
        );
      }
    });
  }

  return (
    <>
      <h2 className="label m-0 font-normal">Coming up</h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {list.length === 0 && <li className="text-muted">Nothing planned.</li>}
        {list.map((r) => (
          <li key={r.id} className="flex flex-col gap-3">
            <div
              className={
                r.saving
                  ? "flex items-center justify-between gap-3 rounded-card line bg-accent px-[18px] py-3"
                  : "flex items-center justify-between gap-3 line-b py-2"
              }
            >
              <span className="flex flex-col">
                <b>I'm off · {range(r)}</b>
                <span className="text-small">
                  {r.from === r.to ? "Whole day" : "Whole days"}
                </span>
              </span>
              {r.saving ? (
                <SavingTag delayed={false} />
              ) : (
                <button
                  type="button"
                  onClick={() => remove(r)}
                  className="tap min-h-tap text-small underline hover:text-muted"
                >
                  Remove
                </button>
              )}
            </div>
            {(clashes[r.id]?.length ?? 0) > 0 && (
              <div className="flex flex-col gap-1 rounded-card line bg-surface px-[18px] py-3.5">
                <b>
                  ! {clashes[r.id].length}{" "}
                  {clashes[r.id].length === 1 ? "booking is" : "bookings are"}{" "}
                  in this time
                </b>
                {clashes[r.id].map((c) => (
                  <span key={c.when}>
                    {when(c)} · {c.who}
                  </span>
                ))}
                <span className="text-small text-muted">
                  They stay booked. Message these clients to move them.
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>

      {form ? (
        <form
          className="flex flex-col gap-3 rounded-card line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.from)
              add(form.from, form.to < form.from ? form.from : form.to);
          }}
        >
          <Field
            id="from"
            label="From"
            type="date"
            value={form.from}
            onChange={(e) => setForm({ ...form, from: e.target.value })}
          />
          <Field
            id="to"
            label="To"
            type="date"
            value={form.to}
            onChange={(e) => setForm({ ...form, to: e.target.value })}
          />
          <p className="m-0 text-label text-muted">
            Tip: {dateLabel(dayFromToday(3))} and {dateLabel(dayFromToday(4))}{" "}
            have bookings, to see the clash box.
          </p>
          <PrimaryButton>Add time off</PrimaryButton>
          <SecondaryButton onClick={() => setForm(null)}>
            Cancel
          </SecondaryButton>
        </form>
      ) : (
        <SecondaryButton
          onClick={() =>
            setForm({ from: dayFromToday(2), to: dayFromToday(5) })
          }
        >
          + Add time off
        </SecondaryButton>
      )}
    </>
  );
}
