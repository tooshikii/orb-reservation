import { describe, expect, it } from "vitest";
import { ActionFailure, failureMessage, unwrap } from "./action-result";

describe("unwrap", () => {
  it("returns data of an ok result", () => {
    expect(unwrap({ ok: true, data: 3 })).toBe(3);
  });

  it("throws an ActionFailure for a failed result", () => {
    const run = () =>
      unwrap({ ok: false, code: "conflict", messageKey: "conflict" });
    expect(run).toThrow(ActionFailure);
    try {
      run();
    } catch (e) {
      expect((e as ActionFailure).code).toBe("conflict");
    }
  });
});

describe("failureMessage", () => {
  it("reads the message for the key", () => {
    expect(
      failureMessage({ ok: false, code: "conflict", messageKey: "conflict" }),
    ).toMatch(/just took this time/);
  });
});
