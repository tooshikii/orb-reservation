import { guardShowcase, showcaseMetadata } from "@/showcase/vibes/guard";
import { ShowcaseRoute } from "@/showcase/vibes/route";

export const metadata = showcaseMetadata;

/** Showcase: vibes check on the standalone link. Starts at V1. Not in production. */
export default function VibesShowcasePage() {
  guardShowcase();
  return <ShowcaseRoute variant="link" />;
}
