import { describe, expect, it } from "vitest";
import { choices, download, megabytes, plan, readPack, type OfflineList, type Store } from "../src/ui/offline";

const LIST: OfflineList = { levels: [
  { stars: 60000, gmax: 8, files: [["index.html", 100, "a1"], ["data/names.json", 50, "b1"]] },
  { stars: 400000, gmax: 10, files: [["data/tiles/L1/0.bin", 1000, "c1"], ["data/tiles/L1/1.bin", 2000, "d1"]] },
  { stars: 2500000, gmax: 12, files: [["data/tiles/L2/0.bin", 9000, "e1"]] },
] };
class Box implements Store {
  m = new Map<string, Response>();
  async match(k: string) { return this.m.get(k)?.clone(); }
  async put(k: string, r: Response) { this.m.set(k, r); }
  async delete(k: string) { return this.m.delete(k); }
}
const net = (bad: (u: string, n: number) => boolean = () => false) => { const seen: string[] = []; return { seen, get: async (u: string) => { seen.push(u); if (bad(u, seen.filter((x) => x === u).length)) throw new Error("no signal"); return new Response(u); } }; };
const run = (store: Store, level: number, n = net(), list = LIST, signal = new AbortController().signal, progress: (d: number, t: number) => void = () => {}) => download({ store, level, list, fetcher: n.get, signal, progress });

describe("downloading for offline use", () => {
  it("offers sizes that add up", () => {
    expect(choices(LIST)).toEqual([{ level: 0, name: "Light", stars: 60000, bytes: 150 }, { level: 1, name: "Standard", stars: 460000, bytes: 3150 }, { level: 2, name: "Everything", stars: 2960000, bytes: 12150 }]);
    expect(megabytes(4.24e6)).toBe("4.2"); expect(megabytes(455.4e6)).toBe("455");
  });
  it("fetches every file of the chosen size, and reports progress to the end", async () => {
    const b = new Box(), n = net(), seen: number[] = [];
    const p = await run(b, 1, n, LIST, undefined, (d, t) => { expect(t).toBe(3150); seen.push(d); });
    expect(n.seen.sort()).toEqual(["data/names.json", "data/tiles/L1/0.bin", "data/tiles/L1/1.bin", "index.html"]);
    expect(p).toMatchObject({ done: true, level: 1, bytes: 3150 }); expect(seen.at(-1)).toBe(3150);
    expect(await readPack(b)).toEqual(p);
  });
  it("then only what changed, was added or is no longer wanted", async () => {
    const b = new Box(); await run(b, 1);
    const next: OfflineList = structuredClone(LIST); next.levels[0].files[0] = ["index.html", 120, "a2"]; next.levels[1].files.pop();
    const n = net(); await run(b, 1, n, next);
    expect(n.seen).toEqual(["index.html"]);
    expect(b.m.has("data/tiles/L1/1.bin")).toBe(false);
    await run(b, 0, n, next); expect([...b.m.keys()].some((k) => k.includes("tiles"))).toBe(false); // a smaller size frees the space
    expect(plan(next, 0, await readPack(b))).toMatchObject({ get: [], drop: [] });
  });
  it("tries again after a hiccup", async () => {
    const p = await run(new Box(), 0, net((u, k) => u === "index.html" && k < 2)); expect(p.done).toBe(true);
  });
  it("keeps what it has when the signal is lost, and goes on from there", async () => {
    const b = new Box(); await expect(run(b, 1, net((u) => u.endsWith("1.bin")))).rejects.toThrow("no signal");
    const half = await readPack(b); expect(half!.done).toBe(false); expect(Object.keys(half!.files)).toContain("index.html");
    const n = net(); await run(b, 1, n); expect(n.seen).toEqual(["data/tiles/L1/1.bin"]);
  }, 10000);
  it("can be stopped", async () => {
    const c = new AbortController(), b = new Box();
    const many: OfflineList = { levels: [{ stars: 1, gmax: 8, files: Array.from({ length: 40 }, (_, i) => [`f${i}`, 10, "x"]) }] };
    await expect(run(b, 0, net(), many, c.signal, (d) => { if (d > 0) c.abort(); })).rejects.toMatchObject({ name: "AbortError" });
    expect((await readPack(b))!.done).toBe(false);
  });
  it("ignores a broken record", async () => { const b = new Box(); await b.put("offline-pack-record", new Response("{oops")); expect(await readPack(b)).toBeNull(); });
});
