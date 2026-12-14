"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { BottomBar, PrimaryButton } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { t } from "@/messages/en";
import { OrbLoader } from "../../../_components/orb-loader";
import { fakeCall } from "../../../_lib/fake-server";

type Values = { name?: string; ig?: string };
type State = {
  taken?: boolean;
  leaving?: boolean;
  values: Values;
  tries: number;
};

/** Fields go read-only while the booking is pending. */
function Fields({ values }: { values: Values }) {
  const { pending } = useFormStatus();
  return (
    <>
      <Field
        id="name"
        name="name"
        label={t.details.name}
        autoComplete="name"
        defaultValue={values.name ?? "Lena"}
        readOnly={pending}
      />
      <Field
        id="ig"
        name="ig"
        label={t.details.instagram}
        autoCapitalize="none"
        defaultValue={values.ig ?? "@lena.cuts"}
        readOnly={pending}
      />
    </>
  );
}

/** L3: disabled at once; after 300 ms "Booking…" and the inline loader (paper) replace the label and arrow. */
function BookButton({ leaving }: { leaving?: boolean }) {
  const pending = useFormStatus().pending || !!leaving;
  const stack = "col-start-1 row-start-1";
  return (
    <span className="proto-pending">
      <PrimaryButton
        disabled={pending}
        aria-busy={pending || undefined}
        arrow={
          pending ? (
            <span className="grid justify-items-end">
              <span className={`${stack} proto-before-300`} aria-hidden="true">
                →
              </span>
              <span className={stack}>
                <OrbLoader size="inline" label="Booking" hideLabel />
              </span>
            </span>
          ) : (
            "→"
          )
        }
      >
        {pending ? (
          <span className="grid">
            <span className={`${stack} proto-before-300`}>Book it</span>
            <span className={`${stack} proto-after-300`}>Booking…</span>
          </span>
        ) : (
          "Book it"
        )}
      </PrimaryButton>
    </span>
  );
}

/** C3 form. Success → C4. "Force fail" → slot-taken box (A6), typed values kept, focus moves to the box. */
export function ProtoDetailsForm({
  serviceId,
  iso,
  back,
}: {
  serviceId: string;
  iso: string;
  back: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [state, action] = useActionState<State, FormData>(
    async (prev, fd) => {
      const values = {
        name: String(fd.get("name") ?? ""),
        ig: String(fd.get("ig") ?? ""),
      };
      const next = bookedUrl(values);
      try {
        await fakeCall(() => null);
      } catch {
        return { taken: true, values, tries: prev.tries + 1 };
      }
      // C4 is prefetched, but the ticket morph (T2) still does not pair from here: see README.
      router.push(next, { transitionTypes: ["nav-forward"] });
      // Button keeps its pending look (`leaving`) until C4 replaces this page.
      return { values, tries: prev.tries, leaving: true };
    },
    { values: {}, tries: 0 },
  );

  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bookedUrl = (v: Values) =>
    `/proto/book/booked?${new URLSearchParams({ s: serviceId, t: iso, name: v.name ?? "", ig: v.ig ?? "" })}`;
  // Fetch C4 ahead (on show and after edits), so the summary card can morph into the ticket (T2).
  const prefetchBooked = () => {
    if (!form.current) return;
    const fd = new FormData(form.current);
    router.prefetch(
      bookedUrl({ name: String(fd.get("name")), ig: String(fd.get("ig")) }),
      { kind: "navigation" },
    );
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once on mount
  useEffect(prefetchBooked, []);

  useEffect(() => {
    if (state.taken && state.tries > 0) box.current?.focus();
  }, [state]);

  return (
    <form
      ref={form}
      action={action}
      onChange={() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(prefetchBooked, 400);
      }}
      className="flex flex-1 flex-col gap-[18px]"
    >
      {state.taken && (
        <div
          ref={box}
          tabIndex={-1}
          role="alert"
          className="flex flex-col gap-1 rounded-card line bg-surface px-[18px] py-3.5"
        >
          <b>! Someone just took this time.</b>
          <span className="text-small">
            Pick another, your details are kept.
          </span>
          <Link
            href={back}
            transitionTypes={["nav-back"]}
            className="flex min-h-tap items-center self-start text-small"
          >
            ← Pick another time
          </Link>
        </div>
      )}
      <Fields values={state.values} />
      <BottomBar>
        <BookButton leaving={state.leaving} />
        <p className="m-0 text-center text-label">{t.details.cutoffNote}</p>
      </BottomBar>
    </form>
  );
}
