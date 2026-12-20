import {
  guardShowcase,
  showcaseMetadata,
  showcaseViewport,
} from "@/showcase/vibes/guard";
import { ShowcaseRoute } from "@/showcase/vibes/route";

export const metadata = showcaseMetadata;
export const viewport = showcaseViewport;

/** Showcase: vibes check on the standalone link. Starts at V1. Not in production. */
export default function VibesShowcasePage() {
  guardShowcase();
  return <ShowcaseRoute variant="link" />;
}
