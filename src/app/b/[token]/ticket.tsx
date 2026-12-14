import type { ReactNode } from "react";
import { MorphCard } from "@/components/ui/morph-card";
import { appUrl } from "@/lib/app-url";
import { day, dayTime, price, time } from "@/lib/format";
import { managePath, mapLink } from "@/lib/links";
import { qrSvg } from "@/lib/qr";
import { t } from "@/messages/en";

/** How the client booked at C3. */
export type Contact = "email" | "instagram";

type Props = {
  booking: {
    serviceId: string;
    serviceName: string;
    priceCents: number;
    priceFrom: boolean;
    startsAt: Date;
    endsAt: Date;
    manageToken: string;
    status: string;
  };
  stylist: { displayName: string };
  client: { name: string; instagramHandle: string | null };
  contact: Contact;
  address: string;
  cutoff: Date;
};

/**
 * C4 booking ticket: one accent card a screenshot alone is enough for.
 * Spec: design/HANDOFF.md "C4 booked ticket". The manage URL stays real text (Live Text, Lens).
 */
export async function Ticket({
  booking,
  stylist,
  client,
  contact,
  address,
  cutoff,
}: Props) {
  const path = managePath(booking.manageToken);
  const url = `${appUrl()}${path}`;
  const host = new URL(appUrl()).host;
  const [prefix, code] = [`${host}/b/`, path.slice("/b/".length)];
  const pending = booking.status === "pending";
  const who =
    contact === "instagram" && client.instagramHandle
      ? `@${client.instagramHandle}`
      : client.name.split(" ")[0];
  const qr = await qrSvg(url, 92);

  return (
    <MorphCard serviceId={booking.serviceId}>
      <section
        aria-label={t.booked.ticket}
        className="relative overflow-hidden rounded-card line bg-accent"
      >
        <div className="flex flex-col gap-3 px-5 pt-5 pb-3.5">
          <h1 className="m-0 font-display text-[26px] leading-[1.08]">
            {pending ? t.booked.requestTitleLead : t.booked.titleHandleLead}
            <br />
            {who}.
          </h1>
          <dl className="m-0 flex flex-col gap-1">
            <Row label={t.booked.rows.when}>
              {day(booking.startsAt)}
              <br />
              {t.booked.timeRange(time(booking.startsAt), time(booking.endsAt))}
              {pending && (
                <span className="block font-normal text-small">
                  {t.booked.confirmsWithin(stylist.displayName)}
                </span>
              )}
            </Row>
            <Row label={t.booked.rows.what}>{booking.serviceName}</Row>
            <Row label={t.booked.rows.with}>
              {t.stylist.title(stylist.displayName)}
            </Row>
            <Row label={t.booked.rows.pay}>
              {t.booked.payAt(price(booking.priceCents, booking.priceFrom))}
            </Row>
            <Row label={t.booked.rows.where}>
              <a
                href={mapLink(address)}
                className="underline underline-offset-4"
              >
                {address}
              </a>
            </Row>
          </dl>
        </div>

        {/* Perforation: dashed rule with a paper notch cut into each side. */}
        <div aria-hidden="true" className="relative mx-[18px]">
          <div className="border-t-[1.5px] border-dashed border-ink" />
          <span className="absolute top-[-11px] left-[-31px] size-[22px] rounded-pill line bg-paper" />
          <span className="absolute top-[-11px] right-[-31px] size-[22px] rounded-pill line bg-paper" />
        </div>

        <div className="flex items-center gap-3 pt-3.5 pr-4 pb-3.5 pl-5">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="label">{t.booked.changeCancel}</span>
            <a
              href={path}
              className="text-[17px] font-bold leading-[1.3] underline underline-offset-4"
            >
              {prefix}
              <br />
              {code}
            </a>
            <span className="text-label">
              {t.booked.until(dayTime(cutoff))}
            </span>
          </div>
          <div
            role="img"
            aria-label={t.booked.qrLabel}
            className="flex-none rounded-[12px] line bg-surface p-1.5 leading-none"
            // SVG from the qrcode library, built from our own URL.
            // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted, generated markup
            dangerouslySetInnerHTML={{ __html: qr }}
          />
        </div>
      </section>
    </MorphCard>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[64px_1fr] items-baseline gap-2">
      <dt className="label">{label}</dt>
      <dd className="m-0 font-bold leading-[1.35]">{children}</dd>
    </div>
  );
}
