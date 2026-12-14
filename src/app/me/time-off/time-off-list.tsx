"use client";

import { Fragment, useState } from "react";
import { usePendingWrites } from "@/components/staff/pending-writes";
import { SavingTag } from "@/components/staff/saving-tag";
import { timeOffLabel } from "@/lib/staff-format";
import { t } from "@/messages/en";
import { timeOffSchema } from "@/server/stylist/schemas";
import {
  addTimeOffAction,
  type BookingLine,
  removeTimeOffAction,
} from "../actions";
import { BookingLines } from "../booking-lines";
import { TimeOffForm, type TimeOffValues } from "./time-off-form";

export type TimeOffRow = {
  id: string;
  kind: "off" | "extra";
  span: string;
  note: string | null;
};

const NEW = "timeoff:new:";
const rowKey = (id: string) => `timeoff:${id}`;

const spanOf = (start: Date, end: Date) => {
  const l = timeOffLabel(start, end);
  return l.from === l.to ? l.from : `${l.from} – ${l.to}`;
};

/**
 * S5 "Coming up" and the add form (O2). A new item shows at the top at once with
 * "Saving…"; Remove takes the row away at once. Clashes come from the server's answer.
 */
export function TimeOffList({
  rows,
  today,
}: {
  rows: TimeOffRow[];
  today: string;
}) {
  const { write, pending, clearFailed } = usePendingWrites();
  // The last add: its result shows under its row (O2).
  const [added, setAdded] = useState<{
    id: string;
    clashes: BookingLine[];
  } | null>(null);
  const [n, setN] = useState(0);
  const c = t.me.timeOffPage;

  const adding = Object.entries(pending)
    .filter(([k]) => k.startsWith(NEW))
    .map(([k, v]) => ({ key: k, ...(v as Omit<TimeOffRow, "id">) }))
    .reverse();
  const shown = rows.filter((x) => pending[rowKey(x.id)] !== "removed");

  const add = (values: TimeOffValues) => {
    const parsed = timeOffSchema.safeParse(values);
    if (!parsed.success) return false;
    const x = parsed.data;
    setAdded(null);
    clearFailed();
    setN((i) => i + 1);
    write({
      key: `${NEW}${n}`,
      value: { kind: x.kind, span: spanOf(x.start, x.end), note: x.note },
      send: () => addTimeOffAction(values),
      rollback: t.optimistic.rollback(
        "add",
        x.kind === "off" ? c.offItem : c.extraItem,
      ),
      form: { href: "/me/time-off", values },
      onSuccess: setAdded,
    });
    return true;
  };

  const remove = (x: TimeOffRow) =>
    write({
      key: rowKey(x.id),
      value: "removed",
      send: () => removeTimeOffAction(x.id),
      rollback: t.optimistic.rollback(
        "remove",
        x.kind === "off" ? c.offItem : c.extraItem,
      ),
    });

  return (
    <>
      <section className="flex flex-col gap-2.5" aria-label={c.comingUp}>
        <h2 className="label m-0 font-normal">{c.comingUp}</h2>
        {adding.length === 0 && shown.length === 0 ? (
          <p className="m-0">{c.none}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0 line-t">
            {adding.map((x) => (
              <li
                key={x.key}
                className="-mx-page flex items-center justify-between gap-2 line-b bg-accent px-page py-2"
              >
                <Item row={x} />
                <SavingTag delayed={false} />
              </li>
            ))}
            {shown.map((x) => (
              <Fragment key={x.id}>
                <li className="flex items-center justify-between gap-2 line-b py-2">
                  <Item row={x} />
                  <button
                    type="button"
                    onClick={() => remove(x)}
                    aria-label={`${c.remove} ${x.span}`}
                    className="tap min-h-tap shrink-0 whitespace-nowrap rounded-pill line px-4 hover:bg-surface"
                  >
                    {c.remove}
                  </button>
                </li>
                {added?.id === x.id && (
                  <li className="line-b py-2">
                    <AddResult clashes={added.clashes} />
                  </li>
                )}
              </Fragment>
            ))}
          </ul>
        )}
        {added && !shown.some((x) => x.id === added.id) && (
          <AddResult clashes={added.clashes} />
        )}
      </section>
      <TimeOffForm today={today} onAdd={add} />
    </>
  );
}

/** Clash box (bookings inside the new time off) or "Added." */
function AddResult({ clashes }: { clashes: BookingLine[] }) {
  const c = t.me.timeOffPage;
  return clashes.length ? (
    <BookingLines title={c.clashTitle} hint={c.clashHint} items={clashes} />
  ) : (
    <output className="block">{c.added}</output>
  );
}

function Item({ row }: { row: Omit<TimeOffRow, "id"> }) {
  const c = t.me.timeOffPage;
  return (
    <span className="flex flex-col">
      <b>
        {row.kind === "off" ? c.offRow : c.extraRow} · {row.span}
      </b>
      {row.note && <span className="text-small text-muted">{row.note}</span>}
    </span>
  );
}
