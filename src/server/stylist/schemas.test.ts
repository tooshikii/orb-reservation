import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/domain/time";
import {
  dmBookingSchema,
  hoursSchema,
  inviteSchema,
  serviceSchema,
  timeOffSchema,
} from "./schemas";

const service = {
  name: " Cut ",
  description: "",
  price: "60",
  priceFrom: false,
  durationMin: "60",
  longService: false,
  hidden: false,
};

describe("serviceSchema (S3)", () => {
  it("turns euros into cents and drops the opening when not long", () => {
    const r = serviceSchema.parse({
      ...service,
      price: "12,50",
      openingMin: "30",
    });
    expect(r).toMatchObject({
      name: "Cut",
      priceCents: 1250,
      durationMin: 60,
      longService: false,
      openingMin: null,
    });
  });

  it("keeps the opening of a long service", () => {
    const r = serviceSchema.parse({
      ...service,
      durationMin: "180",
      longService: true,
      openingMin: "60",
    });
    expect(r).toMatchObject({ longService: true, openingMin: 60 });
  });

  it("refuses an opening under 15 min or within 15 min of the end", () => {
    for (const openingMin of ["10", "50", ""]) {
      const r = serviceSchema.safeParse({
        ...service,
        longService: true,
        openingMin,
      });
      expect(r.success).toBe(false);
      expect(r.error?.issues[0].path).toEqual(["openingMin"]);
    }
  });

  it("refuses a missing name, bad price or zero time", () => {
    expect(serviceSchema.safeParse({ ...service, name: " " }).success).toBe(
      false,
    );
    expect(serviceSchema.safeParse({ ...service, price: "abc" }).success).toBe(
      false,
    );
    expect(
      serviceSchema.safeParse({ ...service, durationMin: "0" }).success,
    ).toBe(false);
  });
});

describe("hoursSchema (S4)", () => {
  it("accepts split shifts on one day", () => {
    const r = hoursSchema.parse({
      startsWeek: "this",
      ranges: [
        {
          weekday: 2,
          startTime: "10:00",
          endTime: "14:00",
          everyOtherWeek: false,
        },
        {
          weekday: 2,
          startTime: "16:00",
          endTime: "20:00",
          everyOtherWeek: true,
        },
      ],
    });
    expect(r.ranges).toHaveLength(2);
  });

  it("refuses an end before the start", () => {
    const r = hoursSchema.safeParse({
      startsWeek: "this",
      ranges: [
        {
          weekday: 2,
          startTime: "14:00",
          endTime: "10:00",
          everyOtherWeek: false,
        },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("refuses overlapping ranges on one day", () => {
    const r = hoursSchema.safeParse({
      startsWeek: "this",
      ranges: [
        {
          weekday: 3,
          startTime: "10:00",
          endTime: "14:00",
          everyOtherWeek: false,
        },
        {
          weekday: 3,
          startTime: "13:00",
          endTime: "18:00",
          everyOtherWeek: false,
        },
      ],
    });
    expect(r.success).toBe(false);
  });
});

describe("timeOffSchema (S5)", () => {
  it("makes whole days run from midnight to the midnight after the last day", () => {
    const r = timeOffSchema.parse({
      kind: "off",
      fromDate: "2027-03-02",
      toDate: "2027-03-04",
      wholeDays: true,
    });
    expect(r.start).toEqual(wallToUtc("2027-03-02", "00:00"));
    expect(r.end).toEqual(wallToUtc("2027-03-05", "00:00"));
  });

  it("uses times when not whole days", () => {
    const r = timeOffSchema.parse({
      kind: "off",
      fromDate: "2027-03-02",
      toDate: "2027-03-02",
      wholeDays: false,
      fromTime: "12:00",
      toTime: "15:00",
      note: " dentist ",
    });
    expect(r).toMatchObject({
      start: wallToUtc("2027-03-02", "12:00"),
      end: wallToUtc("2027-03-02", "15:00"),
      note: "dentist",
    });
  });

  it("extra hours are one day with times", () => {
    const r = timeOffSchema.parse({
      kind: "extra",
      fromDate: "2027-03-01",
      toDate: "2027-03-09",
      wholeDays: true,
      fromTime: "11:00",
      toTime: "15:00",
    });
    expect(r.start).toEqual(wallToUtc("2027-03-01", "11:00"));
    expect(r.end).toEqual(wallToUtc("2027-03-01", "15:00"));
  });

  it("refuses an end before the start", () => {
    const r = timeOffSchema.safeParse({
      kind: "off",
      fromDate: "2027-03-04",
      toDate: "2027-03-02",
      wholeDays: true,
    });
    expect(r.success).toBe(false);
  });
});

describe("dmBookingSchema (S6)", () => {
  const base = {
    name: "Lena",
    serviceId: "7c1f3c2e-8d7a-4b7e-9a51-0e0f3b6f6a11",
    startsAt: "2027-03-02T10:00:00.000Z",
    squeeze: false,
    sendConfirmation: false,
  };

  it("needs an Instagram handle or an email", () => {
    expect(dmBookingSchema.safeParse(base).success).toBe(false);
    expect(
      dmBookingSchema.parse({ ...base, instagramHandle: "@Lena.M" })
        .instagramHandle,
    ).toBe("lena.m");
  });

  it("sends a confirmation only with an email", () => {
    const r = dmBookingSchema.parse({
      ...base,
      instagramHandle: "lena",
      sendConfirmation: true,
    });
    expect(r.sendConfirmation).toBe(false);
  });
});

describe("inviteSchema (A1)", () => {
  const invite = { name: "Kai", email: "Kai@Example.com", slug: "kai" };

  it("normalises email and slug", () => {
    expect(inviteSchema.parse({ ...invite, slug: " Kai " })).toMatchObject({
      email: "kai@example.com",
      slug: "kai",
    });
  });

  it("refuses route names and odd characters as slugs", () => {
    for (const slug of [
      "me",
      "admin",
      "b",
      "api",
      "privacy",
      "sign-in",
      "a b",
      "-x",
    ])
      expect(inviteSchema.safeParse({ ...invite, slug }).success).toBe(false);
  });
});
