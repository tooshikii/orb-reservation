import { existsSync } from "node:fs";
import path from "node:path";
import type { ShowcaseLook } from "./content";

/** Public URL a look's photo is served at. */
export const photoPath = (id: string) => `/showcase/vibes/${id}.jpg`;

const inPublic = (url: string) =>
  existsSync(path.join(process.cwd(), "public", url));

/**
 * Server only (reads the disk at build). Fills `src` for every look whose JPG is in
 * `public/showcase/vibes/`. Looks without a file keep `src: null` (placeholder card).
 */
export function withPhotos(
  looks: readonly ShowcaseLook[],
  exists: (url: string) => boolean = inPublic,
): ShowcaseLook[] {
  return looks.map((l) => {
    const url = l.src ?? photoPath(l.id);
    return { ...l, src: exists(url) ? url : null };
  });
}
