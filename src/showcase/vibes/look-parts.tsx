import Image from "next/image";
import type { Ref } from "react";
import type { ShowcaseLook, ShowcaseStylist } from "./content";

export const CARD_SIZES = "(max-width: 430px) 100vw, 390px";

const hatch =
  "bg-wall bg-[repeating-linear-gradient(135deg,transparent_0_14px,rgb(10_10_10/0.05)_14px_15px)]";

/** Look photo filling its (relative) parent; placeholder card when `src` is null. */
export function LookPhoto({
  look,
  label,
  sizes = CARD_SIZES,
  priority = false,
}: {
  look: ShowcaseLook;
  label?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (look.src)
    return (
      <Image
        src={look.src}
        alt={look.alt}
        fill
        sizes={sizes}
        priority={priority}
        draggable={false}
        className="object-cover"
      />
    );
  return <Placeholder label={label} />;
}

/** Wall fill with a diagonal hatch and an optional `[bracketed]` label. */
export function Placeholder({ label }: { label?: string }) {
  return (
    <div aria-hidden className={`absolute inset-0 ${hatch}`}>
      {label && (
        <span className="absolute top-3.5 left-3.5 text-label text-muted tracking-[0.06em]">
          {label}
        </span>
      )}
    </div>
  );
}

/** Accent pill `+NAME` in the stylist's own accent. */
export function StylistTag({
  stylist,
  small = false,
}: {
  stylist: ShowcaseStylist;
  small?: boolean;
}) {
  return (
    <span
      data-accent={stylist.accent}
      className={`label inline-flex items-center rounded-pill line bg-accent font-bold ${small ? "h-6 px-2 text-[11px]" : "h-8 px-3"}`}
    >
      +{stylist.name}
    </span>
  );
}

/** "Yes" stamp top left, "no" stamp top right. Opacity set by the caller (refs or `show`). */
export function Stamps({
  calm,
  yesText,
  noText,
  top = 22,
  show,
  yesRef,
  noRef,
}: {
  calm: boolean;
  yesText: string;
  noText: string;
  top?: number;
  show?: "yes" | "no";
  yesRef?: Ref<HTMLDivElement>;
  noRef?: Ref<HTMLDivElement>;
}) {
  const base = calm
    ? "rounded-pill border-[1.5px] px-3.5 py-2 font-bold text-body"
    : "rounded-[14px] border-[3px] px-3.5 py-1.5 font-display text-[26px]";
  const cls = "pointer-events-none absolute z-[2] border-ink text-ink";
  return (
    <>
      <div
        ref={yesRef}
        data-stamp="yes"
        style={{ top, opacity: show === "yes" ? 1 : 0 }}
        className={`${cls} left-[18px] bg-accent ${base} ${calm ? "" : "-rotate-10"}`}
      >
        {yesText}
      </div>
      <div
        ref={noRef}
        data-stamp="no"
        style={{ top, opacity: show === "no" ? 1 : 0 }}
        className={`${cls} right-[18px] bg-paper ${base} ${calm ? "" : "rotate-10"}`}
      >
        {noText}
      </div>
    </>
  );
}
