import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { daysBetween } from "@/domain/time";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { getHours, mondayOf } from "@/server/stylist/hours";
import { StaffPage } from "../staff-page";
import { HoursForm } from "./hours-form";

/** S4 working hours. */
export default function HoursRoute() {
  return (
    <StaffPage back="/me">
      <Title>{t.me.hoursPage.title}</Title>
      <PageSuspense fallback={<OrbLoader size="page" />}>
        <Hours />
      </PageSuspense>
    </StaffPage>
  );
}

async function Hours() {
  const { stylist } = await requireStylist();
  const { db, now } = await getDeps();
  const hours = await getHours(db, stylist.id);
  // Keep the saved every-other-week rhythm: does this week count?
  const anchor = hours.find((h) => h.everyOtherWeek)?.anchorDate;
  const startsWeek =
    anchor && (daysBetween(anchor, mondayOf(now)) / 7) % 2 !== 0
      ? "next"
      : "this";
  return (
    <HoursForm
      startsWeek={startsWeek}
      initial={hours.map((h) => ({
        weekday: h.weekday,
        startTime: h.startTime.slice(0, 5),
        endTime: h.endTime.slice(0, 5),
        everyOtherWeek: h.everyOtherWeek,
      }))}
    />
  );
}
