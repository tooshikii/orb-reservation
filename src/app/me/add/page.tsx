import { PrimaryLink, SecondaryLink } from "@/components/ui/button";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { dateIn } from "@/domain/time";
import { managePath, one } from "@/lib/links";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { listServices } from "@/server/stylist/services";
import { StaffPage } from "../staff-page";
import { AddForm } from "./add-form";

/** S6 add a booking from a DM. After: "Added to your Google Calendar." (`?done={code}`). */
export default function AddRoute(props: PageProps<"/me/add">) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.me.label} />}>
      <Add {...props} />
    </PageSuspense>
  );
}

async function Add({ searchParams }: PageProps<"/me/add">) {
  const { stylist } = await requireStylist();
  const done = one((await searchParams).done);
  const a = t.me.add;
  if (done)
    return (
      <StaffPage back="/me" accent={stylist.accent}>
        <Title>
          {stylist.calendarStatus === "connected" ? a.added : a.addedNoCalendar}
        </Title>
        <SecondaryLink href={`/me${managePath(done)}`}>
          {a.openBooking}
        </SecondaryLink>
        <PrimaryLink href="/me/add">{a.another}</PrimaryLink>
      </StaffPage>
    );
  const { db, now } = await getDeps();
  const services = await listServices(db, stylist.id);
  return (
    <StaffPage back="/me" accent={stylist.accent}>
      <Title>{a.title}</Title>
      <AddForm
        services={services.map((s) => ({ id: s.id, name: s.name }))}
        today={dateIn(now)}
      />
    </StaffPage>
  );
}
