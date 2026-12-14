import { Suspense } from "react";
import { OrbLoader } from "@/components/ui/orb-loader";
import { Title } from "@/components/ui/page";
import { dateIn } from "@/domain/time";
import { timeOffLabel } from "@/lib/staff-format";
import { t } from "@/messages/en";
import { getDeps } from "@/server/deps";
import { requireStylist } from "@/server/stylist/access";
import { listTimeOff } from "@/server/stylist/time-off";
import { removeTimeOffAction } from "../actions";
import { Section, StaffPage } from "../staff-page";
import { TimeOffForm } from "./time-off-form";

/** S5 time off: coming up (with Remove), then the add form. */
export default function TimeOffRoute() {
  return (
    <StaffPage back="/me">
      <Title>{t.me.timeOffPage.title}</Title>
      <Suspense fallback={<OrbLoader size="page" />}>
        <TimeOff />
      </Suspense>
    </StaffPage>
  );
}

async function TimeOff() {
  const { stylist } = await requireStylist();
  const { db, now } = await getDeps();
  const list = await listTimeOff(db, stylist.id, now);
  const c = t.me.timeOffPage;
  return (
    <>
      <Section title={c.comingUp}>
        {list.length === 0 ? (
          <p className="m-0">{c.none}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0 line-t">
            {list.map((x) => {
              const l = timeOffLabel(x.startsAt, x.endsAt);
              const span = l.from === l.to ? l.from : `${l.from} – ${l.to}`;
              return (
                <li
                  key={x.id}
                  className="flex items-center justify-between gap-2 line-b py-2"
                >
                  <span className="flex flex-col">
                    <b>
                      {x.kind === "off" ? c.offRow : c.extraRow} · {span}
                    </b>
                    {x.note && (
                      <span className="text-small text-muted">{x.note}</span>
                    )}
                  </span>
                  <form action={removeTimeOffAction}>
                    <input type="hidden" name="id" value={x.id} />
                    <button
                      type="submit"
                      aria-label={`${c.remove} ${span}`}
                      className="tap min-h-tap shrink-0 whitespace-nowrap rounded-pill line px-4 hover:bg-surface"
                    >
                      {c.remove}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <TimeOffForm today={dateIn(now)} />
      <p className="m-0 text-small text-muted">{c.calendarHint}</p>
    </>
  );
}
