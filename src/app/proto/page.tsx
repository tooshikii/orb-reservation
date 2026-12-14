import Link from "next/link";
import { Page, Title } from "@/components/ui/page";
import { SettingsRow } from "@/components/ui/settings-row";

/** /proto index: links + what to try. */
export default function ProtoIndex() {
  return (
    <Page accent="ice">
      <header className="flex min-h-tap items-center line-b">
        <span className="label">Prototype · not the real app</span>
      </header>
      <Title>Loading, transitions, optimistic</Title>
      <p className="m-0 text-small">
        Fake data, no DB. Use the panel top right to change latency, force a
        failed save, force reduced motion and switch variants. Choices stick
        (localStorage).
      </p>
      <nav className="flex flex-col line-t">
        <SettingsRow
          href="/proto/book"
          title="Client booking"
          sub="C1 → C2 → C3 → C4: L1, L2, L3, slot taken, T1-T4"
        />
        <SettingsRow
          href="/proto/me"
          title="Stylist screens"
          sub="S2 show/hide, S5 time off, S4 hours: O1-O3, rollback toast"
        />
        <SettingsRow
          href="/proto/loaders"
          title="Loaders side by side"
          sub="A, B, C at page and inline sizes"
        />
      </nav>
      <section className="flex flex-col gap-2 text-small">
        <h2 className="label m-0 font-normal">What to try</h2>
        <ul className="m-0 flex flex-col gap-1.5 pl-5">
          <li>Latency 200 ms: no loader should ever flash.</li>
          <li>Latency 800 / 3000 ms: route loader (L1), C2 day change (L2).</li>
          <li>Latency 10000 ms: the 8 s “Still working…” line.</li>
          <li>
            Fail on, then “Book it”: slot-taken box. On /me: rollback toast +
            Try again.
          </li>
          <li>
            Transition A vs B vs C, morph on vs off, on C1 → C2 → C3 → C4 and
            back.
          </li>
          <li>Reduced motion “Force on”: static mark, no slides.</li>
          <li>
            On a phone too, and inside Instagram’s in-app browser (send yourself
            the link).
          </li>
        </ul>
        <p className="m-0 text-muted">
          Notes: <Link href="/proto/book">start the booking flow</Link>. See
          src/app/proto/README.md.
        </p>
      </section>
    </Page>
  );
}
