import { describe, expect, it } from "vitest";
import {
  dbHost,
  remoteSeedRefusal,
  SEED_EMAILS,
  seedEmails,
  seedOptionsFromEnv,
} from "./seed-options";

describe("seedEmails", () => {
  it("defaults to the .test logins", () => {
    expect(seedEmails({})).toEqual({
      admin: SEED_EMAILS.admin,
      stylist: SEED_EMAILS.stylist,
    });
  });

  it("trims and lowercases", () => {
    expect(
      seedEmails({ adminEmail: "  Boss@Example.COM ", stylistEmail: "S@x.de" }),
    ).toEqual({ admin: "boss@example.com", stylist: "s@x.de" });
  });

  it("refuses invalid emails", () => {
    expect(() => seedEmails({ adminEmail: "not-an-email" })).toThrow();
  });

  it("refuses equal emails, also after normalising", () => {
    expect(() =>
      seedEmails({ adminEmail: "a@x.de", stylistEmail: " A@X.de" }),
    ).toThrow(/must differ/);
    expect(() => seedEmails({ adminEmail: SEED_EMAILS.stylist })).toThrow(
      /must differ/,
    );
  });
});

describe("seedOptionsFromEnv", () => {
  it("defaults to demo with no email overrides", () => {
    expect(seedOptionsFromEnv({})).toEqual({
      mode: "demo",
      adminEmail: undefined,
      stylistEmail: undefined,
    });
  });

  it("treats empty values as unset", () => {
    expect(
      seedOptionsFromEnv({
        SEED_MODE: "",
        SEED_ADMIN_EMAIL: "",
        SEED_STYLIST_EMAIL: " ",
      }),
    ).toEqual({ mode: "demo", adminEmail: undefined, stylistEmail: undefined });
  });

  it("reads mode and emails", () => {
    expect(
      seedOptionsFromEnv({
        SEED_MODE: "staging",
        SEED_ADMIN_EMAIL: "a@x.de",
        SEED_STYLIST_EMAIL: "s@x.de",
      }),
    ).toEqual({
      mode: "staging",
      adminEmail: "a@x.de",
      stylistEmail: "s@x.de",
    });
  });

  it("refuses an unknown mode", () => {
    expect(() => seedOptionsFromEnv({ SEED_MODE: "prod" })).toThrow();
  });
});

describe("remote seed guard", () => {
  const remote =
    "postgresql://postgres.abc:s3cret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres";

  it("allows local and docker-compose hosts", () => {
    for (const url of [
      "postgres://orb:orb@localhost:5432/orb",
      "postgres://orb:orb@127.0.0.1:5432/orb",
      "postgres://orb:orb@[::1]:5432/orb",
      "postgres://orb:orb@postgres:5432/orb",
    ])
      expect(remoteSeedRefusal(url, {})).toBeNull();
  });

  it("refuses a remote host and names it without the password", () => {
    const msg = remoteSeedRefusal(remote, {});
    expect(msg).toContain("aws-0-eu-west-1.pooler.supabase.com");
    expect(msg).toContain("SEED_ALLOW_REMOTE=1");
    expect(msg).not.toContain("s3cret");
  });

  it("allows a remote host with SEED_ALLOW_REMOTE=1 only", () => {
    expect(remoteSeedRefusal(remote, { SEED_ALLOW_REMOTE: "1" })).toBeNull();
    expect(
      remoteSeedRefusal(remote, { SEED_ALLOW_REMOTE: "true" }),
    ).not.toBeNull();
  });

  it("dbHost drops user and password", () => {
    expect(dbHost(remote)).toBe("aws-0-eu-west-1.pooler.supabase.com");
  });
});
