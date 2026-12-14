"use client";

import { useActionState, useState } from "react";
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

  return (
    <form
      action={action}
      className="flex flex-1 flex-col gap-[18px]"
      noValidate
    >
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
