import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { shared } from "./copy";

/** Showcase routes 404 on the production deployment, even if merged by mistake. */
export function guardShowcase(
  env: Record<string, string | undefined> = process.env,
) {
  if (env.VERCEL_ENV === "production") notFound();
}

export const showcaseMetadata: Metadata = {
  title: shared.title,
  robots: { index: false, follow: false },
};

/** Edge to edge, so the full-screen deck can read `env(safe-area-inset-*)`. */
export const showcaseViewport: Viewport = { viewportFit: "cover" };
