import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { encryptToken } from "./token-crypto";

/** Google sign-in result for the account hooks. */
export type GoogleAccount = {
  userId: string;
  providerId: string;
  refreshToken?: string | null;
};

/**
 * Saves a Google refresh token, encrypted, on the user's stylist row and marks the calendar connected.
 * Returns true when it stored one (the caller then blanks the `account` copy).
 */
export async function storeGoogleToken(
  db: Db,
  account: GoogleAccount,
): Promise<boolean> {
  if (account.providerId !== "google" || !account.refreshToken) return false;
  await db
    .update(s.stylist)
    .set({
      googleRefreshToken: encryptToken(account.refreshToken),
      googleCalendarId: "primary",
      calendarStatus: "connected",
    })
    .where(eq(s.stylist.userId, account.userId));
  return true;
}
