import { TextLink } from "@/components/ui/button";
import { managePath } from "@/lib/links";
import { t } from "@/messages/en";
import type { BookingLine } from "./actions";

/** S4/S5 warning: bookings in the way, each with a link to move or cancel it. */
export function BookingLines({
  title,
  hint,
  items,
}: {
  title: string;
  hint: string;
  items: BookingLine[];
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-2 rounded-email line px-4 py-3"
    >
      <b>{title}</b>
      <span className="text-small">{hint}</span>
      <ul className="m-0 flex list-none flex-col p-0">
        {items.map((b) => (
          <li
            key={b.code}
            className="flex flex-wrap items-center justify-between gap-x-3"
          >
            <span>{b.line}</span>
            <TextLink href={`/me${managePath(b.code)}`}>
              {t.me.moveOrCancel}
            </TextLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
