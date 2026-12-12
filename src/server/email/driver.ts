import {
  type EmailPort,
  RecordingEmail,
  ResendEmail,
  SmtpEmail,
} from "@/ports/email";

type Env = Record<string, string | undefined>;

/** The salon's one sender address. */
export const emailFrom = (env: Env = process.env) =>
  env.EMAIL_FROM || "bookings@orb.test";

/** Email adapter picked by `EMAIL_DRIVER` (`recording` default, `smtp`, `resend`). */
export function createEmail(env: Env = process.env): EmailPort {
  const driver = env.EMAIL_DRIVER || "recording";
  const from = emailFrom(env);
  if (driver === "recording") return new RecordingEmail();
  if (driver === "smtp")
    return new SmtpEmail({
      host: env.SMTP_HOST || "localhost",
      port: Number(env.SMTP_PORT || 1025),
      from,
    });
  if (driver === "resend") {
    if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set.");
    return new ResendEmail({ apiKey: env.RESEND_API_KEY, from });
  }
  throw new Error(
    `Unknown EMAIL_DRIVER=${driver}. Use "recording", "smtp" or "resend".`,
  );
}

const g = globalThis as { __orbEmail?: EmailPort };

/** One adapter per process. */
export function getEmail(): EmailPort {
  g.__orbEmail ??= createEmail();
  return g.__orbEmail;
}
