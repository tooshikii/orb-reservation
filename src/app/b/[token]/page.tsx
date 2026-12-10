import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrimaryLink, SecondaryLink } from "@/components/ui/button";
import { CopyLink } from "@/components/ui/copy-link";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { SummaryCard } from "@/components/ui/summary-card";
import { Toast } from "@/components/ui/toast";
import { googleCalendarUrl } from "@/lib/calendar-links";
import { dayTime, price, time } from "@/lib/format";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { instagramDm, managePath, mapLink, one } from "@/lib/links";
import { t } from "@/messages/en";
import { getBookingByToken } from "@/server/booking/bookings";
import type { BookingErrorCode } from "@/server/booking/errors";
import { getDeps } from "@/server/deps";
import { appUrl, bookingEvent } from "./booking-event";
import { ReminderForm } from "./reminder-form";

/** `/b/{token}`: C4 right after booking (`?booked=1`), C6 my booking later, or the cancelled state. */
export default function BookingRoute(props: PageProps<"/b/[token]">) {
  return (
    <Suspense>
      <BookingPage {...props} />
    </Suspense>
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
        {client.email && <p className="m-0">{t.myBooking.cancelledEmailed}</p>}
        <PrimaryLink href={`/${stylist.slug}`}>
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

  if (one(sp.booked)) {
    const inApp = isInAppBrowser((await headers()).get("user-agent"));
    const event = bookingEvent(view, deps.now);
    const handleOnly = !client.email;
    const pending = booking.status === "pending";
    return (
      <Page accent={stylist.accent}>
        <Header right={t.booked.label} />
        <SummaryCard big>
          {handleOnly && client.instagramHandle && !pending ? (
            <h1 className="m-0 font-display leading-[1.05]">
              <span className="block text-display-xl">
                {t.booked.titleHandleLead}
              </span>
              <span className="block text-display-m">
                {t.booked.titleHandle(client.instagramHandle)}
              </span>
            </h1>
          ) : (
            <Title size="xl">
              {pending ? t.booked.requestTitle : t.booked.title}
            </Title>
          )}
          <p className="m-0">
            <b>{what}</b>
            <br />
            {when}
            <br />
            {price(booking.priceCents, booking.priceFrom)},{" "}
            {t.common.payAtSalon}
          </p>
        </SummaryCard>
        {pending && (
          <p className="m-0">{t.booked.requestBody(stylist.displayName)}</p>
        )}
        <p className="m-0 text-small">
          {salon.address} · <a href={mapLink(salon.address)}>{t.common.map}</a>
        </p>
        {handleOnly ? (
          <div className="flex flex-col gap-2 line-t pt-4">
            <span className="label">{t.booked.linkLabel}</span>
            <p className="m-0 text-small">
              {t.booked.linkBody(stylist.displayName)}
            </p>
            <p className="m-0 text-small font-bold">{t.booked.saveLink}</p>
            <CopyLink url={`${appUrl()}${managePath(booking.manageToken)}`} />
            <p className="m-0 text-label text-muted">
              {t.booked.screenshotTip}
            </p>
            <ReminderForm token={booking.manageToken} />
          </div>
        ) : (
          <p className="m-0">{t.booked.sentTo(client.email ?? "")}</p>
        )}
        <div className="mt-auto flex flex-col gap-2">
          <PrimaryLink
            href={googleCalendarUrl(event)}
            arrow="+"
            target="_blank"
            rel="noopener"
          >
            {t.booked.addGoogle}
          </PrimaryLink>
          {!inApp && (
            <SecondaryLink
              href={`${managePath(booking.manageToken)}/ics`}
              prefetch={false}
            >
              {t.booked.addOther}
            </SecondaryLink>
          )}
        </div>
      </Page>
    );
  }

  return (
    <Page accent={stylist.accent}>
      {toast && <Toast message={toast} />}
      <Header right={t.myBooking.label} />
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
            <SecondaryLink href={`${managePath(booking.manageToken)}/change`}>
              {t.myBooking.changeTime}
            </SecondaryLink>
            <SecondaryLink href={`${managePath(booking.manageToken)}/cancel`}>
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
