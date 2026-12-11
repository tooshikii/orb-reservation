import { getDeps } from "@/server/deps";
import { cronAuthorized } from "@/server/jobs/cron-auth";
import { runReminders } from "@/server/jobs/reminders";

/** Every 15 min (vercel.json). Sends due reminders once. */
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers))
    return new Response("Unauthorized", { status: 401 });
  return Response.json(await runReminders(await getDeps()));
}
