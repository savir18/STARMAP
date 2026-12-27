/** Star files made smaller for the way over the network, without changing a digit.
 *  Every number of a column is cut into its bytes, and all first bytes are put together, then all second bytes, and so on: like
 *  next to like squeezes better. scripts/pack.mjs does that at the end of the build; this undoes it. */
export interface Column { dtype: string }
const sizeOf = (dtype: string): number => Number(/\d+$/.exec(dtype)?.[0] ?? 0);

export function shuffle(raw: Uint8Array, columns: Column[], n: number): Uint8Array {
  const out = new Uint8Array(raw.length);
  let o = 0;
  for (const c of columns) { const s = sizeOf(c.dtype); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[o + k * n + i] = raw[o + i * s + k]; o += n * s; }
  return out;
}
export function unshuffle(mixed: Uint8Array, columns: Column[], n: number): Uint8Array {
  const out = new Uint8Array(mixed.length);
  let o = 0;
  for (const c of columns) { const s = sizeOf(c.dtype); for (let k = 0; k < s; k++) for (let i = 0, from = o + k * n, to = o + k; i < n; i++, to += s) out[to] = mixed[from + i]; o += n * s; }
  return out;
}
export async function unpack(res: Response, columns: Column[], n: number): Promise<ArrayBuffer> {
  let mixed: Uint8Array;
  if ("DecompressionStream" in globalThis && res.body) mixed = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  else mixed = (await import("three/examples/jsm/libs/fflate.module.js")).unzlibSync(new Uint8Array(await res.arrayBuffer())); // Safari before 16.4
  return unshuffle(mixed, columns, n).buffer as ArrayBuffer;
}
