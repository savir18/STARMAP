import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TileSet, tileId } from "../src/data/tiles";
import { radecToVec } from "../src/astro/vec";

const fx = JSON.parse(readFileSync(new URL("./fixtures/tile_ids.json", import.meta.url), "utf8"));

describe("tile scheme", () => {
  it("gives the same tile ids as the Python exporter", () => {
    fx.points.forEach(([ra, dec]: [number, number], k: number) => {
      expect(tileId(1, ra, dec)).toBe(fx.L1[k]);
      expect(tileId(2, ra, dec)).toBe(fx.L2[k]);
      expect(tileId(3, ra, dec)).toBe(fx.L3[k]);
    });
  });
});

function manifest() {
  const tiles = [
    { id: "6-0", file: "tiles/L1/6-0.bin", count: 100, bytes: 6100, centre: [7.5, 7.5], radius: 11 },
    { id: "6-12", file: "tiles/L1/6-12.bin", count: 100, bytes: 6100, centre: [187.5, 7.5], radius: 11 },
    { id: "11-0", file: "tiles/L1/11-0.bin", count: 50, bytes: 3050, centre: [60, 82.5], radius: 30 },
  ];
  return { release: "gaiadr4", ref_epoch: 2017.5, columns: [], levels: [{ level: 1, gmin: 8, gmax: 10, size_deg: 15, stars: 250, tiles }] };
}

describe("tile set", () => {
  it("wants only the tiles near the view", () => {
    const t = new TileSet(manifest());
    const want = t.wanted(1, radecToVec(5, 5), 20).map((x) => x.id);
    expect(want).toEqual(["6-0"]);
  });
  it("wants pole tiles from any RA near the pole", () => {
    const t = new TileSet(manifest());
    expect(t.wanted(1, radecToVec(250, 85), 5).map((x) => x.id)).toContain("11-0");
  });
  it("evicts the tiles not in view first, staying within the budget", () => {
    const t = new TileSet(manifest(), 220);
    t.markLoaded("1/6-0", 100); t.markLoaded("1/6-12", 100);
    t.touch(["1/6-0"]);
    t.markLoaded("1/11-0", 50);
    expect(t.evict(["1/6-0", "1/11-0"])).toEqual(["1/6-12"]);
    expect(t.loadedStars()).toBe(150);
  });
});
