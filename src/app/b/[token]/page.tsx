import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrimaryLink, SecondaryLink } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { FORWARD, PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { SummaryCard } from "@/components/ui/summary-card";
import { Toast } from "@/components/ui/toast";
import { appUrl } from "@/lib/app-url";
import { bookingEvent } from "@/lib/booking-event";
import { googleCalendarUrl } from "@/lib/calendar-links";
import { dayTime, price, time } from "@/lib/format";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { instagramDm, managePath, mapLink, one } from "@/lib/links";
import { t } from "@/messages/en";
import { getBookingByToken } from "@/server/booking/bookings";
import type { BookingErrorCode } from "@/server/booking/errors";
import { getDeps } from "@/server/deps";
import { currentStylist } from "@/server/stylist/access";
import { ReminderForm } from "./reminder-form";
import { type Contact, Ticket } from "./ticket";

/** `/b/{token}`: C4 right after booking (`?booked=email|instagram`), C6 my booking later, or the cancelled state. */
export default function BookingRoute(props: PageProps<"/b/[token]">) {
  return (
    <PageSuspense fallback={<RouteLoader />}>
      <BookingPage {...props} />
    </PageSuspense>
  );
}

async function BookingPage({ params, searchParams }: PageProps<"/b/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const deps = await getDeps();
  const view = await getBookingByToken(deps, token);
  if (!view) notFound();
  const { booking, stylist, client, salon } = view;
  const err = one(sp.err) as BookingErrorCode | undefined;
  const toast =
    err && err in t.errors
      ? t.errors[err]
      : one(sp.moved)
        ? t.myBooking.moved
        : null;

  if (booking.status === "cancelled") {
    return (
      <Page accent={stylist.accent}>
        <Header right={t.myBooking.label} />
        <Title size="xl">{t.myBooking.cancelledTitle}</Title>
        {booking.contact === "email" && client.email && (
          <p className="m-0">{t.myBooking.cancelledEmailed}</p>
        )}
        <PrimaryLink href={`/${stylist.slug}`} transitionTypes={FORWARD}>
          {t.myBooking.bookAnother}
        </PrimaryLink>
      </Page>
    );
  }

  const what = t.myBooking.withStylist(
    booking.serviceName,
    t.stylist.title(stylist.displayName),
  );
  const when = t.myBooking.when(
    dayTime(booking.startsAt),
    time(booking.endsAt),
  );

  const booked = one(sp.booked);
  if (booked) {
    // How the client booked at C3 (`?booked=email|instagram`). A returning client's record
    // may hold both; old links without it fall back to the record.
    const contact: Contact =
      booked === "email" || booked === "instagram"
        ? booked
        : client.instagramHandle
          ? "instagram"
          : "email";
    const inApp = isInAppBrowser((await headers()).get("user-agent"));
    const event = bookingEvent(view, deps.now);
    const url = `${appUrl()}${managePath(booking.manageToken)}`;
    const pill =
      "tap flex min-h-field items-center justify-center rounded-pill line px-4 no-underline hover:bg-surface";
    return (
      <Page accent={stylist.accent}>
        <Header right={t.booked.headerLabel} />
        <Ticket
          booking={booking}
          stylist={stylist}
          client={client}
          contact={contact}
          address={salon.address}
          cutoff={view.cutoff}
        />
        <div
          role="note"
          className="flex flex-col gap-1 rounded-email bg-ink px-[18px] py-3.5 text-paper"
        >
          <span className="font-display text-display-s leading-[1.2]">
            {t.booked.screenshot}
          </span>
          <span className="text-small leading-[1.45]">
            {t.booked.screenshotBody}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <CopyButton text={url} label={t.booked.copyLink} />
          {inApp ? (
            <a
              href={googleCalendarUrl(event)}
              target="_blank"
              rel="noopener"
              className={pill}
            >
              {t.booked.calendar}
            </a>
          ) : (
            <details className="group relative">
              <summary className={`${pill} cursor-pointer list-none`}>
                {t.booked.calendar}
              </summary>
              <div className="absolute right-0 z-10 mt-2 flex w-max flex-col rounded-email line bg-paper p-2">
                <a
                  href={googleCalendarUrl(event)}
                  target="_blank"
                  rel="noopener"
                  className="tap flex min-h-tap items-center px-3"
                >
                  {t.booked.addGoogle}
                </a>
                <a
                  href={`${managePath(booking.manageToken)}/ics`}
                  className="tap flex min-h-tap items-center px-3"
                >
                  {t.booked.addOther}
                </a>
              </div>
            </details>
          )}
        </div>
        {contact === "email" && client.email ? (
          <p className="m-0 text-small">{t.booked.sentTo(client.email)}</p>
        ) : (
          <ReminderForm token={booking.manageToken} />
        )}
        {contact === "instagram" && stylist.instagramHandle && (
          <p className="-mt-3 text-small text-muted">
            {t.booked.dmToo(stylist.displayName)}
          </p>
        )}
      </Page>
    );
  }

  // S-08: the booking's own stylist, signed in, may move or cancel it at any time.
  const own = (await currentStylist())?.id === booking.stylistId;

  return (
    <Page accent={stylist.accent}>
      {toast && <Toast message={toast} />}
      <Header right={t.myBooking.label} />
      {own && (
        <div className="flex flex-col rounded-email line-dashed px-4 py-2">
          <span className="text-small">{t.me.booking.asStylist}</span>
          <Link
            href={`/me${managePath(booking.manageToken)}`}
            className="flex min-h-tap items-center font-bold"
          >
            {t.me.booking.openAsStylist}
          </Link>
        </div>
      )}
      <SummaryCard>
        <b>{what}</b>
        <span className="text-small">{when}</span>
        <span className="text-small">
          {price(booking.priceCents, booking.priceFrom)} · {salon.address}
        </span>
      </SummaryCard>
      <p className="m-0">{t.myBooking.bookedFor(client.name)}</p>
      {booking.status === "pending" && (
        <p className="m-0">{t.myBooking.pending}</p>
      )}
      {view.canChange ? (
        <>
          <div className="flex flex-col gap-2">
            <SecondaryLink
              href={`${managePath(booking.manageToken)}/change`}
              transitionTypes={FORWARD}
            >
              {t.myBooking.changeTime}
            </SecondaryLink>
            <SecondaryLink
              href={`${managePath(booking.manageToken)}/cancel`}
              transitionTypes={FORWARD}
            >
              {t.myBooking.cancel}
            </SecondaryLink>
          </div>
          <p className="m-0 text-small">
            {t.myBooking.canChangeUntil(dayTime(view.cutoff))}
          </p>
        </>
      ) : (
        <p className="m-0">
          {t.myBooking.tooLate}{" "}
          {stylist.instagramHandle && (
            <a href={instagramDm(stylist.instagramHandle)}>
              {t.common.messageOnInstagram(stylist.displayName)}
            </a>
          )}
        </p>
      )}
      <p className="m-0 mt-auto text-small">
        <a href={mapLink(salon.address)}>{t.common.map}</a> ·{" "}
        <Link href="/privacy">{t.common.privacy}</Link>
      </p>
    </Page>
  );
}
