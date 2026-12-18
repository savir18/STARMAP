/** Loads the binary star files described in docs/data-format.md. */

export interface BandEntry { gmax: number; file: string; count: number; bytes: number }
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
    bands: json.bands.map((b: BandEntry) => ({ gmax: Number(b.gmax), file: b.file, count: b.count, bytes: b.bytes })),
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
  return out as unknown as Catalog;
}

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

export async function loadManifest(base: string): Promise<Manifest> {
  const res = await fetch(`${base}/manifest.json`);
  if (!res.ok) throw new Error(`No star data found at ${base}/manifest.json (HTTP ${res.status}).`);
  return parseManifest(await res.json());
}

export async function loadCatalog(base: string, gmax = 8, manifest?: Manifest): Promise<Catalog> {
  manifest ??= await loadManifest(base);
  const band = manifest.bands.find((b) => b.gmax === gmax)
    ?? manifest.bands.reduce((best, b) => (Math.abs(b.gmax - gmax) < Math.abs(best.gmax - gmax) ? b : best));
  const bin = await fetch(`${base}/${band.file}`);
  if (!bin.ok) throw new Error(`Could not load ${band.file} (HTTP ${bin.status}).`);
  const buf = band.file.endsWith(".json") ? decodeBase64Band(await bin.json()) : await bin.arrayBuffer();
  return parseBand(buf, manifest, band);
}

export function isPreview(release: string): boolean {
  return !release.toLowerCase().startsWith("gaia");
}
