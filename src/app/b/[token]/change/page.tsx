import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PickTime } from "@/app/_components/pick-time";
import { dateIn } from "@/domain/time";
import { one } from "@/lib/links";
import { getBookingByToken } from "@/server/booking/bookings";
import { getDeps } from "@/server/deps";

/** C-07 change time: C2 for an existing booking. Its own time counts as free. */
export default function ChangeRoute(props: PageProps<"/b/[token]/change">) {
  return (
    <Suspense>
      <ChangePage {...props} />
    </Suspense>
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
  const d = one(sp.d) ?? dateIn(view.booking.startsAt);
  return (
    <PickTime
      deps={deps}
      stylist={view.stylist}
      service={view.service}
      query={{
        d,
        w: one(sp.w),
        view: one(sp.view),
        m: one(sp.m),
        err: one(sp.err),
        t: one(sp.t),
      }}
      path={`/b/${token}/change`}
      back={`/b/${token}`}
      mode={{ kind: "change", token, bookingId: view.booking.id }}
    />
  );
}
