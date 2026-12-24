// The ready-made 4K pictures and videos, which live on the repo's `films` branch (see docs/films.md).
const RAW = "https://github.com/savir18/STARMAP/raw/films";
/** Megabytes of the 4K video of each object. An object that is not here has none. */
export const VIDEO_MB: Record<string, number> = { albireo: 10, aldebaran: 2, algol: 7, alphacen: 4, antares: 10, arcturus: 8, betelgeuse: 10, etacar: 7, gaiabh3: 2, hyades: 8, lmc: 25, m1: 19, m104: 26, m13: 26, m16: 7, m31: 26, m42: 8, m51: 25, m57: 7, m87star: 3, milkyway: 26, mira: 6, omegacen: 26, pleiades: 9, polaris: 2, proxima: 9, rigel: 2, sgra: 3, "sim-supernova": 33, sirius: 5, sun: 11, trappist1: 3, vega: 7 };
export const pictureUrl = (id: string): string => `${RAW}/pictures/starloom-${id}-4k.jpg`;
export const videoUrl = (id: string): string | null => (id === "sim-collision" ? `${RAW}/4k/collision-4k.mp4` : VIDEO_MB[id] ? `${RAW}/objects/starloom-${id}-4k.mp4` : null);
export const filmUrl = (id: string): string => `${RAW}/4k/${id}-4k.mp4`;
