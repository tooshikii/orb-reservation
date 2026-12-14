import { describe, expect, it } from "vitest";
import { failureMessage, toastMessage } from "./action-result";

describe("failureMessage", () => {
  it("reads the message for the key", () => {
    expect(
      failureMessage({ ok: false, code: "conflict", messageKey: "conflict" }),
    ).toMatch(/just took this time/);
  });
});

describe("toastMessage", () => {
  const rollback = "Couldn't hide Cut. It's back as it was.";
  it("uses the rollback copy when the error has no copy of its own", () => {
    for (const code of ["db_unavailable", "validation"] as const)
      expect(
        toastMessage({ ok: false, code, messageKey: "generic" }, rollback),
      ).toBe(rollback);
  });
  it("uses the error's own copy otherwise", () => {
    expect(
      toastMessage(
        { ok: false, code: "conflict", messageKey: "conflict" },
        rollback,
      ),
    ).toMatch(/just took this time/);
  });
});
