"use client";

import { type FormEvent, useState } from "react";
import { useFailedForm } from "@/components/staff/pending-writes";
import { PrimaryButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { TwoWaySwitch } from "@/components/ui/two-way-switch";
import { fieldErrors } from "@/lib/field-errors";
import { t } from "@/messages/en";
import { timeOffSchema } from "@/server/stylist/schemas";

export type TimeOffValues = {
  kind: string;
  fromDate: string;
  toDate: string;
  wholeDays: boolean;
  fromTime: string;
  toTime: string;
  note: string;
};

const valuesOf = (f: FormData): TimeOffValues => ({
  kind: String(f.get("kind") ?? "off"),
  fromDate: String(f.get("fromDate") ?? ""),
  toDate: String(f.get("toDate") ?? ""),
  wholeDays: f.get("wholeDays") === "on",
  fromTime: String(f.get("fromTime") ?? ""),
  toTime: String(f.get("toTime") ?? ""),
  note: String(f.get("note") ?? ""),
});

/**
 * S5 add form: I'm off / Extra hours, dates, whole days or times, private note.
 * Checked here, then added optimistically (`onAdd`). After a failed save it reopens
 * with what was typed.
 */
export function TimeOffForm({
  today,
  onAdd,
}: {
  today: string;
  onAdd: (values: TimeOffValues) => boolean;
}) {
  const failed = useFailedForm("/me/time-off");
  return (
    <Form
      key={failed ? JSON.stringify(failed.values) : "new"}
      today={today}
      onAdd={onAdd}
      initial={failed?.values as TimeOffValues | undefined}
      serverErrors={failed?.fields}
    />
  );
}

function Form({
  today,
  onAdd,
  initial,
  serverErrors,
}: {
  today: string;
  onAdd: (values: TimeOffValues) => boolean;
  initial?: TimeOffValues;
  serverErrors?: Record<string, string>;
}) {
  const [kind, setKind] = useState<"off" | "extra">(
    initial?.kind === "extra" ? "extra" : "off",
  );
  const [whole, setWhole] = useState(initial?.wholeDays ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reset, setReset] = useState(0);
  const c = t.me.timeOffPage;
  const e: Record<string, string | undefined> = { ...serverErrors, ...errors };
  const withTimes = kind === "extra" || !whole;
  const v = reset ? undefined : initial;

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const values = valuesOf(new FormData(ev.currentTarget));
    const parsed = timeOffSchema.safeParse({
      ...values,
      toDate: values.toDate || undefined,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, c.errors, c.errors.generic));
      return;
    }
    setErrors({});
    if (onAdd(values)) {
      ev.currentTarget.reset();
      setReset((n) => n + 1);
    }
  };

  return (
    <form
      key={reset}
      onSubmit={submit}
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
          defaultValue={v?.fromDate}
          type="date"
          min={today}
          label={kind === "extra" ? c.day : c.from}
          error={e.fromDate}
        />
        {kind === "off" && (
          <Field
            id="toDate"
            name="toDate"
            defaultValue={v?.toDate}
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
            defaultValue={v?.fromTime}
            type="time"
            step={900}
            label={c.fromTime}
            error={e.fromTime}
          />
          <Field
            id="toTime"
            name="toTime"
            defaultValue={v?.toTime}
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
        defaultValue={v?.note}
        label={c.note}
        maxLength={200}
        error={e.note}
      />
      {(e.form || e.kind) && (
        <p role="alert" className="m-0">
          ! {e.form ?? e.kind}
        </p>
      )}
      <PrimaryButton>{c.add}</PrimaryButton>
    </form>
  );
}
