import {
  SecondaryButton,
  SecondaryLink,
  TextLink,
} from "@/components/ui/button";
import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { PageSuspense } from "@/components/ui/page-transition";
import { bookingRules } from "@/config/booking-rules";
import { dateIn } from "@/domain/time";
import { t } from "@/messages/en";
import { getSalonSettings, listStylists } from "@/server/admin/admin";
import { getDeps } from "@/server/deps";
import { requireAdmin } from "@/server/stylist/access";
import { Section, StaffPage } from "../me/staff-page";
import { signOut } from "../sign-in/actions";
import { InviteForm, SalonForm } from "./forms";
import { ApprovalSwitch, ClosedDays } from "./salon-switches";

/** A1 admin: stylists, invite, salon, closed days, rules (read-only), approval switch. */
export default function AdminRoute() {
  return (
    <StaffPage label={t.admin.label}>
      <Title>{t.admin.title}</Title>
      <PageSuspense fallback={<OrbLoader size="page" />}>
        <Admin />
      </PageSuspense>
    </StaffPage>
  );
}

async function Admin() {
  const staff = await requireAdmin();
  const { db, now } = await getDeps();
  const [stylists, salon] = await Promise.all([
    listStylists(db),
    getSalonSettings(db),
  ]);
  const a = t.admin;

  return (
    <>
      {staff.stylist && <SecondaryLink href="/me">{a.myHome}</SecondaryLink>}

      <Section title={a.stylists}>
        <ul className="m-0 flex list-none flex-col p-0 line-t">
          {stylists.map((x) => (
            <li
              key={x.id}
              className="flex flex-col line-b py-2"
              aria-label={x.displayName}
            >
              <span className="flex items-center justify-between gap-2">
                <b>
                  {x.displayName}{" "}
                  <span
                    className={`ml-1 rounded-pill px-2 text-label uppercase ${x.status === "live" ? "line" : "line-dashed"}`}
                  >
                    {x.status === "live" ? a.live : a.draft}
                  </span>
                </b>
                <TextLink href={`/${x.slug}`}>{a.openPage}</TextLink>
              </span>
              <span className="text-small text-muted">
                {a.state(
                  a.calendar[x.calendarStatus],
                  x.serviceCount,
                  x.hoursSet,
                )}
              </span>
              <span className="text-small text-muted">{x.email}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={a.invite}>
        <InviteForm />
      </Section>

      <Section title={a.salon}>
        <SalonForm address={salon.address} directions={salon.directions} />
      </Section>

      <Section title={a.closedDays}>
        <ClosedDays dates={salon.closedDates} today={dateIn(now)} />
      </Section>

      <Section title={a.rules}>
        <ul className="m-0 flex flex-col gap-1 pl-5">
          {a.rulesList(bookingRules).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Section>

      <Section title={a.approval}>
        <ApprovalSwitch on={salon.bookingApproval} />
      </Section>

      <form action={signOut} className="mt-auto">
        <SecondaryButton type="submit" className="w-full">
          {t.me.signOut}
        </SecondaryButton>
      </form>
    </>
  );
}
