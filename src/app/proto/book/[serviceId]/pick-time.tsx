"use client";

import { startTransition, useRef, useState, ViewTransition } from "react";
import { TimeGrid } from "@/app/_components/time-grid";
import { DayChip } from "@/components/ui/day-chip";
import { dateLabel, monthName } from "@/lib/format";
import { t } from "@/messages/en";
import { OrbLoader } from "../../_components/orb-loader";
import { NavIntercept } from "../../_components/transitions";
import { freeTimes, window5 } from "../../_lib/fake-data";
import { fakeCall } from "../../_lib/fake-server";
import { useSettings } from "../../_lib/settings";

type Slot = { iso: string; label: string };

/** C2 day chips + slot grid. L2: chosen chip at once, old grid dimmed, inline loader, last tap wins. T4 crossfade. */
export function ProtoPickTime({
  serviceId,
  initialDay,
  initialSlots,
}: {
  serviceId: string;
  initialDay: string;
  initialSlots: Slot[];
}) {
  const { transition } = useSettings();
  const [days] = useState(() => window5(initialDay));
  const [day, setDay] = useState(initialDay);
  const [shown, setShown] = useState({ day: initialDay, slots: initialSlots });
  const last = useRef(0);
  const loading = day !== shown.day;

  async function pick(next: string) {
    if (next === day) return;
    setDay(next);
    const id = ++last.current;
    const slots = await fakeCall(() => freeTimes(next, serviceId), {
      save: false,
    });
    if (id !== last.current) return; // a newer tap won
    const show = () => setShown({ day: next, slots });
    if (transition === "C") show();
    else startTransition(show);
  }

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <span className="label">{monthName(days[0].date)}</span>
        {/* Real DayChip renders a Link; take the click and load in place instead. */}
        <nav
          className="grid grid-cols-5 gap-1.5 text-center"
          onClickCapture={(e) => {
            const a = (e.target as Element).closest("a");
            if (!a) return;
            e.preventDefault();
            e.stopPropagation();
            const d = new URL(a.href).searchParams.get("d");
            if (d) void pick(d);
          }}
        >
          {days.map((d) => (
            <DayChip
              key={d.date}
              date={d.date}
              status={d.status}
              chosen={d.date === day}
              href={`?d=${d.date}`}
            />
          ))}
        </nav>
      </div>

      <div className="relative flex flex-1 flex-col">
        {loading && (
          <div className="absolute inset-x-0 top-0 z-10 flex min-h-7 items-center bg-paper">
            <OrbLoader size="inline" label="Finding free times" />
          </div>
        )}
        <div
          aria-busy={loading || undefined}
          className={`flex flex-1 flex-col gap-4 ${loading ? "proto-dim" : ""}`}
        >
          <ViewTransition
            key={shown.day}
            enter={transition === "C" ? "none" : "grid-xfade"}
            exit={transition === "C" ? "none" : "grid-xfade"}
            default="none"
          >
            <NavIntercept className="flex flex-1 flex-col gap-4">
              <TimeGrid
                heading={t.pickTime.freeOn(dateLabel(shown.day))}
                dayLabel={dateLabel(shown.day)}
                slots={shown.slots}
                mode={{
                  kind: "book",
                  href: `/proto/book/${serviceId}/details?d=${shown.day}`,
                }}
              />
            </NavIntercept>
          </ViewTransition>
        </div>
      </div>
    </>
  );
}
