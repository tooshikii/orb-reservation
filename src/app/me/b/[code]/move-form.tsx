"use client";

import { useActionState } from "react";
import { PrimaryButton } from "@/components/ui/button";
import { t } from "@/messages/en";
import { type MoveState, moveBookingAction } from "../../actions";
import { TimePicker } from "../../time-picker";

/** S-08 move: same picker as S6, its own time counting as free. */
export function MoveForm(p: {
  code: string;
  bookingId: string;
  serviceId: string;
  date: string;
}) {
  const [state, action, pending] = useActionState<MoveState, FormData>(
    moveBookingAction,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="code" value={p.code} />
      <input type="hidden" name="bookingId" value={p.bookingId} />
      <TimePicker
        serviceId={p.serviceId}
        initialDate={p.date}
        excludeBookingId={p.bookingId}
        error={state.error}
      />
      <PrimaryButton disabled={pending}>{t.me.booking.move}</PrimaryButton>
    </form>
  );
}
