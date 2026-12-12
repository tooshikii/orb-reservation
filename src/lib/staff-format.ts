import { dateIn } from "@/domain/time";
import { t } from "@/messages/en";
import { day, dayTime, time } from "./format";

/** "Tue to Sat" for a run of ISO weekdays, "Tue, Thu" otherwise, null for none. */
export function weekdaySummary(days: number[]): string | null {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 0) return null;
  const name = (n: number) => t.me.weekdaysShort[n - 1];
  const run = d.every((n, i) => i === 0 || n === d[i - 1] + 1);
  if (run && d.length > 2)
    return t.me.dayRange(name(d[0]), name(d.at(-1) ?? 0));
  return d.map(name).join(", ");
}

const isMidnight = (x: Date) => time(x) === "00:00";

/** Time-off span: whole days as dates (end is exclusive midnight), else with times. */
export function timeOffLabel(start: Date, end: Date) {
  if (isMidnight(start) && isMidnight(end))
    return { from: day(start), to: day(new Date(end.getTime() - 1)) };
  return {
    from: dayTime(start),
    to: dateIn(start) === dateIn(end) ? time(end) : dayTime(end),
  };
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toWall = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Default for a new S4 range: an hour after the day's last range, ending 20:00 or later. Always end > start. */
export function nextRange(lastEnd?: string) {
  if (!lastEnd) return { startTime: "10:00", endTime: "19:00" };
  const start = Math.min(toMin(lastEnd) + 60, 23 * 60);
  const end = Math.min(Math.max(start + 60, 20 * 60), 23 * 60 + 59);
  return { startTime: toWall(start), endTime: toWall(end) };
}
