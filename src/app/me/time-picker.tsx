"use client";

import { useEffect, useState } from "react";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { t } from "@/messages/en";
import { type SlotList, slotsAction } from "./actions";

/**
 * S6 / move: day, free start chips (`startsAt`), or "squeeze in" with any time (`squeezeTime`).
 * Free times load from the server whenever the service or day changes.
 */
export function TimePicker({
  serviceId,
  initialDate,
  excludeBookingId,
  error,
  squeezeRequest = 0,
}: {
  serviceId: string;
  initialDate: string;
  excludeBookingId?: string;
  error?: string;
  /** Bump to switch "squeeze in" on from outside (S6 slot-taken box). */
  squeezeRequest?: number;
}) {
  const [date, setDate] = useState(initialDate);
  const [list, setList] = useState<SlotList | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [squeeze, setSqueeze] = useState(false);
  const a = t.me.add;

  useEffect(() => {
    if (squeezeRequest > 0) setSqueeze(true);
  }, [squeezeRequest]);

  useEffect(() => {
    let live = true;
    setList(null);
    setChosen(null);
    if (serviceId && date)
      slotsAction({ serviceId, date, excludeBookingId }).then(
        (x) => live && setList(x),
      );
    return () => {
      live = false;
    };
  }, [serviceId, date, excludeBookingId]);

  return (
    <div className="flex flex-col gap-3">
      <Field
        id="date"
        name="date"
        type="date"
        label={a.day}
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      {!squeeze && (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="label mb-1.5">{a.time}</legend>
          {!list ? (
            <p className="m-0 text-small text-muted">{a.loading}</p>
          ) : list.slots.length === 0 ? (
            <p className="m-0">{a.noTimes}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {list.slots.map((s) => {
                const on = s.iso === chosen;
                return (
                  <label
                    key={s.iso}
                    className={`tap flex h-slot cursor-pointer items-center justify-center rounded-pill line has-focus-visible:outline-2 ${on ? "bg-accent font-bold" : "hover:bg-surface"}`}
                  >
                    <input
                      type="radio"
                      name="startsAt"
                      value={s.iso}
                      checked={on}
                      onChange={() => setChosen(s.iso)}
                      className="sr-only"
                    />
                    {on && "✓ "}
                    {s.label}
                  </label>
                );
              })}
            </div>
          )}
          <p className="m-0 text-label text-muted">{t.common.berlinTime}</p>
        </fieldset>
      )}
      <Check
        name="squeeze"
        checked={squeeze}
        onChange={(e) => setSqueeze(e.target.checked)}
      >
        {a.squeeze}
      </Check>
      {squeeze && (
        <>
          <Field
            id="squeezeTime"
            name="squeezeTime"
            type="time"
            step={300}
            label={a.squeezeTime}
          />
          <p className="-mt-2 m-0 text-label text-muted">{a.squeezeHint}</p>
        </>
      )}
      {error && (
        <p role="alert" className="m-0">
          ! {error}
        </p>
      )}
    </div>
  );
}
