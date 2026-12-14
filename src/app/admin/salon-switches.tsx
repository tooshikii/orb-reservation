"use client";

import { type FormEvent, useState } from "react";
import { usePendingWrites } from "@/components/staff/pending-writes";
import { SavingTag } from "@/components/staff/saving-tag";
import { SecondaryButton } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { dateLabel } from "@/lib/format";
import { t } from "@/messages/en";
import {
  addClosedDateAction,
  removeClosedDateAction,
  setApprovalAction,
} from "./actions";

const CLOSED = "closed-days";

/** A1 closed days (O5): add and remove change the list at once. */
export function ClosedDays({
  dates,
  today,
}: {
  dates: string[];
  today: string;
}) {
  const { write, pending } = usePendingWrites();
  const [error, setError] = useState<string>();
  const a = t.admin;
  const shown = (pending[CLOSED] as string[] | undefined) ?? dates;

  const change = (
    next: string[],
    send: () => ReturnType<typeof setApprovalAction>,
    verb: string,
    d: string,
  ) =>
    write({
      key: CLOSED,
      value: next,
      send,
      rollback: t.optimistic.rollback(verb, dateLabel(d)),
    });

  const add = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = String(new FormData(ev.currentTarget).get("date") ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setError(a.errors.date);
      return;
    }
    setError(undefined);
    ev.currentTarget.reset();
    change(
      [...new Set([...shown, d])].sort(),
      () => addClosedDateAction(d),
      "add",
      d,
    );
  };

  return (
    <>
      {CLOSED in pending && (
        <span className="self-end">
          <SavingTag />
        </span>
      )}
      {shown.length === 0 ? (
        <p className="m-0">{a.noClosed}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((d) => (
            <li
              key={d}
              className="flex items-center justify-between line-b py-1"
            >
              <span>{dateLabel(d)}</span>
              <button
                type="button"
                aria-label={a.removeClosed(dateLabel(d))}
                onClick={() =>
                  change(
                    shown.filter((x) => x !== d),
                    () => removeClosedDateAction(d),
                    "remove",
                    d,
                  )
                }
                className="tap flex size-tap items-center justify-center rounded-pill line hover:bg-surface"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex items-end gap-2" noValidate>
        <div className="flex-1">
          <Field
            id="closed-date"
            name="date"
            type="date"
            min={today}
            label={t.me.timeOffPage.day}
            error={error}
            required
          />
        </div>
        <SecondaryButton type="submit">{a.addClosed}</SecondaryButton>
      </form>
    </>
  );
}

/** A1 approval switch (O5, OPEN OQ-01): flips at once. */
export function ApprovalSwitch({ on: confirmed }: { on: boolean }) {
  const { write, pending } = usePendingWrites();
  const a = t.admin;
  const on = (pending.approval as boolean | undefined) ?? confirmed;
  return (
    <>
      <p className="m-0 flex items-center justify-between gap-2">
        {on ? a.approvalOn : a.approvalOff}
        {"approval" in pending && <SavingTag />}
      </p>
      <SecondaryButton
        className="w-full"
        aria-pressed={on}
        onClick={() =>
          write({
            key: "approval",
            value: !on,
            send: () => setApprovalAction(!on),
            rollback: t.optimistic.rollback(
              on ? "turn off" : "turn on",
              a.approvalItem,
            ),
          })
        }
      >
        {on ? a.turnOff : a.turnOn}
      </SecondaryButton>
    </>
  );
}
