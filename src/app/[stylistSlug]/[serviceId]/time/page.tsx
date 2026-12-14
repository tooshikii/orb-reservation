import { navigation } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  type PickTimeQuery,
  PickTimeShell,
  PickTimeSlots,
} from "@/app/_components/pick-time";
import { OrbLoader } from "@/components/ui/orb-loader";
import { PageSuspense } from "@/components/ui/page-transition";
import { RouteLoader } from "@/components/ui/route-loader";
import { one } from "@/lib/links";
import { t } from "@/messages/en";
import { cachedStylistService } from "@/server/booking/public-cache";
import { getDeps } from "@/server/deps";

type Props = PageProps<"/[stylistSlug]/[serviceId]/time">;

/** C2 pick a time (C2b with `?view=month`). Card from cache; free times stream in. */
export default function TimeRoute(props: Props) {
  return (
    <PageSuspense fallback={<RouteLoader right={t.pickTime.step} />}>
      <TimePage {...props} />
    </PageSuspense>
  );
}

async function TimePage({ params, searchParams }: Props) {
  const { stylistSlug, serviceId } = await params;
  const sp = await searchParams;
  const found = await cachedStylistService(stylistSlug, serviceId);
  if (!found) notFound();
  const ig = one(sp.ig);
  const base = `/${stylistSlug}/${serviceId}`;
  const query: PickTimeQuery = {
    d: one(sp.d),
    w: one(sp.w),
    view: one(sp.view),
    m: one(sp.m),
    err: one(sp.err),
    t: one(sp.t),
  };
  const common = {
    stylist: found.stylist,
    service: found.service,
    query,
    path: `${base}/time`,
    keep: { ig },
    mode: { kind: "book", detailsPath: `${base}/details` } as const,
  };
  return (
    <PickTimeShell
      {...common}
      back={`/${stylistSlug}${ig ? `?ig=${encodeURIComponent(ig)}` : ""}`}
    >
      <Suspense
        fallback={<OrbLoader size="inline" label={t.loader.findingTimes} />}
      >
        <Slots {...common} />
      </Suspense>
    </PickTimeShell>
  );
}

async function Slots(props: Omit<Parameters<typeof PickTimeSlots>[0], "deps">) {
  await navigation();
  return <PickTimeSlots {...props} deps={await getDeps()} />;
}
