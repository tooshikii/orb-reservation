"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { BottomBar } from "@/components/ui/button";
import { ConflictBox } from "@/components/ui/conflict-box";
import { Field } from "@/components/ui/field";
import { BACK } from "@/components/ui/page-transition";
import { SubmitButton } from "@/components/ui/submit-button";
import { TwoWaySwitch } from "@/components/ui/two-way-switch";
import { failureMessage } from "@/lib/action-result";
import { t } from "@/messages/en";
import { type BookState, bookAction } from "../../../actions/booking";

type Props = {
  slug: string;
  serviceId: string;
  startsAt: string;
  stylistName: string;
  prefilledHandle?: string;
  ig?: string;
  /** C2 for the same day, for the slot-taken box. */
  timesHref: string;
  /** C2 marked this time "needs OK": trial asks for an email (no Instagram). */
  needsApproval?: boolean;
};

/**
 * C3 form: name, Instagram/Email switch, reminder (email only), optional note, privacy link, Book.
 * A time that needs approval asks for Email only (trial). "Slot changed" goes back to C2 with a toast.
 */
export function DetailsForm({
  slug,
  serviceId,
  startsAt,
  stylistName,
  prefilledHandle,
  ig,
  timesHref,
  needsApproval = false,
}: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState<BookState, FormData>(
    bookAction,
    {},
  );
  const [leaving, startLeaving] = useTransition();
  const [picked, setContact] = useState<"instagram" | "email">("instagram");
  const contact = needsApproval ? "email" : picked;
  const box = useRef<HTMLDivElement>(null);
  const r = state.result;
  const failed = r && !r.ok ? r : null;
  const taken = failed?.code === "conflict";
  const e: Record<string, string | undefined> = failed?.fields ?? {};
  const formError =
    e.form ??
    (failed && !taken && failed.code !== "validation"
      ? failureMessage(failed)
      : undefined);
  const v = state.values ?? {};
  // Booked: stays pending until C4 replaces this page, so a second tap can't book again.
  const busy = pending || leaving || r?.ok === true;

  useEffect(() => {
    if (r?.ok)
      startLeaving(() =>
        router.push(r.data.href, { transitionTypes: ["nav-forward"] }),
      );
    if (r && !r.ok && r.code === "conflict") box.current?.focus();
    if (r && !r.ok && r.messageKey === "slot_changed")
      router.push(
        `${timesHref}${timesHref.includes("?") ? "&" : "?"}err=changed`,
      );
  }, [r, router, timesHref]);

  return (
    <form
      action={action}
      className="flex flex-1 flex-col gap-[18px]"
      noValidate
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="t" value={startsAt} />
      <input
        type="hidden"
        name="k"
        value={needsApproval ? "needs_approval" : "instant"}
      />
      {ig && <input type="hidden" name="ig" value={ig} />}

      {taken && (
        <ConflictBox ref={box}>
          <span className="text-small">{t.details.detailsKept}</span>
          <Link
            href={timesHref}
            transitionTypes={BACK}
            className="flex min-h-tap items-center self-start underline"
          >
            {t.details.pickAnother}
          </Link>
        </ConflictBox>
      )}

      <fieldset
        disabled={busy}
        className="m-0 flex min-w-0 flex-col gap-[18px] border-0 p-0"
      >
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
          {needsApproval ? (
            <>
              <input type="hidden" name="contact" value="email" />
              <p className="m-0 label">{t.details.reachYou(stylistName)}</p>
              <p className="m-0">{t.details.approvalNeedsEmail(stylistName)}</p>
            </>
          ) : (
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
          )}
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
      </fieldset>

      {formError && (
        <p role="alert" className="m-0">
          ! {formError}
        </p>
      )}
      <BottomBar>
        <SubmitButton pending={busy} pendingLabel={t.pending.booking}>
          {t.details.book}
        </SubmitButton>
        <p className="m-0 text-center text-label">{t.details.cutoffNote}</p>
      </BottomBar>
    </form>
  );
}
