import { notFound } from "next/navigation";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { getService } from "@/server/stylist/services";
import { StaffPage } from "../../staff-page";
import { ServiceForm } from "../service-form";

const UUID = /^[0-9a-f-]{36}$/i;

/** S3 edit one of the stylist's services. */
export default function EditServiceRoute(
  props: PageProps<"/me/services/[id]">,
) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.me.label} />}>
      <EditService {...props} />
    </PageSuspense>
  );
}

async function EditService({ params }: PageProps<"/me/services/[id]">) {
  const { id } = await params;
  const { stylist } = await requireStylist();
  const { db } = await getDeps();
  const x = UUID.test(id) ? await getService(db, stylist.id, id) : null;
  if (!x) notFound();
  const euros =
    x.priceCents % 100 === 0
      ? String(x.priceCents / 100)
      : (x.priceCents / 100).toFixed(2);
  return (
    <StaffPage back="/me/services" accent={stylist.accent}>
      <Title>{t.me.service.editTitle}</Title>
      <ServiceForm
        initial={{
          id: x.id,
          name: x.name,
          description: x.description,
          price: euros,
          priceFrom: x.priceFrom,
          durationMin: String(x.durationMin),
          hasGap: x.gapStartMin != null,
          gapStartMin: x.gapStartMin == null ? "" : String(x.gapStartMin),
          gapLengthMin: x.gapLengthMin == null ? "" : String(x.gapLengthMin),
          hidden: x.hidden,
        }}
      />
    </StaffPage>
  );
}
