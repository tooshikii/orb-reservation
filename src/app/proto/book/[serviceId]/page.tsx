import Link from "next/link";
import { notFound } from "next/navigation";
import { Title } from "@/components/ui/page";
import { SummaryCard } from "@/components/ui/summary-card";
import { aboutTime, price } from "@/lib/format";
import { t } from "@/messages/en";
import { Morph, PageTransition } from "../../_components/transitions";
import {
  firstFreeDay,
  freeTimes,
  STYLIST,
  serviceById,
} from "../../_lib/fake-data";
import { serverDelay } from "../../_lib/server-delay";
import { ProtoPickTime } from "./pick-time";

/** C2 pick a time (fake). Day changes stay on the page (L2). */
export default async function ProtoTimePage({
  params,
  searchParams,
}: PageProps<"/proto/book/[serviceId]">) {
  const { serviceId } = await params;
  const { d } = await searchParams;
  const service = serviceById(serviceId);
  if (!service) notFound();
  await serverDelay();
  const day = typeof d === "string" ? d : firstFreeDay();
  return (
    <PageTransition>
      <Title>{t.pickTime.title}</Title>
      <Morph name={`booking-summary-${service.id}`}>
        <SummaryCard
          action={
            <Link
              href="/proto/book"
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
            {aboutTime(service.durationMin)} ·{" "}
            {price(service.priceCents, service.priceFrom)}
          </span>
        </SummaryCard>
      </Morph>
      <ProtoPickTime
        serviceId={service.id}
        initialDay={day}
        initialSlots={freeTimes(day, service.id)}
      />
    </PageTransition>
  );
}
