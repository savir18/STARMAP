// Pictures of galaxies and nebulae drawn on the sky where they really are, at their real size: zoom in on Andromeda and
// it is there. They are the site's own models (see docs/films.md), with black turned see-through.
/** Messier number, file, size in degrees along the long side of the picture's subject, how much of the picture it fills, and the angle of its long side east of north. */
export interface SkyPicture { id: string; file: string; deg: number; fill: number; pa: number }
export const SKY_PICTURES: SkyPicture[] = [
  { id: "M31", file: "m31", deg: 3.1, fill: 0.885, pa: 35 },
  { id: "M42", file: "m42", deg: 0.9, fill: 0.885, pa: 60 },
  { id: "M1", file: "m1", deg: 0.11, fill: 0.885, pa: 125 },
  { id: "M57", file: "m57", deg: 0.024, fill: 0.885, pa: 60 },
  { id: "M51", file: "m51", deg: 0.18, fill: 0.885, pa: 30 },
  { id: "M104", file: "m104", deg: 0.145, fill: 0.885, pa: 90 },
  { id: "M13", file: "m13", deg: 0.33, fill: 0.885, pa: 0 },
];
const loaded = new Map<string, HTMLImageElement | null>();
/** The picture once it has arrived; asking for it the first time fetches it, then calls `ready`. */
export function skyPicture(p: SkyPicture, ready: () => void): HTMLImageElement | null {
  const have = loaded.get(p.file);
  if (have !== undefined) return have;
  loaded.set(p.file, null);
  const img = new Image();
  img.onload = () => { loaded.set(p.file, img); ready(); };
  img.src = `./sky/${p.file}.webp`;
  return null;
}
