import { Suspense } from "react";
import {
  SecondaryButton,
  SecondaryLink,
  TextLink,
} from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { bookingRules } from "@/config/booking-rules";
import { dateIn } from "@/domain/time";
import { dateLabel } from "@/lib/format";
import { t } from "@/messages/en";
import { getSalonSettings, listStylists } from "@/server/admin/admin";
import { getDeps } from "@/server/deps";
import { requireAdmin } from "@/server/stylist/access";
import { Section, StaffPage } from "../me/staff-page";
import { signOut } from "../sign-in/actions";
import {
  addClosedDateAction,
  removeClosedDateAction,
  setApprovalAction,
} from "./actions";
import { InviteForm, SalonForm } from "./forms";

/** A1 admin: stylists, invite, salon, closed days, rules (read-only), approval switch. */
export default function AdminRoute() {
  return (
    <StaffPage label={t.admin.label}>
      <Title>{t.admin.title}</Title>
      <Suspense fallback={<OrbLoader size="page" />}>
        <Admin />
      </Suspense>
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
        {salon.closedDates.length === 0 ? (
          <p className="m-0">{a.noClosed}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {salon.closedDates.map((d) => (
              <li
                key={d}
                className="flex items-center justify-between line-b py-1"
              >
                <span>{dateLabel(d)}</span>
                <form action={removeClosedDateAction}>
                  <input type="hidden" name="date" value={d} />
                  <button
                    type="submit"
                    aria-label={a.removeClosed(dateLabel(d))}
                    className="tap flex size-tap items-center justify-center rounded-pill line hover:bg-surface"
                  >
                    ×
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addClosedDateAction} className="flex items-end gap-2">
          <div className="flex-1">
            <Field
              id="closed-date"
              name="date"
              type="date"
              min={dateIn(now)}
              label={t.me.timeOffPage.day}
              required
            />
          </div>
          <SecondaryButton type="submit">{a.addClosed}</SecondaryButton>
        </form>
      </Section>

      <Section title={a.rules}>
        <ul className="m-0 flex flex-col gap-1 pl-5">
          {a.rulesList(bookingRules).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Section>

      <Section title={a.approval}>
        <p className="m-0">
          {salon.bookingApproval ? a.approvalOn : a.approvalOff}
        </p>
        <form action={setApprovalAction}>
          <input
            type="hidden"
            name="on"
            value={salon.bookingApproval ? "0" : "1"}
          />
          <SecondaryButton
            type="submit"
            className="w-full"
            aria-pressed={salon.bookingApproval}
          >
            {salon.bookingApproval ? a.turnOff : a.turnOn}
          </SecondaryButton>
        </form>
      </Section>

      <form action={signOut} className="mt-auto">
        <SecondaryButton type="submit" className="w-full">
          {t.me.signOut}
        </SecondaryButton>
      </form>
    </>
  );
}
