import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SecondaryButton } from "@/components/ui/button";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import * as s from "@/db/schema";
import { t } from "@/messages/en";
import { getSession } from "@/server/auth";
import { db } from "@/server/deps";
import { signOut } from "../sign-in/actions";

/** Placeholder for S1 (build step 6): proves sign-in and calendar connection. */
export default function MePage() {
  return (
    <Page>
      <Header right={t.auth.signInTitle} />
      <Suspense>
        <Me />
      </Suspense>
    </Page>
  );
}

async function Me() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const [st] = await db()
    .select({ calendarStatus: s.stylist.calendarStatus })
    .from(s.stylist)
    .where(eq(s.stylist.userId, session.user.id));
  return (
    <>
      <Title>{t.auth.signedInAs(session.user.email)}</Title>
      {st && <p className="m-0">{t.auth.calendar[st.calendarStatus]}</p>}
      <p className="m-0">{t.auth.meLater}</p>
      <form action={signOut}>
        <SecondaryButton type="submit">{t.auth.signOut}</SecondaryButton>
      </form>
    </>
  );
}
