import { Header } from "./header";
import { OrbLoader } from "./orb-loader";
import { Page } from "./page";

/** L1: page loader while a route's data loads. Header first, loader centred below. */
export function RouteLoader({
  right = "",
  rule = true,
}: {
  right?: string;
  rule?: boolean;
}) {
  return (
    <Page>
      <Header right={right} rule={rule} />
      <div className="flex flex-1 items-center justify-center">
        <OrbLoader size="page" />
      </div>
    </Page>
  );
}
