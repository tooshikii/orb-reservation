import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PickTime } from "@/app/_components/pick-time";
import { one } from "@/lib/links";
import { getStylistService } from "@/server/booking/bookings";
import { getDeps } from "@/server/deps";

/** C2 pick a time (C2b with `?view=month`). */
export default function TimeRoute(
  props: PageProps<"/[stylistSlug]/[serviceId]/time">,
) {
  return (
    <Suspense>
      <TimePage {...props} />
    </Suspense>
  );
}

async function TimePage({
  params,
  searchParams,
}: PageProps<"/[stylistSlug]/[serviceId]/time">) {
  const { stylistSlug, serviceId } = await params;
  const sp = await searchParams;
  const deps = await getDeps();
  const found = await getStylistService(deps, stylistSlug, serviceId);
  if (!found) notFound();
  const ig = one(sp.ig);
  const base = `/${stylistSlug}/${serviceId}`;
  return (
    <PickTime
      deps={deps}
      stylist={found.stylist}
      service={found.service}
      query={{
        d: one(sp.d),
        w: one(sp.w),
        view: one(sp.view),
        m: one(sp.m),
        err: one(sp.err),
        t: one(sp.t),
      }}
      path={`${base}/time`}
      keep={{ ig }}
      back={`/${stylistSlug}${ig ? `?ig=${encodeURIComponent(ig)}` : ""}`}
      mode={{ kind: "book", detailsPath: `${base}/details` }}
    />
  );
}
