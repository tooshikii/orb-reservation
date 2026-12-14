"use client";

import { useActionState, useState } from "react";
import { addReminderAction, type ReminderState } from "@/app/actions/booking";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/messages/en";

/** C4b "Remind me by email ›": opens an email field + Add in place (sets reminder on). */
export function ReminderForm({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    addReminderAction,
    {},
  );
  if (state.done) return <p className="m-0">{t.booked.reminderAdded}</p>;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tap inline-flex min-h-tap items-center self-start text-small underline underline-offset-4 hover:text-muted"
      >
        {t.booked.remindByEmail}
      </button>
    );
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <input type="hidden" name="token" value={token} />
      <label htmlFor="reminder-email" className="label">
        {t.booked.reminderAsk}
      </label>
      <div className="flex gap-2">
        <input
          id="reminder-email"
          name="email"
          type="email"
          autoComplete="email"
          // biome-ignore lint/a11y/noAutofocus: the client just tapped "Remind me by email"
          autoFocus
          readOnly={pending}
          aria-invalid={state.error ? true : undefined}
          className="min-h-field min-w-0 flex-1 rounded-pill line bg-surface px-[18px]"
        />
        <SubmitButton
          look="secondary"
          pending={pending}
          pendingLabel={t.pending.adding}
        >
          {t.booked.reminderAdd}
        </SubmitButton>
      </div>
      {state.error && <p className="m-0 text-small">! {state.error}</p>}
    </form>
  );
}
