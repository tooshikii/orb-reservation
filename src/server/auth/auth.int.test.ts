import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import * as s from "@/db/schema";
import { seed } from "@/db/seed";
import { createAuth } from "./auth";
import { testSessionCookies } from "./test-login";
import { decryptToken } from "./token-crypto";

const { db, close } = createDb(
  process.env.TEST_DATABASE_URL ?? "postgres://orb:orb@localhost:5432/orb_test",
);
afterAll(close);

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long!";
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  process.env.APP_URL = "http://localhost:3210";
});
beforeEach(() => seed(db));

const auth = () => createAuth(db);

async function seiUser() {
  const [u] = await db
    .select()
    .from(s.user)
    .where(eq(s.user.email, "sei@orb.test"));
  return u;
}

describe("no self sign-up", () => {
  it("refuses to create a user the admin did not invite", async () => {
    const ctx = await auth().$context;
    await expect(
      ctx.internalAdapter.createUser(
        {
          email: "stranger@example.com",
          name: "Stranger",
          emailVerified: true,
        },
        { method: "oauth" },
      ),
    ).rejects.toThrow();
    const rows = await db
      .select()
      .from(s.user)
      .where(eq(s.user.email, "stranger@example.com"));
    expect(rows).toHaveLength(0);
  });
});

describe("Google account link", () => {
  it("moves the refresh token, encrypted, onto the stylist", async () => {
    const u = await seiUser();
    const ctx = await auth().$context;
    await ctx.internalAdapter.createAccount({
      userId: u.id,
      providerId: "google",
      accountId: "g-123",
      accessToken: "ya29.access",
      refreshToken: "1//refresh",
      scope: "openid email",
    });

    const [st] = await db
      .select()
      .from(s.stylist)
      .where(eq(s.stylist.userId, u.id));
    expect(st.calendarStatus).toBe("connected");
    expect(st.googleCalendarId).toBe("primary");
    expect(st.googleRefreshToken).not.toContain("refresh");
    expect(decryptToken(st.googleRefreshToken ?? "")).toBe("1//refresh");

    const [acc] = await db
      .select()
      .from(s.account)
      .where(eq(s.account.userId, u.id));
    expect(acc.refreshToken).toBeNull();
    expect(acc.accessToken).toBeNull();
  });

  it("a later sign-in with a new token reconnects", async () => {
    const u = await seiUser();
    await db
      .update(s.stylist)
      .set({ calendarStatus: "needs_reconnect" })
      .where(eq(s.stylist.userId, u.id));
    const ctx = await auth().$context;
    const acc = await ctx.internalAdapter.createAccount({
      userId: u.id,
      providerId: "google",
      accountId: "g-123",
    });
    await ctx.internalAdapter.updateAccount(acc.id, {
      refreshToken: "1//newer",
    });
    const [st] = await db
      .select()
      .from(s.stylist)
      .where(eq(s.stylist.userId, u.id));
    expect(st.calendarStatus).toBe("connected");
    expect(decryptToken(st.googleRefreshToken ?? "")).toBe("1//newer");
  });

  it("an update without a token keeps the stored one", async () => {
    const u = await seiUser();
    const ctx = await auth().$context;
    const acc = await ctx.internalAdapter.createAccount({
      userId: u.id,
      providerId: "google",
      accountId: "g-123",
      refreshToken: "1//first",
    });
    await ctx.internalAdapter.updateAccount(acc.id, { scope: "openid" });
    const [st] = await db
      .select()
      .from(s.stylist)
      .where(eq(s.stylist.userId, u.id));
    expect(decryptToken(st.googleRefreshToken ?? "")).toBe("1//first");
  });
});

describe("test login", () => {
  it("makes a session cookie that Better Auth accepts", async () => {
    const a = auth();
    const cookies = await testSessionCookies(a, db, "sei@orb.test");
    expect(cookies).not.toBeNull();
    const header = (cookies ?? [])
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    const session = await a.api.getSession({
      headers: new Headers({ cookie: header }),
    });
    expect(session?.user.email).toBe("sei@orb.test");
  });

  it("knows no one who is not in the DB", async () => {
    expect(await testSessionCookies(auth(), db, "nobody@orb.test")).toBeNull();
  });
});
