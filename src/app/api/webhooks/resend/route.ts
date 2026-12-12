import { parseResendWebhook } from "@/ports/email";
import { getDeps } from "@/server/deps";
import { flagBounce } from "@/server/email/bounces";

/** Resend webhook (`email.bounced`). Signed with `RESEND_WEBHOOK_SECRET`; no secret = always 401. */
export async function POST(req: Request) {
  const deps = await getDeps();
  const res = parseResendWebhook(
    req.headers,
    await req.text(),
    process.env.RESEND_WEBHOOK_SECRET,
    deps.now,
  );
  if (!res.ok) return new Response("Unauthorized", { status: 401 });
  const flagged = res.event ? await flagBounce(deps, res.event) : 0;
  return Response.json({ flagged });
}
