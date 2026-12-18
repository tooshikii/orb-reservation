import { afterEach, describe, expect, it, vi } from "vitest";
import { showcaseMetadata } from "@/showcase/vibes/guard";
import VibesBookedShowcasePage from "./booked/page";
import VibesShowcasePage from "./page";

afterEach(() => vi.unstubAllEnvs());

const pages = [
  ["/showcase/vibes", VibesShowcasePage],
  ["/showcase/vibes/booked", VibesBookedShowcasePage],
] as const;

describe.each(pages)("%s", (_, Page) => {
  it("404s when VERCEL_ENV=production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(Page).toThrow(
      expect.objectContaining({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }),
    );
  });

  it("renders on preview and locally", () => {
    for (const env of ["preview", "development", ""]) {
      vi.stubEnv("VERCEL_ENV", env);
      expect(Page()).toBeTruthy();
    }
  });
});

it("is noindex, nofollow", () => {
  expect(showcaseMetadata.robots).toEqual({ index: false, follow: false });
});
