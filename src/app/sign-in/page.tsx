import { Suspense } from "react";
import { PrimaryButton } from "@/components/ui/button";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { t } from "@/messages/en";
import { signInWithGoogle } from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

/** Stylist and admin sign-in. Not designed in the handoff; kept minimal until S1 (build step 6). */
export default function SignInPage({ searchParams }: Props) {
  return (
    <Page>
      <Header right={t.auth.signInTitle} />
      <Title>{t.auth.signInTitle}</Title>
      <p className="m-0">{t.auth.signInLead}</p>
      <Suspense>
        <SignInError searchParams={searchParams} />
      </Suspense>
      <form action={signInWithGoogle}>
        <PrimaryButton>{t.auth.signInGoogle}</PrimaryButton>
      </form>
    </Page>
  );
}

async function SignInError({ searchParams }: Props) {
  const { error } = await searchParams;
  if (!error) return null;
  const e = t.auth.errors;
  return (
    <p role="alert" className="m-0">
      {error in e ? e[error as keyof typeof e] : e.default}
    </p>
  );
}
