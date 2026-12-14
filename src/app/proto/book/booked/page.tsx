import Link from "next/link";
import { notFound } from "next/navigation";
import { Ticket } from "@/app/b/[token]/ticket";
import {
  Morph,
  NavIntercept,
  PageTransition,
} from "../../_components/transitions";
import { STYLIST, serviceById } from "../../_lib/fake-data";
import { serverDelay } from "../../_lib/server-delay";

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

/** C4 booked ticket (fake). The real Ticket; its manage link is blocked in the prototype. */
export default async function ProtoBookedPage({
  searchParams,
}: PageProps<"/proto/book/booked">) {
  const sp = await searchParams;
  const service = serviceById(one(sp.s) ?? "");
  const iso = one(sp.t);
  if (!service || !iso || Number.isNaN(Date.parse(iso))) notFound();
  await serverDelay();
  const startsAt = new Date(iso);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
  const handle = one(sp.ig)?.replace(/^@/, "") || null;
  return (
    <PageTransition>
      <Morph name={`booking-summary-${service.id}`}>
        <NavIntercept>
          <Ticket
            booking={{
              serviceName: service.name,
              priceCents: service.priceCents,
              priceFrom: service.priceFrom,
              startsAt,
              endsAt,
              manageToken: "proto-demo-code",
              status: "confirmed",
            }}
            stylist={{ displayName: STYLIST.displayName }}
            client={{ name: one(sp.name) || "Lena", instagramHandle: handle }}
            contact={handle ? "instagram" : "email"}
            address="Fake Straße 1, 10999 Berlin"
            cutoff={new Date(startsAt.getTime() - 24 * 3_600_000)}
          />
        </NavIntercept>
      </Morph>
      <Link
        href="/proto/book"
        transitionTypes={["nav-back"]}
        prefetch="navigation"
        className="flex min-h-tap items-center self-start text-small"
      >
        ← Book another (back to C1)
      </Link>
    </PageTransition>
  );
}
