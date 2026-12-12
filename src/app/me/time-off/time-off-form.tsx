"use client";

import { useActionState, useState } from "react";
import { PrimaryButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { TwoWaySwitch } from "@/components/ui/two-way-switch";
import { t } from "@/messages/en";
import { addTimeOffAction, type TimeOffState } from "../actions";
import { BookingLines } from "../booking-lines";

/** S5 add form: I'm off / Extra hours, dates, whole days or times, private note. */
export function TimeOffForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<TimeOffState, FormData>(
    addTimeOffAction,
    {},
  );
  const [kind, setKind] = useState<"off" | "extra">("off");
  const [whole, setWhole] = useState(true);
  const c = t.me.timeOffPage;
  const e = state.errors ?? {};
  const withTimes = kind === "extra" || !whole;

  return (
    <form
      key={state.added ?? 0}
      action={action}
      className="flex flex-col gap-4"
      noValidate
    >
      <TwoWaySwitch
        name="kind"
        legend={c.kind}
        value={kind}
        onChange={setKind}
        options={[
          { value: "off", label: c.off },
          { value: "extra", label: c.extra },
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <Field
          id="fromDate"
          name="fromDate"
          type="date"
          min={today}
          label={kind === "extra" ? c.day : c.from}
          error={e.fromDate}
        />
        {kind === "off" && (
          <Field
            id="toDate"
            name="toDate"
            type="date"
            min={today}
            label={c.to}
            error={e.toDate}
          />
        )}
      </div>
      {kind === "off" && (
        <Check
          name="wholeDays"
          checked={whole}
          onChange={(x) => setWhole(x.target.checked)}
        >
          {c.wholeDays}
        </Check>
      )}
      {withTimes && (
        <div className="grid grid-cols-2 gap-2">
          <Field
            id="fromTime"
            name="fromTime"
            type="time"
            step={900}
            label={c.fromTime}
            error={e.fromTime}
          />
          <Field
            id="toTime"
            name="toTime"
            type="time"
            step={900}
            label={c.toTime}
            error={e.toTime}
          />
        </div>
      )}
      <Field
        id="note"
        name="note"
        label={c.note}
        maxLength={200}
        error={e.note}
      />
      {(e.form || e.kind) && (
        <p role="alert" className="m-0">
          ! {e.form ?? e.kind}
        </p>
      )}
      <PrimaryButton disabled={pending}>{c.add}</PrimaryButton>
      {state.added && !state.clashes?.length && (
        <output className="block">{c.added}</output>
      )}
      {!!state.clashes?.length && (
        <BookingLines
          title={c.clashTitle}
          hint={c.clashHint}
          items={state.clashes}
        />
      )}
    </form>
  );
}
