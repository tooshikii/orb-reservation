"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { BottomBar } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/messages/en";
import { addBookingAction, type DmFormState } from "../actions";
import { TimePicker } from "../time-picker";

/** S6 add a booking from a DM. */
export function AddForm({
  services,
  today,
}: {
  services: { id: string; name: string }[];
  today: string;
}) {
  const [state, action, pending] = useActionState<DmFormState, FormData>(
    addBookingAction,
    {},
  );
  const v = (state.values ?? {}) as Record<string, string | undefined>;
  const e = state.errors ?? {};
  const a = t.me.add;
  const [serviceId, setServiceId] = useState(
    v.serviceId ?? services[0]?.id ?? "",
  );
  const [name, setName] = useState(v.name ?? "");
  const [email, setEmail] = useState(v.email ?? "");
  const [squeezeRequest, setSqueezeRequest] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.taken) box.current?.focus();
  }, [state]);

  return (
    <form
      action={action}
      className="flex flex-1 flex-col gap-[18px]"
      noValidate
    >
      {state.taken && (
        <div
          ref={box}
          tabIndex={-1}
          role="alert"
          className="flex flex-col gap-1 rounded-card line bg-surface px-[18px] py-3.5"
        >
          <b>! {t.errors.conflict}</b>
          <button
            type="button"
            onClick={() => setSqueezeRequest((n) => n + 1)}
            className="tap flex min-h-tap items-center self-start underline hover:text-muted"
          >
            {a.squeeze}
          </button>
        </div>
      )}
      <Field
        id="name"
        name="name"
        label={a.clientName}
        value={name}
        onChange={(x) => setName(x.target.value)}
        autoComplete="off"
        error={e.name}
      />
      <Field
        id="instagramHandle"
        name="instagramHandle"
        label={a.instagram}
        placeholder="@"
        autoCapitalize="none"
        autoComplete="off"
        defaultValue={v.instagramHandle}
        error={e.instagramHandle}
      />
      <Field
        id="email"
        name="email"
        type="email"
        label={a.email}
        autoComplete="off"
        value={email}
        onChange={(x) => setEmail(x.target.value)}
        error={e.email}
      />
      <Select
        id="serviceId"
        name="serviceId"
        label={a.service}
        value={serviceId}
        onChange={(x) => setServiceId(x.target.value)}
        error={e.serviceId}
      >
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <TimePicker
        serviceId={serviceId}
        initialDate={v.date ?? today}
        error={e.startsAt}
        squeezeRequest={squeezeRequest}
      />
      {email.trim() && (
        <Check name="sendConfirmation" defaultChecked>
          {a.sendConfirmation(name.trim().split(/\s+/)[0] ?? "")}
        </Check>
      )}
      <BottomBar>
        <SubmitButton pending={pending} pendingLabel={t.pending.adding}>
          {a.submit}
        </SubmitButton>
      </BottomBar>
    </form>
  );
}
