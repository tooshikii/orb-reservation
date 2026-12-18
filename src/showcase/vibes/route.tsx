import { Suspense } from "react";
import { looks } from "./content";
import { withPhotos } from "./photos";
import { type Variant, VibesFromUrl, VibesShowcase } from "./showcase";

/** Static showcase page. The fallback is the playful default until `?tone=` is read on the client. */
export function ShowcaseRoute({ variant }: { variant: Variant }) {
  const withSrc = withPhotos(looks);
  return (
    <Suspense fallback={<VibesShowcase variant={variant} looks={withSrc} />}>
      <VibesFromUrl variant={variant} looks={withSrc} />
    </Suspense>
  );
}
