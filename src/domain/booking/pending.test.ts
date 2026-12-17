import { describe, expect, it } from "vitest";
import { pendingExpiresAt } from "./pending";

const H = 3_600_000;
const created = new Date("2027-03-01T08:00:00Z");

describe("pendingExpiresAt (OQ-15)", () => {
  it("holds PENDING_HOLD_HOURS when the booking is far off", () => {
    const starts = new Date(created.getTime() + 72 * H);
    expect(pendingExpiresAt(created, starts)).toEqual(
      new Date(created.getTime() + 24 * H),
    );
  });

  it("expires 2 h before start for a booking 13 h ahead", () => {
    const starts = new Date(created.getTime() + 13 * H);
    expect(pendingExpiresAt(created, starts)).toEqual(
      new Date(starts.getTime() - 2 * H),
    );
  });
});
