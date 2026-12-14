"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useActionState, useState } from "react";
import {
  useFailedForm,
  useLeft,
  usePendingWrites,
} from "@/components/staff/pending-writes";
import { BottomBar, PrimaryButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/text-area";
import { fieldErrors } from "@/lib/field-errors";
import { t } from "@/messages/en";
import { serviceSchema } from "@/server/stylist/schemas";
import {
  type ServiceFormState,
  saveServiceAction,
  updateServiceAction,
} from "../actions";
import { serviceKey } from "./service-list";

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

const valuesOf = (f: FormData) => ({
  name: String(f.get("name") ?? ""),
  description: String(f.get("description") ?? ""),
  price: String(f.get("price") ?? ""),
  priceFrom: f.get("priceFrom") === "on",
  durationMin: String(f.get("durationMin") ?? ""),
  hasGap: f.get("hasGap") === "on",
  gapStartMin: String(f.get("gapStartMin") ?? ""),
  gapLengthMin: String(f.get("gapLengthMin") ?? ""),
  hidden: f.get("hidden") === "on",
});

/**
 * S3 new / edit a service, with the processing-gap bar.
 * Edit is optimistic (O1): checked here, then back to S2 at once while it saves.
 * If the save fails, this form reopens with what was typed. New stays server-confirmed.
 */
export function ServiceForm({ initial }: { initial: ServiceValues }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(
    saveServiceAction,
    {},
  );
  const { write, clearFailed } = usePendingWrites();
  const left = useLeft();
  const href = initial.id ? `/me/services/${initial.id}` : "";
  const failed = useFailedForm(href);
  const [local, setLocal] = useState<Record<string, string>>({});
  const v = {
    ...initial,
    ...(state.values as Partial<ServiceValues>),
    ...(failed?.values as Partial<ServiceValues> | undefined),
  };
  const e: Record<string, string | undefined> = {
    ...state.errors,
    ...failed?.fields,
    ...local,
  };
  const c = t.me.service;

  const saveEdit = (ev: FormEvent<HTMLFormElement>) => {
    const id = initial.id;
    if (!id) return;
    ev.preventDefault();
    const values = valuesOf(new FormData(ev.currentTarget));
    const parsed = serviceSchema.safeParse(values);
    if (!parsed.success) {
      setLocal(fieldErrors(parsed.error, c.errors, c.errors.generic));
      return;
    }
    const x = parsed.data;
    clearFailed();
    write({
      key: serviceKey(id),
      value: {
        name: x.name,
        priceCents: x.priceCents,
        priceFrom: x.priceFrom,
        durationMin: x.durationMin,
        gapLengthMin: x.gapLengthMin,
        hidden: x.hidden,
      },
      send: () => updateServiceAction(id, values),
      rollback: t.optimistic.rollback("save", x.name),
      form: { href, values },
      after: left(),
    });
    router.push("/me/services", { transitionTypes: ["nav-back"] });
  };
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
      onSubmit={saveEdit}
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
