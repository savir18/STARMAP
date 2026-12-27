/** Loads the binary star files described in docs/data-format.md. */

import { unpack } from "./pack";

/** `pack` is the same band, smaller (pack.ts). The first small band of a finished build has only that. */
export interface BandEntry { gmax: number; file: string; count: number; bytes: number; pack?: string }
export interface Manifest {
  release: string;
  refEpoch: number;
  bands: BandEntry[];
  columns: { name: string; dtype: string }[];
}

export interface Catalog {
  release: string;
  refEpoch: number;
  gmax: number;
  count: number;
  ids: BigInt64Array;
  ra: Float64Array;
  dec: Float64Array;
  g: Float32Array;
  bpRp: Float32Array;
  plx: Float32Array;
  plxOverErr: Float32Array;
  pmra: Float32Array;
  pmdec: Float32Array;
  rv: Float32Array;
  rgb: Uint32Array;
  hip: Int32Array;
  flags: Uint8Array;
}

export const FLAG_COLOUR_OK = 1;
export const FLAG_PHOT_HIP = 2;

const ARRAYS: Record<string, { size: number; make: (b: ArrayBuffer, o: number, n: number) => ArrayLike<unknown> }> = {
  "<i8": { size: 8, make: (b, o, n) => new BigInt64Array(b, o, n) },
  "<f8": { size: 8, make: (b, o, n) => new Float64Array(b, o, n) },
  "<f4": { size: 4, make: (b, o, n) => new Float32Array(b, o, n) },
  "<u4": { size: 4, make: (b, o, n) => new Uint32Array(b, o, n) },
  "<i4": { size: 4, make: (b, o, n) => new Int32Array(b, o, n) },
  "u1": { size: 1, make: (b, o, n) => new Uint8Array(b, o, n) },
  "|u1": { size: 1, make: (b, o, n) => new Uint8Array(b, o, n) },
};

const FIELD: Record<string, keyof Catalog> = {
  source_id: "ids", ra: "ra", dec: "dec", g: "g", bp_rp: "bpRp", plx: "plx",
  plx_over_err: "plxOverErr", pmra: "pmra", pmdec: "pmdec", rv: "rv", rgb: "rgb", hip: "hip", flags: "flags",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseManifest(json: any): Manifest {
  if (!json || !Array.isArray(json.bands) || !Array.isArray(json.columns)) throw new Error("bad manifest");
  return {
    release: String(json.release),
    refEpoch: Number(json.ref_epoch),
    bands: json.bands.map((b: BandEntry) => ({ gmax: Number(b.gmax), file: b.file, count: b.count, bytes: b.bytes, ...(b.pack ? { pack: b.pack } : {}) })),
    columns: json.columns,
  };
}

export function parseBand(buf: ArrayBuffer, manifest: Manifest, band: BandEntry): Catalog {
  if (buf.byteLength !== band.bytes) {
    throw new Error(`${band.file}: size ${buf.byteLength} does not match manifest (${band.bytes})`);
  }
  const n = band.count;
  const out: Record<string, unknown> = {
    release: manifest.release, refEpoch: manifest.refEpoch, gmax: band.gmax, count: n,
  };
  let offset = 0;
  for (const col of manifest.columns) {
    const kind = ARRAYS[col.dtype];
    if (!kind) throw new Error(`unknown column type ${col.dtype}`);
    const key = FIELD[col.name];
    const arr = kind.make(buf, offset, n);
    if (key) out[key] = arr;
    offset += n * kind.size;
  }
  for (const key of Object.values(FIELD)) {
    if (!(key in out)) throw new Error(`column ${key} missing from manifest`);
  }
  const cat = out as unknown as Catalog;
  cat.plx = cat.plx.slice(); cat.plxOverErr = cat.plxOverErr.slice(); // copies: the file's own bytes stay as they are
  for (let i = 0; i < n; i++) {
    if (!dazzled(cat.g[i], cat.plxOverErr[i])) continue;
    const better = HIPPARCOS[cat.hip[i]];
    cat.plx[i] = better ?? NaN; cat.plxOverErr[i] = better ? 20 : NaN; // Hipparcos: good to a few per cent at these distances
  }
  return cat;
}
/** Very bright stars dazzle Gaia, and its distances for them can be far out even when they look precise: it puts Mintaka at 250 light-years
 *  instead of about 1,200. So ask more of them. The nearer ones have a good distance from Hipparcos
 *  instead (below); for the rest we say that it is not known. Stars the pipeline already took from Hipparcos carry no error, and stay. */
const HIPPARCOS: Record<number, number> = { 14135: 13.09, 11767: 7.54, 86032: 67.13, 14576: 36.27, 61932: 25.06, 66657: 7.63, 71860: 7.02, 29655: 8.48, 84012: 36.91, 68002: 8.54, 59196: 7.86, 74785: 17.62, 112158: 15.22, 52419: 7.16, 14328: 13.41, 100345: 9.98, 73334: 8.51, 84970: 7.48, 95501: 64.41, 20885: 21.13, 76600: 8.89, 101958: 12.85, 60129: 12.29, 45336: 28.74, 28734: 21.03, 101769: 32.33, 44471: 9.1 }; // HIP number: parallax in mas
export const dazzled = (g: number, plxOverErr: number): boolean => g < 4 && plxOverErr < 30;

/** Some static hosts only serve text; a band may then ship as {"data": "<base64>"}. */
export function decodeBase64Band(json: { data: string }): ArrayBuffer {
  const bin = atob(json.data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

/** The next band fainter than `gmax`, or null if this is the deepest. */
export function deeperBand(manifest: Manifest, gmax: number): BandEntry | null {
  const deeper = manifest.bands.filter((b) => b.gmax > gmax).sort((a, b) => a.gmax - b.gmax);
  return deeper[0] ?? null;
}

/** The list of star files: written into the page by the build, else asked for. */
export async function loadManifest(base: string): Promise<Manifest> {
  const here = globalThis.document?.getElementById("star-files")?.textContent;
  if (here) try { return parseManifest(JSON.parse(here)); } catch { /* ask for it */ }
  const res = await fetch(`${base}/manifest.json`);
  if (!res.ok) throw new Error(`No star data found at ${base}/manifest.json (HTTP ${res.status}).`);
  return parseManifest(await res.json());
}

export async function loadCatalog(base: string, gmax = 8, manifest?: Manifest): Promise<Catalog> {
  manifest ??= await loadManifest(base);
  const band = manifest.bands.find((b) => b.gmax === gmax)
    ?? manifest.bands.reduce((best, b) => (Math.abs(b.gmax - gmax) < Math.abs(best.gmax - gmax) ? b : best));
  if (band.pack) {
    try {
      const res = await fetch(`${base}/${band.pack}`);
      if (res.ok) return parseBand(await unpack(res, manifest.columns, band.count), manifest, band);
    } catch (e) { if (!band.file) throw e; /* cut off or spoilt on the way: take the plain file */ }
    if (!band.file) throw new Error(`Could not load ${band.pack}.`);
  }
  const bin = await fetch(`${base}/${band.file}`);
  if (!bin.ok) throw new Error(`Could not load ${band.file} (HTTP ${bin.status}).`);
  const buf = band.file.endsWith(".json") ? decodeBase64Band(await bin.json()) : await bin.arrayBuffer();
  return parseBand(buf, manifest, band);
}

export function isPreview(release: string): boolean {
  return !release.toLowerCase().startsWith("gaia");
}
