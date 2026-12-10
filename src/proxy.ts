import { type NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkManageCode } from "@/server/booking/manage-guard";
import { db } from "@/server/deps";

/**
 * Manage links (`/b/{code}/...`): an unknown code gets the same 404 and counts as a miss;
 * after too many misses from one IP, every `/b/*` request gets 429 for an hour.
 * Runs here, not in the page, so the status code is real (pages stream with 200).
 * Server actions take the code from the form body and use the same gate (`actions/booking.ts`).
 */
export async function proxy(request: NextRequest) {
  const code = request.nextUrl.pathname.split("/")[2] ?? "";
  const verdict = await checkManageCode(
    db(),
    code,
    clientIp(request.headers),
    new Date(),
  );
  if (verdict === "blocked")
    return new NextResponse("Too many tries. Please wait an hour.", {
      status: 429,
      headers: { "retry-after": "3600" },
    });
  if (verdict === "miss")
    return NextResponse.rewrite(new URL("/link-not-found", request.url), {
      status: 404,
    });
  return NextResponse.next();
}

export const config = { matcher: "/b/:path*" };
