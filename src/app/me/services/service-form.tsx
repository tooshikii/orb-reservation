"use client";

import { useActionState, useState } from "react";
import { BottomBar, PrimaryButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/text-area";
import { t } from "@/messages/en";
import { type ServiceFormState, saveServiceAction } from "../actions";

export type ServiceValues = {
  id?: string;
  name: string;
  description: string;
  price: string;
  priceFrom: boolean;
  durationMin: string;
  hasGap: boolean;
  gapStartMin: string;
  gapLengthMin: string;
  hidden: boolean;
};

/** S3 edit a service, with the processing-gap bar. */
export function ServiceForm({ initial }: { initial: ServiceValues }) {
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(
    saveServiceAction,
    {},
  );
  const v = { ...initial, ...(state.values as Partial<ServiceValues>) };
  const e = state.errors ?? {};
  const c = t.me.service;
  const [duration, setDuration] = useState(v.durationMin);
  const [hasGap, setHasGap] = useState(v.hasGap);
  const [gapStart, setGapStart] = useState(v.gapStartMin);
  const [gapLength, setGapLength] = useState(v.gapLengthMin);
  const total = Number(duration) || 0;
  const gs = Number(gapStart) || 0;
  const gl = Number(gapLength) || 0;
  const showBar = hasGap && total > 0 && gs > 0 && gl > 0 && gs + gl < total;

  return (
    <form
      action={action}
      className="flex flex-1 flex-col gap-[18px]"
      noValidate
    >
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <Field
        id="name"
        name="name"
        label={c.name}
        defaultValue={v.name}
        error={e.name}
        required
      />
      <TextArea
        id="description"
        name="description"
        label={c.description}
        maxLength={500}
        defaultValue={v.description}
        error={e.description}
      />
      <Field
        id="price"
        name="price"
        label={c.price}
        inputMode="decimal"
        defaultValue={v.price}
        error={e.price}
      />
      <Check name="priceFrom" defaultChecked={v.priceFrom}>
        {c.priceFrom}
      </Check>
      <Field
        id="durationMin"
        name="durationMin"
        label={c.duration}
        inputMode="numeric"
        value={duration}
        onChange={(x) => setDuration(x.target.value)}
        error={e.durationMin}
      />
      <Check
        name="hasGap"
        checked={hasGap}
        onChange={(x) => setHasGap(x.target.checked)}
      >
        {c.hasGap}
      </Check>
      {hasGap && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field
              id="gapStartMin"
              name="gapStartMin"
              label={c.gapStart}
              inputMode="numeric"
              value={gapStart}
              onChange={(x) => setGapStart(x.target.value)}
              error={e.gapStartMin}
            />
            <Field
              id="gapLengthMin"
              name="gapLengthMin"
              label={c.gapLength}
              inputMode="numeric"
              value={gapLength}
              onChange={(x) => setGapLength(x.target.value)}
              error={e.gapLengthMin}
            />
          </div>
          {showBar && (
            <>
              <div
                className="flex h-tap overflow-hidden rounded-pill line text-label"
                aria-hidden="true"
              >
                <span
                  className="flex items-center justify-center bg-accent"
                  style={{ flexGrow: gs }}
                >
                  {c.withClient}
                </span>
                <span
                  className="flex items-center justify-center line-dashed"
                  style={{ flexGrow: gl }}
                >
                  {c.break}
                </span>
                <span
                  className="flex items-center justify-center bg-accent"
                  style={{ flexGrow: total - gs - gl }}
                >
                  {c.withClient}
                </span>
              </div>
              <p className="m-0 text-small">{c.gapExample(gs, gl)}</p>
            </>
          )}
        </>
      )}
      <Check name="hidden" defaultChecked={v.hidden}>
        {c.hidden}
      </Check>
      {e.form && (
        <p role="alert" className="m-0">
          ! {e.form}
        </p>
      )}
      <BottomBar>
        <PrimaryButton disabled={pending}>{c.save}</PrimaryButton>
      </BottomBar>
    </form>
  );
}
