import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/ui/header";
import { MorphCard } from "@/components/ui/morph-card";
import { Page } from "@/components/ui/page";
import { FORWARD, PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { aboutTime, price } from "@/lib/format";
import { instagramProfile, one, qs } from "@/lib/links";
import { t } from "@/messages/en";
import { cachedStylistPage } from "@/server/booking/public-cache";

/** C1 stylist page. `?ig={handle}` is passed on to C3 to pre-fill the handle. */
export default function StylistRoute(props: PageProps<"/[stylistSlug]">) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.salon.city} rule={false} />}>
      <StylistPage {...props} />
    </PageSuspense>
  );
}

async function StylistPage({
  params,
  searchParams,
}: PageProps<"/[stylistSlug]">) {
  const { stylistSlug } = await params;
  const ig = one((await searchParams).ig);
  const data = await cachedStylistPage(stylistSlug);
  if (!data) notFound();
  const { stylist, services, salon } = data;

  return (
    <Page accent={stylist.accent}>
      <Header right={t.salon.city} rule={false} />
      {stylist.photoUrl ? (
        // biome-ignore lint/performance/noImgElement: stylist photos are external URLs (OQ-06)
        <img
          src={stylist.photoUrl}
          alt={stylist.displayName}
          className="h-[330px] w-full object-cover"
        />
      ) : (
        <div className="flex h-[330px] w-full items-center justify-center bg-wall text-small">
          {t.stylist.photoPlaceholder(stylist.displayName)}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5">
          <h1 className="m-0 font-display text-display-xl leading-none">
            {t.stylist.title(stylist.displayName)}
          </h1>
          <span
            aria-hidden="true"
            className="size-[18px] rounded-pill line bg-accent"
          />
        </div>
        <p className="m-0 text-small">
          {t.stylist.role}
          {stylist.instagramHandle && (
            <>
              {" · "}
              <a href={instagramProfile(stylist.instagramHandle)}>
                @{stylist.instagramHandle}
              </a>
            </>
          )}
        </p>
      </div>
      <section aria-labelledby="pick-service">
        <h2 id="pick-service" className="label m-0 mb-1.5 font-normal">
          {t.stylist.pickService}
        </h2>
        {services.length === 0 && <p>{t.stylist.noServices}</p>}
        <ul className="m-0 list-none p-0">
          {services.map((s, i) => (
            <li
              key={s.id}
              className={`line-t ${i === services.length - 1 ? "line-b" : ""}`}
            >
              <MorphCard serviceId={s.id}>
                <Link
                  href={`/${stylist.slug}/${s.id}/time${qs({ ig })}`}
                  transitionTypes={FORWARD}
                  prefetch="navigation"
                  className="tap flex flex-col gap-1 px-1 py-3.5 no-underline hover:bg-surface"
                >
                  <span className="flex justify-between gap-3 font-bold">
                    <span>{s.name}</span>
                    <span>{price(s.priceCents, s.priceFrom)} →</span>
                  </span>
                  <span className="text-small leading-[1.45]">
                    {aboutTime(s.durationMin)}.
                    {s.description && ` ${s.description}`}
                  </span>
                </Link>
              </MorphCard>
            </li>
          ))}
        </ul>
      </section>
      <footer className="mt-auto text-label text-muted">
        {salon.address} · <Link href="/privacy">{t.common.privacy}</Link>
      </footer>
    </Page>
  );
}
