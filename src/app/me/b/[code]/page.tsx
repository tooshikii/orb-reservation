import { notFound } from "next/navigation";
import { PrimaryButton, SecondaryLink, TextLink } from "@/components/ui/button";
import { Title } from "@/components/ui/page";
import { BACK, PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { SummaryCard } from "@/components/ui/summary-card";
import { Toast } from "@/components/ui/toast";
import { dateIn } from "@/domain/time";
import { dayTime, price, time } from "@/lib/format";
import { instagramDm, managePath, one } from "@/lib/links";
import { t } from "@/messages/en";
import { getStylistBooking } from "@/server/booking/stylist-bookings";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { cancelBookingAction } from "../../actions";
import { Section, StaffPage } from "../../staff-page";
import { MoveForm } from "./move-form";

/** S-08: the stylist's view of one booking: move (no cut-off) or cancel. `?cancel=1` asks to confirm. */
export default function StylistBookingRoute(props: PageProps<"/me/b/[code]">) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.me.label} />}>
      <StylistBooking {...props} />
    </PageSuspense>
  );
}

async function StylistBooking({
  params,
  searchParams,
}: PageProps<"/me/b/[code]">) {
  const { code } = await params;
  const sp = await searchParams;
  const { stylist } = await requireStylist();
  const view = await getStylistBooking(await getDeps(), stylist.id, code);
  if (!view) notFound();
  const { booking: b, client } = view;
  const c = t.me.booking;
  const path = `/me${managePath(b.manageToken)}`;
  const done = one(sp.done);
  const errorKey = one(sp.error);
  const error =
    errorKey && errorKey in t.errors
      ? t.errors[errorKey as keyof typeof t.errors]
      : null;
  const when = dayTime(b.startsAt);
  const contact = [
    client.instagramHandle && `@${client.instagramHandle}`,
    client.email,
  ]
    .filter(Boolean)
    .join(" · ");
  const emailsClient = b.contact === "email" && !!client.email;

  if (one(sp.cancel) && b.status !== "cancelled")
    return (
      <StaffPage back={path} accent={stylist.accent}>
        <Title>{c.cancelTitle(b.serviceName, client.name, when)}</Title>
        <p className="m-0">
          {emailsClient
            ? c.cancelEmail(client.name)
            : c.cancelNoEmail(client.name)}
        </p>
        <form action={cancelBookingAction} className="flex flex-col gap-2">
          <input type="hidden" name="code" value={b.manageToken} />
          <input type="hidden" name="bookingId" value={b.id} />
          <PrimaryButton>{c.cancelConfirm}</PrimaryButton>
          <SecondaryLink href={path} transitionTypes={BACK}>
            {c.keep}
          </SecondaryLink>
        </form>
      </StaffPage>
    );

  return (
    <StaffPage back="/me" accent={stylist.accent}>
      {done === "moved" && <Toast message={c.moved} />}
      <Title>{c.title}</Title>
      {error && <p className="m-0 text-small">! {error}</p>}
      <SummaryCard>
        <b>{b.serviceName}</b>
        <span className="text-small">
          {t.myBooking.when(when, time(b.endsAt))} ·{" "}
          {price(b.priceCents, b.priceFrom)}
        </span>
        <span className="text-small">{c.status[b.status]}</span>
      </SummaryCard>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="label self-center">{c.client}</dt>
        <dd className="m-0">{client.name}</dd>
        <dt className="label self-center">{c.contact}</dt>
        <dd className="m-0">
          {client.instagramHandle ? (
            <TextLink href={instagramDm(client.instagramHandle)}>
              {contact}
            </TextLink>
          ) : (
            contact
          )}
        </dd>
        {b.note && (
          <>
            <dt className="label">{c.note}</dt>
            <dd className="m-0">{b.note}</dd>
          </>
        )}
      </dl>
      {b.status === "cancelled" ? (
        <p className="m-0 font-bold">{c.cancelled}</p>
      ) : (
        <>
          <Section title={c.move}>
            <MoveForm
              code={b.manageToken}
              bookingId={b.id}
              serviceId={b.serviceId}
              date={dateIn(b.startsAt)}
            />
          </Section>
          <SecondaryLink href={`${path}?cancel=1`}>{c.cancel}</SecondaryLink>
        </>
      )}
    </StaffPage>
  );
}
