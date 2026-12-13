"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/server/auth";
import { googleConfigured } from "@/server/auth/sign-in-options";

/** Starts Google sign-in; Better Auth sets the state cookie. */
export async function signInWithGoogle() {
  if (!googleConfigured()) redirect("/sign-in");
  const res = await getAuth().api.signInSocial({
    body: {
      provider: "google",
      callbackURL: "/me",
      errorCallbackURL: "/sign-in",
    },
    headers: await headers(),
  });
  if (!res.url) throw new Error("No Google redirect URL");
  redirect(res.url);
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
