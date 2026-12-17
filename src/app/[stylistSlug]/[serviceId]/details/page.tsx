import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/ui/header";
import { MorphCard } from "@/components/ui/morph-card";
import { Page, Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { SummaryCard } from "@/components/ui/summary-card";
import { dateIn } from "@/domain/time";
import { dayTime, price } from "@/lib/format";
import { ASK, one, qs } from "@/lib/links";
import { t } from "@/messages/en";
import { cachedStylistService } from "@/server/booking/public-cache";
import { instagramHandle } from "@/server/booking/schemas";
import { DetailsForm } from "./details-form";

/**
 * C3 details. `?t=` is the chosen start (UTC ISO); `?k=ask` marks a time that needs approval;
 * `?ig=` pre-fills the handle. All from cache + URL; the server re-checks both on submit.
 */
export default function DetailsRoute(
  props: PageProps<"/[stylistSlug]/[serviceId]/details">,
) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.details.step} />}>
      <DetailsPage {...props} />
    </PageSuspense>
  );
}

async function DetailsPage({
  params,
  searchParams,
}: PageProps<"/[stylistSlug]/[serviceId]/details">) {
  const { stylistSlug, serviceId } = await params;
  const sp = await searchParams;
  const found = await cachedStylistService(stylistSlug, serviceId);
  if (!found) notFound();
  const { stylist, service } = found;
  const ig = one(sp.ig);
  const startsAt = new Date(one(sp.t) ?? "");
  const timePath = `/${stylistSlug}/${serviceId}/time`;
  if (Number.isNaN(startsAt.getTime())) redirect(`${timePath}${qs({ ig })}`);
  const handle = ig ? instagramHandle.safeParse(ig) : null;
  const timesHref = `${timePath}${qs({ ig, d: dateIn(startsAt) })}`;

  return (
    <Page accent={stylist.accent}>
      <Header back={timesHref} right={t.details.step} />
      <Title>{t.details.title}</Title>
      <MorphCard serviceId={service.id}>
        <SummaryCard>
          <b>
            {service.name} with {t.stylist.title(stylist.displayName)}
          </b>
          <span className="text-small">
            {dayTime(startsAt)} · {price(service.priceCents, service.priceFrom)}
          </span>
        </SummaryCard>
      </MorphCard>
      <DetailsForm
        slug={stylist.slug}
        serviceId={service.id}
        startsAt={startsAt.toISOString()}
        stylistName={stylist.displayName}
        prefilledHandle={handle?.success ? handle.data : undefined}
        ig={ig}
        timesHref={timesHref}
        needsApproval={one(sp.k) === ASK}
      />
    </Page>
  );
}
