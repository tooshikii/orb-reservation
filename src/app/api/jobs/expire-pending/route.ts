import { getDeps } from "@/server/deps";
import { cronAuthorized } from "@/server/jobs/cron-auth";
import { runExpirePending } from "@/server/jobs/expire-pending";

/** Every 15 min (vercel.json). Ends pending bookings nobody answered. */
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers))
    return new Response("Unauthorized", { status: 401 });
  return Response.json(await runExpirePending(await getDeps()));
}
