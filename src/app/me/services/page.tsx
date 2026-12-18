import { SecondaryLink } from "@/components/ui/button";
import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { listServices } from "@/server/stylist/services";
import { StaffPage } from "../staff-page";
import { ServiceList } from "./service-list";

/** S2 my services: ordered list, tap to edit, show/hide, move up/down, add (O1). */
export default function ServicesRoute() {
  return (
    <StaffPage back="/me">
      <Title>{t.me.servicesPage.title}</Title>
      <p className="m-0 text-small">{t.me.servicesPage.lead}</p>
      <PageSuspense fallback={<OrbLoader size="page" />}>
        <Services />
      </PageSuspense>
    </StaffPage>
  );
}

async function Services() {
  const { stylist } = await requireStylist();
  const { db } = await getDeps();
  const list = await listServices(db, stylist.id);
  return (
    <>
      <ServiceList
        services={list.map((x) => ({
          id: x.id,
          name: x.name,
          priceCents: x.priceCents,
          priceFrom: x.priceFrom,
          durationMin: x.durationMin,
          longService: x.longService,
          openingMin: x.openingMin,
          hidden: x.hidden,
        }))}
      />
      <SecondaryLink href="/me/services/new" transitionTypes={["nav-forward"]}>
        {t.me.servicesPage.add}
      </SecondaryLink>
    </>
  );
}
