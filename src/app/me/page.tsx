import Link from "next/link";
import { Suspense } from "react";
import {
  SecondaryButton,
  SecondaryLink,
  TextLink,
} from "@/components/ui/button";
import { CopyLink } from "@/components/ui/copy-link";
import { Title } from "@/components/ui/page";
import { RouteLoader } from "@/components/ui/route-loader";
import { SettingsRow } from "@/components/ui/settings-row";
import { appUrl } from "@/lib/app-url";
import { dayTime } from "@/lib/format";
import { instagramDm } from "@/lib/links";
import { timeOffLabel, weekdaySummary } from "@/lib/staff-format";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { getHome } from "@/server/stylist/home";
import { accentSchema } from "@/server/stylist/schemas";
import { signInWithGoogle, signOut } from "../sign-in/actions";
import { setAccentAction } from "./actions";
import { ClientLink } from "./client-link";
import { Section, StaffPage } from "./staff-page";

/** S1 stylist home. */
export default function MePage() {
  return (
    <Suspense fallback={<RouteLoader right={t.me.label} />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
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
        <form action={setAccentAction} className="flex flex-wrap gap-2">
          {accentSchema.options.map((key) => {
            const on = key === stylist.accent;
            return (
              <button
                key={key}
                type="submit"
                name="accent"
                value={key}
                data-accent={key}
                aria-label={m.accents[key]}
                aria-pressed={on}
                className="tap flex size-tap items-center justify-center rounded-pill line bg-accent font-bold"
              >
                {on && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </form>
        <div className="flex items-center gap-3">
          <span className="flex h-slot shrink-0 items-center whitespace-nowrap rounded-pill line bg-accent px-5 font-bold">
            ✓ 16:00
          </span>
          <span className="text-small">
            {m.colourPreview(m.accents[stylist.accent])}
          </span>
        </div>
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
