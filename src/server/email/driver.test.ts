import { describe, expect, it } from "vitest";
import { RecordingEmail, ResendEmail, SmtpEmail } from "@/ports/email";
import { createEmail } from "./driver";

describe("createEmail", () => {
  it("picks the adapter from EMAIL_DRIVER", () => {
    expect(createEmail({})).toBeInstanceOf(RecordingEmail);
    expect(createEmail({ EMAIL_DRIVER: "smtp" })).toBeInstanceOf(SmtpEmail);
    expect(
      createEmail({ EMAIL_DRIVER: "resend", RESEND_API_KEY: "re_x" }),
    ).toBeInstanceOf(ResendEmail);
  });

  it("refuses a bad driver or a missing Resend key", () => {
    expect(() => createEmail({ EMAIL_DRIVER: "pigeon" })).toThrow(/pigeon/);
    expect(() => createEmail({ EMAIL_DRIVER: "resend" })).toThrow(/RESEND/);
  });
});
