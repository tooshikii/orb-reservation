"use client";

import { useActionState } from "react";
import { addReminderAction, type ReminderState } from "@/app/actions/booking";
import { t } from "@/messages/en";

/** C4b: optional email for the day-before reminder. */
export function ReminderForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    addReminderAction,
    {},
  );
  if (state.done) return <p className="m-0">{t.booked.reminderAdded}</p>;
  return (
    <form action={action} className="flex flex-col gap-1.5 pt-2">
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
          aria-invalid={state.error ? true : undefined}
          className="min-h-field min-w-0 flex-1 rounded-pill line bg-surface px-[18px]"
        />
        <button
          type="submit"
          disabled={pending}
          className="tap min-h-field rounded-pill line px-5 hover:bg-surface"
        >
          {t.booked.reminderAdd}
        </button>
      </div>
      {state.error && <p className="m-0 text-small">! {state.error}</p>}
    </form>
  );
}
