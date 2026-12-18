import Image from "next/image";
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
