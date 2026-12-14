import Link from "next/link";
import { aboutTime, price } from "@/lib/format";
import { t } from "@/messages/en";
import { Morph, PageTransition } from "../_components/transitions";
import { firstFreeDay, SERVICES, STYLIST } from "../_lib/fake-data";
import { serverDelay } from "../_lib/server-delay";

/** C1 stylist page (fake). */
export default async function ProtoStylistPage() {
  await serverDelay();
  const day = firstFreeDay();
  return (
    <PageTransition>
      <div className="flex h-[200px] w-full items-center justify-center bg-wall text-small">
        {t.stylist.photoPlaceholder(STYLIST.displayName)}
      </div>
      <div className="flex items-center gap-2.5">
        <h1 className="m-0 font-display text-display-xl leading-none">
          {t.stylist.title(STYLIST.displayName)}
        </h1>
        <span
          aria-hidden="true"
          className="size-[18px] rounded-pill line bg-accent"
        />
      </div>
      <section aria-labelledby="pick-service">
        <h2 id="pick-service" className="label m-0 mb-1.5 font-normal">
          {t.stylist.pickService}
        </h2>
        <ul className="m-0 list-none p-0">
          {SERVICES.map((s, i) => (
            <li
              key={s.id}
              className={`line-t ${i === SERVICES.length - 1 ? "line-b" : ""}`}
            >
              <Morph name={`booking-summary-${s.id}`}>
                <Link
                  href={`/proto/book/${s.id}?d=${day}`}
                  transitionTypes={["nav-forward"]}
                  prefetch="navigation"
                  className="tap flex flex-col gap-1 bg-paper px-1 py-3.5 no-underline hover:bg-surface"
                >
                  <span className="flex justify-between gap-3 font-bold">
                    <span>{s.name}</span>
                    <span>{price(s.priceCents, s.priceFrom)} →</span>
                  </span>
                  <span className="text-small">
                    {aboutTime(s.durationMin)}.
                  </span>
                </Link>
              </Morph>
            </li>
          ))}
        </ul>
      </section>
    </PageTransition>
  );
}
