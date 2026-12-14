import Link from "next/link";
import { notFound } from "next/navigation";
import { Title } from "@/components/ui/page";
import { SummaryCard } from "@/components/ui/summary-card";
import { day as dayLabel, price, time } from "@/lib/format";
import { t } from "@/messages/en";
import { Morph, PageTransition } from "../../../_components/transitions";
import { STYLIST, serviceById } from "../../../_lib/fake-data";
import { serverDelay } from "../../../_lib/server-delay";
import { ProtoDetailsForm } from "./details-form";

/** C3 details (fake). "Book it" is server-confirmed (L3). */
export default async function ProtoDetailsPage({
  params,
  searchParams,
}: PageProps<"/proto/book/[serviceId]/details">) {
  const { serviceId } = await params;
  const sp = await searchParams;
  const service = serviceById(serviceId);
  const iso = typeof sp.t === "string" ? sp.t : undefined;
  if (!service || !iso || Number.isNaN(Date.parse(iso))) notFound();
  await serverDelay();
  const start = new Date(iso);
  const back = `/proto/book/${service.id}?d=${typeof sp.d === "string" ? sp.d : ""}`;
  return (
    <PageTransition>
      <Title>{t.details.title}</Title>
      <Morph name={`booking-summary-${service.id}`}>
        <SummaryCard
          action={
            <Link
              href={back}
              transitionTypes={["nav-back"]}
              prefetch="navigation"
              className="flex min-h-tap items-center text-small"
            >
              {t.common.change}
            </Link>
          }
        >
          <b>
            {service.name} with {t.stylist.title(STYLIST.displayName)}
          </b>
          <span className="text-small">
            {dayLabel(start)} · {time(start)} ·{" "}
            {price(service.priceCents, service.priceFrom)}
          </span>
        </SummaryCard>
      </Morph>
      <ProtoDetailsForm serviceId={service.id} iso={iso} back={back} />
    </PageTransition>
  );
}
