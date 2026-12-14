import { notFound, redirect } from "next/navigation";
import { PickTimeShell, PickTimeSlots } from "@/app/_components/pick-time";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { dateIn } from "@/domain/time";
import { one } from "@/lib/links";
import { getBookingByToken } from "@/server/booking/bookings";
import { getDeps } from "@/server/deps";

/** C-07 change time: C2 for an existing booking. Its own time counts as free. */
export default function ChangeRoute(props: PageProps<"/b/[token]/change">) {
  return (
    <PageSuspense fallback={<RouteLoader />}>
      <ChangePage {...props} />
    </PageSuspense>
  );
}

async function ChangePage({
  params,
  searchParams,
}: PageProps<"/b/[token]/change">) {
  const { token } = await params;
  const sp = await searchParams;
  const deps = await getDeps();
  const view = await getBookingByToken(deps, token);
  if (!view) notFound();
  if (!view.canChange) redirect(`/b/${token}`);
  const common = {
    stylist: view.stylist,
    service: view.service,
    query: {
      d: one(sp.d) ?? dateIn(view.booking.startsAt),
      w: one(sp.w),
      view: one(sp.view),
      m: one(sp.m),
      err: one(sp.err),
      t: one(sp.t),
    },
    path: `/b/${token}/change`,
    mode: { kind: "change", token, bookingId: view.booking.id } as const,
  };
  return (
    <PickTimeShell {...common} back={`/b/${token}`}>
      <PickTimeSlots {...common} deps={deps} />
    </PickTimeShell>
  );
}
