import { Suspense } from "react";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { t } from "@/messages/en";
import { signInOptions } from "@/server/auth/sign-in-options";
import { SignInView } from "./sign-in-view";

type Props = { searchParams: Promise<{ error?: string }> };

/** Stylist and admin sign-in. Not designed in the handoff; kept minimal until S1 (build step 6). */
export default function SignInPage({ searchParams }: Props) {
  return (
    <Page>
      <Header right={t.auth.signInTitle} />
      <Title>{t.auth.signInTitle}</Title>
      <p className="m-0">{t.auth.signInLead}</p>
      <Suspense>
        <SignInBody searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

/** Dynamic: reads env per request, not at build time. */
async function SignInBody({ searchParams }: Props) {
  const { error } = await searchParams;
  return <SignInView error={error} {...signInOptions()} />;
}
