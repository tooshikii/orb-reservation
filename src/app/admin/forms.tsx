"use client";

import { useActionState } from "react";
import { SecondaryButton } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextArea } from "@/components/ui/text-area";
import { t } from "@/messages/en";
import {
  type InviteState,
  inviteAction,
  type SalonState,
  saveSalonAction,
} from "./actions";

/** A1 invite a stylist by Google email. */
export function InviteForm() {
  const [state, action, pending] = useActionState<InviteState, FormData>(
    inviteAction,
    {},
  );
  const a = t.admin;
  const e = state.errors ?? {};
  const v = state.values ?? {};
  return (
    <form
      key={state.invited}
      action={action}
      className="flex flex-col gap-3"
      noValidate
    >
      <Field
        id="invite-name"
        name="name"
        label={a.inviteName}
        defaultValue={v.name}
        error={e.name}
      />
      <Field
        id="invite-email"
        name="email"
        type="email"
        label={a.inviteEmail}
        autoComplete="off"
        defaultValue={v.email}
        error={e.email}
      />
      <Field
        id="invite-slug"
        name="slug"
        label={a.inviteSlug}
        autoCapitalize="none"
        defaultValue={v.slug}
        error={e.slug}
      />
      <Field
        id="invite-handle"
        name="instagramHandle"
        label={a.inviteHandle}
        placeholder="@"
        autoCapitalize="none"
        defaultValue={v.instagramHandle}
        error={e.instagramHandle}
      />
      <SubmitButton
        look="secondary"
        pending={pending}
        pendingLabel={t.pending.sending}
      >
        {a.inviteSubmit}
      </SubmitButton>
      {state.invited && (
        <output className="block">{a.invited(state.invited)}</output>
      )}
    </form>
  );
}

/** A1 salon address and directions. */
export function SalonForm({
  address,
  directions,
}: {
  address: string;
  directions: string;
}) {
  const [state, action, pending] = useActionState<SalonState, FormData>(
    saveSalonAction,
    {},
  );
  const a = t.admin;
  const e = state.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field
        id="address"
        name="address"
        label={a.address}
        defaultValue={address}
        error={e.address}
      />
      <TextArea
        id="directions"
        name="directions"
        label={a.directions}
        defaultValue={directions}
        error={e.directions}
      />
      <SecondaryButton type="submit" disabled={pending}>
        {a.saveSalon}
      </SecondaryButton>
      {state.saved && <output className="block">{t.me.saved}</output>}
    </form>
  );
}
