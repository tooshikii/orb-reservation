import { PrimaryButton } from "@/components/ui/button";
import { t } from "@/messages/en";
import type { DevLogin } from "@/server/auth/sign-in-options";
import { signInWithGoogle } from "./actions";
import { DevLoginButton } from "./dev-login-button";

/** Sign-in buttons: Google when configured, dev logins when test login is on. */
export function SignInView({
  error,
  google,
  devLogins,
}: {
  error?: string;
  google: boolean;
  devLogins: DevLogin[];
}) {
  const e = t.auth.errors;
  return (
    <>
      {error && (
        <p role="alert" className="m-0">
          {error in e ? e[error as keyof typeof e] : e.default}
        </p>
      )}
      {google ? (
        <form action={signInWithGoogle}>
          <PrimaryButton>{t.auth.signInGoogle}</PrimaryButton>
        </form>
      ) : (
        <p className="m-0">{t.auth.googleOff}</p>
      )}
      {devLogins.length > 0 && (
        <section className="flex flex-col gap-3">
          <p className="m-0">{t.auth.devLead}</p>
          {devLogins.map((d) => (
            <DevLoginButton key={d.email} {...d} />
          ))}
        </section>
      )}
    </>
  );
}
