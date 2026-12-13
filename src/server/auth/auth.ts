import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { storeGoogleToken } from "./google-tokens";
import { googleConfigured } from "./sign-in-options";

/** Google consent covers sign-in and calendar (integrations.md "Sign-in"). */
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
];

/** Better Auth for stylists and admin. Invite-only; refresh token lives on `stylist` (ADR 0001). */
export function createAuth(db: Db) {
  const instance = betterAuth({
    secret: process.env.AUTH_SECRET,
    baseURL: process.env.APP_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: s.user,
        session: s.session,
        account: s.account,
        verification: s.verification,
      },
    }),
    advanced: { database: { generateId: false } },
    user: {
      additionalFields: {
        role: { type: "string", input: false, required: false },
      },
    },
    account: {
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    // Registered only with both keys: an empty client id crashes the sign-in button.
    socialProviders: googleConfigured()
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
            scope: GOOGLE_SCOPES,
            accessType: "offline",
            prompt: "select_account consent",
            disableSignUp: true,
          },
        }
      : {},
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            throw new APIError("FORBIDDEN", {
              message: "Ask the salon admin for an invite.",
            });
          },
        },
      },
      account: {
        create: { after: (a) => moveToken(a) },
        update: { after: (a) => moveToken(a) },
      },
    },
    plugins: [nextCookies()],
  });

  /** Keeps one token copy: on the stylist row, encrypted with our key. */
  async function moveToken(a: {
    id: string;
    userId: string;
    providerId: string;
    refreshToken?: string | null;
  }) {
    if (!(await storeGoogleToken(db, a))) return;
    const ctx = await instance.$context;
    await ctx.internalAdapter.updateAccount(a.id, {
      refreshToken: null,
      accessToken: null,
    });
  }

  return instance;
}

export type Auth = ReturnType<typeof createAuth>;
