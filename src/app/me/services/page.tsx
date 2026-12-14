import Link from "next/link";
import { Suspense } from "react";
import { SecondaryLink } from "@/components/ui/button";
import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { aboutTime, price } from "@/lib/format";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { listServices } from "@/server/stylist/services";
import { moveServiceAction } from "../actions";
import { StaffPage } from "../staff-page";

/** S2 my services: ordered list, tap to edit, move up/down, add. */
export default function ServicesRoute() {
  return (
    <StaffPage back="/me">
      <Title>{t.me.servicesPage.title}</Title>
      <p className="m-0 text-small">{t.me.servicesPage.lead}</p>
      <Suspense fallback={<OrbLoader size="page" />}>
        <Services />
      </Suspense>
    </StaffPage>
  );
}

async function Services() {
  const { stylist } = await requireStylist();
  const { db } = await getDeps();
  const list = await listServices(db, stylist.id);
  const p = t.me.servicesPage;
  const arrow =
    "tap flex size-tap items-center justify-center rounded-pill line hover:bg-surface disabled:line-dashed disabled:text-muted";
  return (
    <>
      {list.length === 0 && <p className="m-0">{p.none}</p>}
      <ul className="m-0 flex list-none flex-col p-0 line-t">
        {list.map((x, i) => (
          <li key={x.id} className="flex items-center gap-2 line-b py-2">
            <Link
              href={`/me/services/${x.id}`}
              className="tap flex min-h-tap flex-1 flex-col no-underline hover:bg-surface"
            >
              <span className="flex items-baseline justify-between gap-2">
                <b>{x.name}</b>
                <b>{price(x.priceCents, x.priceFrom)}</b>
              </span>
              <span className="text-small text-muted">
                {[
                  aboutTime(x.durationMin),
                  x.gapLengthMin && p.gap(x.gapLengthMin),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {x.hidden && (
                  <span className="ml-2 rounded-pill line-dashed px-2 text-label uppercase">
                    {p.hidden}
                  </span>
                )}
              </span>
            </Link>
            <form action={moveServiceAction} className="flex gap-1">
              <input type="hidden" name="id" value={x.id} />
              <button
                type="submit"
                name="dir"
                value="up"
                disabled={i === 0}
                aria-label={p.up(x.name)}
                className={arrow}
              >
                ↑
              </button>
              <button
                type="submit"
                name="dir"
                value="down"
                disabled={i === list.length - 1}
                aria-label={p.down(x.name)}
                className={arrow}
              >
                ↓
              </button>
            </form>
          </li>
        ))}
      </ul>
      <SecondaryLink href="/me/services/new">{p.add}</SecondaryLink>
    </>
  );
}
