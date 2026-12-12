import { getAuth } from "@/server/auth";
import { testLoginEnabled, testSessionCookies } from "@/server/auth/test-login";
import { db } from "@/server/deps";

/** Test-only: POST `{ email }` signs in an existing user. 404 unless enabled. */
export async function POST(req: Request) {
  if (!testLoginEnabled()) return new Response(null, { status: 404 });
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const cookies = email
    ? await testSessionCookies(getAuth(), db(), email)
    : null;
  if (!cookies) return new Response(null, { status: 404 });
  const res = new Response(null, { status: 204 });
  for (const c of cookies)
    res.headers.append(
      "set-cookie",
      `${c.name}=${c.value}; Path=${c.path}; HttpOnly; SameSite=${c.sameSite ?? "Lax"}${c.secure ? "; Secure" : ""}`,
    );
  return res;
}
