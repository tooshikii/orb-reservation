"use client";

import { useState } from "react";
import { SecondaryButton } from "@/components/ui/button";
import { t } from "@/messages/en";

/** Test-only: signs in a seeded user through `/api/test-login`, then opens `next`. */
export function DevLoginButton({
  email,
  next,
  label,
}: {
  email: string;
  next: string;
  label: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function signIn() {
    setState("busy");
    const res = await fetch("/api/test-login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    if (res?.ok) window.location.assign(next);
    else setState("failed");
  }

  return (
    <>
      <SecondaryButton
        className="w-full"
        disabled={state === "busy"}
        onClick={signIn}
      >
        {label}
      </SecondaryButton>
      {state === "failed" && (
        <p role="alert" className="m-0">
          {t.auth.devFailed}
        </p>
      )}
    </>
  );
}
