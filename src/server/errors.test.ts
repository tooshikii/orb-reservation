import { describe, expect, it } from "vitest";
import { BookingError } from "./booking/errors";
import {
  ConflictError,
  DbUnavailableError,
  toFailure,
  ValidationError,
} from "./errors";

describe("toFailure", () => {
  it("maps a ConflictError to code + message key", () => {
    expect(toFailure(new ConflictError())).toEqual({
      ok: false,
      code: "conflict",
      messageKey: "conflict",
    });
  });

  it("keeps field messages of a ValidationError", () => {
    expect(toFailure(new ValidationError({ name: "Add your name." }))).toEqual({
      ok: false,
      code: "validation",
      messageKey: "validation",
      fields: { name: "Add your name." },
    });
  });

  it("maps a booking race to conflict, other booking errors to their own key", () => {
    expect(toFailure(new BookingError("slot_taken"))).toMatchObject({
      code: "conflict",
      messageKey: "conflict",
    });
    expect(toFailure(new BookingError("past_cutoff"))).toMatchObject({
      code: "booking",
      messageKey: "past_cutoff",
    });
  });

  it("maps lost DB connections to db_unavailable", () => {
    expect(toFailure(new DbUnavailableError())).toMatchObject({
      code: "db_unavailable",
      messageKey: "generic",
    });
    const refused = Object.assign(new Error("connect"), {
      code: "ECONNREFUSED",
    });
    expect(toFailure(refused)).toMatchObject({ code: "db_unavailable" });
    const wrapped = new Error("query failed", {
      cause: { code: "CONNECT_TIMEOUT" },
    });
    expect(toFailure(wrapped)).toMatchObject({ code: "db_unavailable" });
  });

  it("returns null for unknown errors, so they still reach the error page", () => {
    expect(toFailure(new Error("bug"))).toBeNull();
    expect(toFailure("x")).toBeNull();
  });
});
