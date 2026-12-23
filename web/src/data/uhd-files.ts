// The ready-made 4K pictures and videos, which live on the repo's `films` branch (see docs/films.md).
const RAW = "https://github.com/savir18/STARMAP/raw/films";
/** Megabytes of the 4K video of each object. An object that is not here has none. */
export const VIDEO_MB: Record<string, number> = {};
export const pictureUrl = (id: string): string => `${RAW}/pictures/starloom-${id}-4k.jpg`;
export const videoUrl = (id: string): string | null => (id === "sim-collision" ? `${RAW}/4k/collision-4k.mp4` : VIDEO_MB[id] ? `${RAW}/objects/starloom-${id}-4k.mp4` : null);
export const filmUrl = (id: string): string => `${RAW}/4k/${id}-4k.mp4`;
