import Link from "next/link";
import {
  SecondaryButton,
  SecondaryLink,
  TextLink,
} from "@/components/ui/button";
import { CopyLink } from "@/components/ui/copy-link";
import { Title } from "@/components/ui/page";
import { FORWARD, PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { SettingsRow } from "@/components/ui/settings-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { appUrl } from "@/lib/app-url";
import { dayTime } from "@/lib/format";
import { instagramDm, one } from "@/lib/links";
import { timeOffLabel, weekdaySummary } from "@/lib/staff-format";
import { errorText, t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { getHome } from "@/server/stylist/home";
import { signInWithGoogle, signOut } from "../sign-in/actions";
import { AccentPicker } from "./accent-picker";
import { answerPendingAction } from "./actions";
import { ClientLink } from "./client-link";
import { Section, StaffPage } from "./staff-page";

/** S1 stylist home. */
export default function MePage(props: PageProps<"/me">) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.me.label} />}>
      <Home {...props} />
    </PageSuspense>
  );
}

async function Home({ searchParams }: PageProps<"/me">) {
  const error = errorText(one((await searchParams).error));
  const { stylist, isAdmin } = await requireStylist();
  const { db, now } = await getDeps();
  const home = await getHome(db, stylist.id, now);
  const link = `${appUrl()}/${stylist.slug}`;
  const hours = weekdaySummary(home.weekdays);
  const off =
    home.nextTimeOff &&
    timeOffLabel(home.nextTimeOff.startsAt, home.nextTimeOff.endsAt);
  const m = t.me;

  return (
    <StaffPage accent={stylist.accent}>
      <div className="flex flex-col gap-1">
        <Title>{m.hi(stylist.displayName)}</Title>
        {stylist.calendarStatus === "connected" && (
          <p className="m-0">
            {m.calendarLead} <b>{m.connected}</b>
          </p>
        )}
      </div>

      {stylist.calendarStatus === "needs_reconnect" && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-email bg-ink px-[18px] py-3.5 text-paper"
        >
          <b className="font-display text-display-s">{m.reconnectTitle}</b>
          <span className="text-small">{m.reconnectBody}</span>
          <form action={signInWithGoogle}>
            <button
              type="submit"
              className="tap min-h-field rounded-pill bg-paper px-5 text-ink hover:bg-wall"
            >
              {m.reconnect}
            </button>
          </form>
        </div>
      )}
      {stylist.calendarStatus === "none" && (
        <div className="flex flex-col gap-2">
          <p className="m-0">{m.calendarNone}</p>
          <form action={signInWithGoogle}>
            <SecondaryButton type="submit" className="w-full">
              {m.connect}
            </SecondaryButton>
          </form>
        </div>
      )}

      {stylist.status === "draft" && (
        <p className="m-0 rounded-email line-dashed px-4 py-3">{m.draft}</p>
      )}

      {error && (
        <p role="alert" className="m-0 text-small">
          ! {error}
        </p>
      )}
      {home.waiting.length > 0 && (
        <Section title={m.waitingTitle}>
          <p className="m-0 text-small">{m.waitingHint}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {home.waiting.map((b) => {
              const row = m.waitingRow(
                b.serviceName,
                b.clientName,
                dayTime(b.startsAt),
              );
              return (
                <li
                  key={b.id}
                  aria-label={row}
                  className="flex flex-col gap-2 rounded-email line px-4 py-3"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <b>{row}</b>
                    <TextLink href={`/me/b/${b.manageToken}`}>
                      {m.open}
                    </TextLink>
                  </span>
                  {b.pendingExpiresAt && (
                    <span className="text-small text-muted">
                      {m.waitingUntil(dayTime(b.pendingExpiresAt))}
                    </span>
                  )}
                  <form action={answerPendingAction} className="flex gap-2">
                    <input type="hidden" name="bookingId" value={b.id} />
                    <SubmitButton
                      name="answer"
                      value="accept"
                      className="flex-1"
                      arrow={null}
                      pendingLabel={t.pending.answering}
                    >
                      {m.accept}
                    </SubmitButton>
                    <SubmitButton
                      name="answer"
                      value="decline"
                      look="secondary"
                      className="flex-1"
                      arrow={null}
                      pendingLabel={t.pending.answering}
                    >
                      {m.decline}
                    </SubmitButton>
                  </form>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {home.moved.length > 0 && (
        <Section title={m.movedTitle}>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {home.moved.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 line-b py-1"
              >
                <span className="flex flex-col">
                  <span>
                    {m.movedRow(
                      b.clientName,
                      b.serviceName,
                      dayTime(b.startsAt),
                    )}
                  </span>
                  {b.calendarStartsAt && (
                    <span className="text-small">
                      {m.movedHint(b.clientName, dayTime(b.calendarStartsAt))}
                    </span>
                  )}
                </span>
                <TextLink href={`/me/b/${b.manageToken}`}>{m.open}</TextLink>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {home.bounced.length > 0 && (
        <Section title={m.bouncedTitle}>
          <p className="m-0 text-small">{m.bouncedHint}</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {home.bounced.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 line-b py-1"
              >
                <span>
                  {m.bouncedRow(
                    b.clientName,
                    b.serviceName,
                    dayTime(b.startsAt),
                  )}
                </span>
                <span className="flex gap-3">
                  {b.clientHandle && (
                    <TextLink href={instagramDm(b.clientHandle)}>
                      {m.dm}
                    </TextLink>
                  )}
                  <TextLink href={`/me/b/${b.manageToken}`}>{m.open}</TextLink>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Link
        href="/me/add"
        transitionTypes={FORWARD}
        className="tap flex min-h-field items-center justify-between rounded-pill line px-5 font-bold no-underline hover:bg-surface"
      >
        <span>{m.addBooking}</span>
        <span aria-hidden="true">+</span>
      </Link>

      <nav className="flex flex-col line-t">
        <SettingsRow
          href="/me/services"
          title={m.services}
          sub={m.serviceCount(home.serviceCount)}
        />
        <SettingsRow
          href="/me/hours"
          title={m.hours}
          sub={hours ?? m.hoursNone}
        />
        <SettingsRow
          href="/me/time-off"
          title={m.timeOff}
          sub={off ? m.timeOffNext(off.from, off.to) : m.timeOffNone}
        />
      </nav>

      <Section title={m.colour}>
        <AccentPicker accent={stylist.accent} />
      </Section>

      <Section title={m.link}>
        <CopyLink url={link} />
        <p className="m-0 text-small">{m.linkHint}</p>
        <ClientLink base={link} />
      </Section>

      <p className="m-0 text-small text-muted">{m.emailNote}</p>

      <div className="mt-auto flex flex-col gap-2">
        {isAdmin && <SecondaryLink href="/admin">{m.admin}</SecondaryLink>}
        <form action={signOut}>
          <SecondaryButton type="submit" className="w-full">
            {m.signOut}
          </SecondaryButton>
        </form>
      </div>
    </StaffPage>
  );
}
