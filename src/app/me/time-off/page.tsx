import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { dateIn } from "@/domain/time";
import { timeOffLabel } from "@/lib/staff-format";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { listTimeOff } from "@/server/stylist/time-off";
import { StaffPage } from "../staff-page";
import { TimeOffList } from "./time-off-list";

/** S5 time off: coming up (with Remove), then the add form. */
export default function TimeOffRoute() {
  return (
    <StaffPage back="/me">
      <Title>{t.me.timeOffPage.title}</Title>
      <PageSuspense fallback={<OrbLoader size="page" />}>
        <TimeOff />
      </PageSuspense>
    </StaffPage>
  );
}

async function TimeOff() {
  const { stylist } = await requireStylist();
  const { db, now } = await getDeps();
  const list = await listTimeOff(db, stylist.id, now);
  return (
    <>
      <TimeOffList
        today={dateIn(now)}
        rows={list.map((x) => {
          const l = timeOffLabel(x.startsAt, x.endsAt);
          return {
            id: x.id,
            kind: x.kind,
            span: l.from === l.to ? l.from : `${l.from} – ${l.to}`,
            note: x.note,
          };
        })}
      />
      <p className="m-0 text-small text-muted">
        {t.me.timeOffPage.calendarHint}
      </p>
    </>
  );
}
