import { notFound, redirect } from "next/navigation";
import { cancelAction } from "@/app/actions/booking";
import { BottomBar } from "@/components/ui/button";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { BACK, PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import {
  PendingFieldset,
  PendingSecondaryLink,
  SubmitButton,
} from "@/components/ui/submit-button";
import { day, time } from "@/lib/format";
import { t } from "@/messages/en";
import { getBookingByToken } from "@/server/booking/bookings";
import { getDeps } from "@/server/deps";

/** C7 cancel. */
export default function CancelRoute(props: PageProps<"/b/[token]/cancel">) {
  return (
    <PageSuspense fallback={<RouteLoader />}>
      <CancelPage {...props} />
    </PageSuspense>
  );
}

async function CancelPage({ params }: PageProps<"/b/[token]/cancel">) {
  const { token } = await params;
  const view = await getBookingByToken(await getDeps(), token);
  if (!view) notFound();
  if (!view.canChange) redirect(`/b/${token}`);
  const { booking, stylist } = view;

  return (
    <Page accent={stylist.accent}>
      <Header back={`/b/${token}`} right={t.cancel.label} />
      <Title>
        {t.cancel.title(
          booking.serviceName,
          day(booking.startsAt),
          time(booking.startsAt),
        )}
      </Title>
      <p className="m-0">{t.cancel.freesTime(stylist.displayName)}</p>
      <form action={cancelAction} className="flex flex-1 flex-col gap-4">
        <input type="hidden" name="token" value={token} />
        <PendingFieldset className="flex flex-col gap-4">
          <label htmlFor="reason" className="label">
            {t.cancel.reason}
          </label>
          <textarea
            id="reason"
            name="reason"
            maxLength={500}
            rows={3}
            className="rounded-card line bg-surface p-4"
          />
        </PendingFieldset>
        <BottomBar>
          <SubmitButton pendingLabel={t.pending.cancelling}>
            {t.cancel.confirm}
          </SubmitButton>
          <PendingSecondaryLink href={`/b/${token}`} transitionTypes={BACK}>
            {t.cancel.keep}
          </PendingSecondaryLink>
        </BottomBar>
      </form>
    </Page>
  );
}
