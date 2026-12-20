import {
  guardShowcase,
  showcaseMetadata,
  showcaseViewport,
} from "@/showcase/vibes/guard";
import { ShowcaseRoute } from "@/showcase/vibes/route";

export const metadata = showcaseMetadata;
export const viewport = showcaseViewport;

/** Showcase: vibes check after a (fake) booking. Starts at V0. Not in production. */
export default function VibesBookedShowcasePage() {
  guardShowcase();
  return <ShowcaseRoute variant="booked" />;
}
