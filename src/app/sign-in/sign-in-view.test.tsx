import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { signInOptions } from "@/server/auth/sign-in-options";
import { SignInView } from "./sign-in-view";

// Server action module: needs a Next request, never called while rendering.
vi.mock("./actions", () => ({ signInWithGoogle: async () => {} }));

const render = (env: Record<string, string | undefined>, error?: string) =>
  renderToStaticMarkup(<SignInView error={error} {...signInOptions(env)} />);

const KEYS = { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" };

describe("sign-in page", () => {
  it("renders with no Google keys and test login off: no Google, no dev buttons", () => {
    const html = render({ NODE_ENV: "production" });
    expect(html).not.toContain("Sign in with Google");
    expect(html).toContain("isn&#x27;t set up");
    expect(html).not.toContain("Sign in as");
  });

  it("needs both Google keys", () => {
    expect(render({ GOOGLE_CLIENT_ID: "id" })).not.toContain(
      "Sign in with Google",
    );
    expect(render(KEYS)).toContain("Sign in with Google");
  });

  it("shows dev buttons when test login is on", () => {
    const html = render({ E2E_LOGIN: "1" });
    expect(html).toContain("Sign in as admin");
    expect(html).toContain("Sign in as Sei");
  });

  it("never shows dev buttons on Vercel production", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const html = render({ ...KEYS, VERCEL_ENV: "production", E2E_LOGIN: "1" });
    expect(html).toContain("Sign in with Google");
    expect(html).not.toContain("Sign in as");
  });

  it("shows a known error", () => {
    expect(render(KEYS, "signup_disabled")).toContain("isn&#x27;t invited");
  });
});

describe("signInOptions", () => {
  it("points dev logins at the seeded users", () => {
    expect(signInOptions({ NODE_ENV: "test" }).devLogins).toEqual([
      { label: "Sign in as admin", email: "admin@orb.test", next: "/admin" },
      { label: "Sign in as Sei", email: "sei@orb.test", next: "/me" },
    ]);
  });
});
