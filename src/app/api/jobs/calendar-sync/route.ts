import { getDeps } from "@/server/deps";
import { runCalendarSync } from "@/server/jobs/calendar-sync";
import { cronAuthorized } from "@/server/jobs/cron-auth";

/** Every 5 min (vercel.json). Retries calendar writes, re-creates missing events. */
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers))
    return new Response("Unauthorized", { status: 401 });
  return Response.json(await runCalendarSync(await getDeps()));
}
