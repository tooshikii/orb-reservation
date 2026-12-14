import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { t } from "@/messages/en";
import { requireStylist } from "@/server/stylist/access";
import { StaffPage } from "../../staff-page";
import { ServiceForm } from "../service-form";

/** S3 for a new service. */
export default function NewServiceRoute() {
  return (
    <PageSuspense fallback={<RouteLoader right={t.me.label} />}>
      <NewService />
    </PageSuspense>
  );
}

async function NewService() {
  const { stylist } = await requireStylist();
  return (
    <StaffPage back="/me/services" accent={stylist.accent}>
      <Title>{t.me.service.newTitle}</Title>
      <ServiceForm
        initial={{
          name: "",
          description: "",
          price: "",
          priceFrom: false,
          durationMin: "60",
          hasGap: false,
          gapStartMin: "",
          gapLengthMin: "",
          hidden: false,
        }}
      />
    </StaffPage>
  );
}
