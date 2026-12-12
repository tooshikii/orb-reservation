import { describe, expect, it } from "vitest";
import { googleCalendarUrl, icsEvent } from "./calendar-links";

const event = {
  uid: "b1",
  title: "Cut with Sei",
  start: new Date("2027-03-09T09:00:00Z"),
  end: new Date("2027-03-09T10:00:00Z"),
  location: "Musterstraße 1, 10999 Berlin; 2nd floor",
  description: "Change or cancel: https://orb.test/b/abc",
  now: new Date("2027-03-01T08:00:00Z"),
};

describe("googleCalendarUrl", () => {
  it("builds a template link with UTC dates", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.origin).toBe("https://calendar.google.com");
    expect(url.searchParams.get("dates")).toBe(
      "20270309T090000Z/20270309T100000Z",
    );
    expect(url.searchParams.get("text")).toBe("Cut with Sei");
  });
});

describe("icsEvent", () => {
  it("writes one VEVENT with escaped text and CRLF lines", () => {
    const ics = icsEvent(event);
    expect(ics.split("\r\n")).toContain("DTSTART:20270309T090000Z");
    expect(ics).toContain(
      "LOCATION:Musterstraße 1\\, 10999 Berlin\\; 2nd floor",
    );
    expect(ics).toContain("UID:b1@orb");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
  });
});
