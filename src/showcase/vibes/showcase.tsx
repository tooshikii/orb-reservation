"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
} from "react";
import {
  PrimaryButton,
  PrimaryLink,
  primaryClass,
  SecondaryButton,
} from "@/components/ui/button";
import { Header } from "@/components/ui/header";
import { Title } from "@/components/ui/page";
import { booking, host, type ShowcaseLook, stylists } from "./content";
import { type Copy, copy, shared, type Tone, tones, toTone } from "./copy";
import { deckReducer, initialDeck, majorityStylist } from "./deck";
import { LookPhoto, Placeholder, StylistTag } from "./look-parts";
import { SwipeScreen } from "./swipe";

export type Variant = "link" | "booked";

type Props = { variant: Variant; looks: ShowcaseLook[] };

const reducedQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia?.(reducedQuery);
      m?.addEventListener("change", cb);
      return () => m?.removeEventListener("change", cb);
    },
    () => window.matchMedia?.(reducedQuery).matches ?? false,
    () => false,
  );
}

/** Reads `?tone=` once mounted. Needs a Suspense boundary on static pages. */
export function VibesFromUrl(props: Props) {
  const tone = toTone(useSearchParams().get("tone"));
  return <VibesShowcase {...props} initialTone={tone} />;
}

/** The whole showcase: demo bar, header, V0 → V1 → V2 → V3. React state only. */
export function VibesShowcase({
  variant,
  looks,
  initialTone = "playful",
}: Props & { initialTone?: Tone }) {
  const router = useRouter();
  const pathname = usePathname();
  const [tone, setTone] = useState(initialTone);
  const ids = useMemo(() => looks.map((l) => l.id), [looks]);
  const [deck, dispatch] = useReducer(
    deckReducer(ids),
    variant === "booked" ? "entry" : "intro",
    initialDeck,
  );
  const reduced = useReducedMotion();
  const c = copy[tone];

  const chooseTone = (t: Tone) => {
    setTone(t);
    router.replace(`${pathname}?tone=${t}`, { scroll: false });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on screen change only
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [deck.screen]);

  const onDecide = useCallback(
    (yes: boolean) => dispatch({ type: "decide", yes }),
    [],
  );

  const liked = looks.filter((l) => deck.liked.includes(l.id));

  return (
    <div data-accent={host.accent} className="flex min-h-dvh flex-col">
      <DemoBar tone={tone} onTone={chooseTone} />
      <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-3.5 px-page pt-3 pb-6">
        <Header
          right={deck.screen === "entry" ? shared.bookedLabel : c.headerLabel}
        />
        {deck.screen === "entry" && (
          <Entry
            looks={looks}
            tone={tone}
            c={c}
            onGo={() => dispatch({ type: "intro" })}
          />
        )}
        {deck.screen === "intro" && (
          <Intro
            looks={looks}
            tone={tone}
            c={c}
            onGo={() => dispatch({ type: "start" })}
          />
        )}
        {deck.screen === "swipe" && (
          <SwipeScreen
            looks={looks}
            index={deck.index}
            tone={tone}
            c={c}
            reduced={reduced}
            onDecide={onDecide}
          />
        )}
        {deck.screen === "result" && (
          <Result
            variant={variant}
            liked={liked}
            c={c}
            onDone={() => dispatch({ type: "entry" })}
            onRestart={() => dispatch({ type: "restart" })}
          />
        )}
      </div>
    </div>
  );
}

/** Ink bar: "DEMO · NOT SAVED" and the Playful | Calm switch (paper half = chosen). */
function DemoBar({ tone, onTone }: { tone: Tone; onTone: (t: Tone) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 bg-ink py-2 pr-3 pl-4 text-paper">
      <span className="label">{shared.demo}</span>
      <fieldset className="m-0 flex overflow-hidden rounded-pill border-[1.5px] border-paper p-0">
        <legend className="sr-only">{shared.toneGroup}</legend>
        {tones.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tone === t}
            onClick={() => onTone(t)}
            className={`tap min-h-8 px-3 text-label tracking-[0.06em] ${tone === t ? "bg-paper font-bold text-ink" : ""}`}
          >
            {shared.toneLabel[t]}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** V0: fake booked-ticket tail, screenshot note, entry card. */
function Entry({
  looks,
  tone,
  c,
  onGo,
}: {
  looks: ShowcaseLook[];
  tone: Tone;
  c: Copy;
  onGo: () => void;
}) {
  const tilts = tone === "calm" ? ["", "", ""] : ["", "-rotate-4", "rotate-3"];
  return (
    <>
      <section className="overflow-hidden rounded-card line bg-accent">
        <p className="label m-0 border-ink border-b-[1.5px] border-dashed px-5 py-3.5">
          {shared.ticketWith(host.name)} · {booking.day} · {booking.time}
        </p>
        <p className="m-0 px-5 pt-3.5 pb-4.5">
          <span className="label">{shared.changeCancel}</span>
          <br />
          <b>{booking.manageUrl}</b>
        </p>
      </section>
      <p className="m-0 rounded-email bg-ink px-4.5 py-3.5 font-display text-display-s text-paper">
        {shared.screenshot}
      </p>
      <section className="flex flex-col gap-3 rounded-card line bg-surface p-4.5">
        <div className="flex gap-1.5">
          {looks.slice(0, 3).map((l, i) => (
            <div
              key={l.id}
              className={`relative h-[70px] w-14 overflow-hidden rounded-[12px] line ${tilts[i]}`}
            >
              <LookPhoto look={l} sizes="56px" />
            </div>
          ))}
        </div>
        <h2 className="m-0 font-display text-display-m leading-[1.1]">
          {c.entryTitle}
        </h2>
        <p className="m-0 text-small">{c.entryBody(host.name)}</p>
        <PrimaryButton type="button" onClick={onGo}>
          {c.entryButton}
        </PrimaryButton>
      </section>
    </>
  );
}

/** V1: photo stack (or placeholder), title, body, hint, start. */
function Intro({
  looks,
  tone,
  c,
  onGo,
}: {
  looks: ShowcaseLook[];
  tone: Tone;
  c: Copy;
  onGo: () => void;
}) {
  const stack = looks.slice(0, 3);
  const photos = stack.every((l) => l.src);
  const place = [
    tone === "calm"
      ? "inset-x-8 top-0 bottom-8"
      : "inset-x-8 top-0 bottom-8 rotate-4",
    tone === "calm"
      ? "inset-x-4 top-4 bottom-4"
      : "inset-x-4 top-4 bottom-4 -rotate-3",
    "inset-x-0 top-8 bottom-0",
  ];
  return (
    <section className="flex flex-1 flex-col gap-3.5">
      <div className="relative min-h-[240px] flex-1">
        {photos ? (
          stack.map((l, i) => (
            <div
              key={l.id}
              className={`absolute overflow-hidden rounded-card line ${place[i]}`}
            >
              <LookPhoto look={l} priority={i === 2} />
            </div>
          ))
        ) : (
          <div className="absolute inset-0 overflow-hidden rounded-card line">
            <Placeholder label={shared.introPlaceholder} />
          </div>
        )}
      </div>
      <Title>{c.introTitle}</Title>
      <p className="m-0">{c.introBody}</p>
      <p className="m-0 text-muted text-small">{c.introHint(looks.length)}</p>
      <PrimaryButton type="button" onClick={onGo}>
        {c.introButton}
      </PrimaryButton>
    </section>
  );
}

/** V3: liked grid, then the pinned note (booked) or the majority stylist CTA (link). */
function Result({
  variant,
  liked,
  c,
  onDone,
  onRestart,
}: {
  variant: Variant;
  liked: ShowcaseLook[];
  c: Copy;
  onDone: () => void;
  onRestart: () => void;
}) {
  const top = majorityStylist(liked);
  const stylist = top ? stylists[top] : undefined;
  return (
    <section className="flex flex-1 flex-col gap-3.5">
      <Title>{c.resultTitle}</Title>
      <p className="m-0">{c.resultCount(liked.length)}</p>
      {liked.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {liked.slice(0, 6).map((l) => (
            <li
              key={l.id}
              className="relative aspect-[4/5] overflow-hidden rounded-[14px] line"
            >
              <LookPhoto look={l} sizes="130px" />
              <span className="absolute bottom-1.5 left-1.5">
                <StylistTag stylist={stylists[l.stylist]} small />
              </span>
            </li>
          ))}
        </ul>
      )}
      {variant === "booked" && (
        <div className="flex items-start gap-2.5 rounded-card line bg-accent p-5">
          <span aria-hidden className="text-display-m leading-none">
            📌
          </span>
          <p className="m-0 text-small">{c.pinned(host.name, booking.day)}</p>
        </div>
      )}
      {variant === "link" && stylist && (
        <p className="m-0 text-small">{c.majority(stylist.name)}</p>
      )}
      <div className="flex-1" />
      {variant === "booked" ? (
        <PrimaryButton type="button" onClick={onDone}>
          {c.done}
        </PrimaryButton>
      ) : (
        stylist && (
          <BookCta stylist={stylist} label={c.bookWith(stylist.name)} />
        )
      )}
      <SecondaryButton onClick={onRestart}>{c.restart}</SecondaryButton>
    </section>
  );
}

/** Booking page if the stylist has one, else Instagram in a new tab, else nothing. */
function BookCta({
  stylist,
  label,
}: {
  stylist: (typeof stylists)[string];
  label: string;
}) {
  if (stylist.bookingPath)
    // No prefetch: the booking page reads the DB; the showcase must not.
    return (
      <PrimaryLink href={stylist.bookingPath} prefetch={false}>
        {label}
      </PrimaryLink>
    );
  if (stylist.instagramUrl)
    return (
      <a
        href={stylist.instagramUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={primaryClass()}
      >
        <span>{label}</span>
        <span aria-hidden>→</span>
      </a>
    );
  return null;
}
