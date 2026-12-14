"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BottomBar } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TwoWaySwitch } from "@/components/ui/two-way-switch";
import { t } from "@/messages/en";
import { bookAction, type FormState } from "../../../actions/booking";

type Props = {
  slug: string;
  serviceId: string;
  startsAt: string;
  stylistName: string;
  prefilledHandle?: string;
  ig?: string;
};

/** C3 form: name, Instagram/Email switch, reminder (email only), optional note, privacy link, Book. */
export function DetailsForm({
  slug,
  serviceId,
  startsAt,
  stylistName,
  prefilledHandle,
  ig,
}: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    bookAction,
    {},
  );
  const [contact, setContact] = useState<"instagram" | "email">("instagram");
  const e = state.errors ?? {};
  const v = state.values ?? {};

  return (
    <form
      action={action}
      className="flex flex-1 flex-col gap-[18px]"
      noValidate
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="t" value={startsAt} />
      {ig && <input type="hidden" name="ig" value={ig} />}

      <Field
        id="name"
        name="name"
        label={t.details.name}
        autoComplete="name"
        required
        defaultValue={v.name}
        error={e.name}
      />

      <div className="flex flex-col gap-1.5">
        <TwoWaySwitch
          name="contact"
          legend={t.details.reachYou(stylistName)}
          value={contact}
          onChange={setContact}
          options={[
            { value: "instagram", label: t.details.instagram },
            { value: "email", label: t.details.email },
          ]}
        />
        {contact === "instagram" ? (
          prefilledHandle ? (
            <>
              <input
                type="hidden"
                name="instagramHandle"
                value={prefilledHandle}
              />
              <p className="m-0 font-bold">
                {t.details.bookingAs(prefilledHandle)}
              </p>
            </>
          ) : (
            <Field
              id="instagramHandle"
              name="instagramHandle"
              label={t.details.yourInstagram}
              autoComplete="username"
              autoCapitalize="none"
              placeholder="@"
              defaultValue={v.instagramHandle}
              error={e.handle}
            />
          )
        ) : (
          <>
            <Field
              id="email"
              name="email"
              type="email"
              label={t.details.yourEmail}
              autoComplete="email"
              defaultValue={v.email}
              error={e.email}
            />
            <label className="flex min-h-tap items-center gap-3">
              <input
                type="checkbox"
                name="reminder"
                defaultChecked={v.reminder}
                className="size-5 accent-ink"
              />
              {t.details.reminder}
            </label>
          </>
        )}
        {contact === "instagram" && (
          <p className="m-0 text-label leading-[1.45] text-muted">
            {t.details.emailHint}
          </p>
        )}
      </div>

      <details className="group" open={!!v.note || undefined}>
        <summary className="flex min-h-tap cursor-pointer list-none items-center text-small underline">
          {t.details.addNote(stylistName)}
        </summary>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="note" className="label">
            {t.details.noteLabel}
          </label>
          <textarea
            id="note"
            name="note"
            maxLength={500}
            rows={3}
            defaultValue={v.note}
            className="rounded-card line bg-surface p-4"
          />
          <p className="m-0 text-label text-muted">{t.details.noteHint}</p>
          {e.note && <p className="m-0 text-small">! {e.note}</p>}
        </div>
      </details>
      <Link
        href="/privacy"
        className="flex min-h-tap items-center self-start text-small text-muted"
      >
        {t.details.whatWeKeep}
      </Link>

      {e.form && (
        <p role="alert" className="m-0">
          ! {e.form}
        </p>
      )}
      <BottomBar>
        <SubmitButton pending={pending} pendingLabel={t.pending.booking}>
          {t.details.book}
        </SubmitButton>
        <p className="m-0 text-center text-label">{t.details.cutoffNote}</p>
      </BottomBar>
    </form>
  );
}
