import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module used by the deploy
import { compactLaunches, compactNews, compactPlanets, PLANET_URL } from "../scripts/live/extras.mjs";

const now = new Date("2026-12-22T00:00:00Z");
describe("live data made compact", () => {
  it("keeps the planets, nearest first, with missing values as null", () => {
    const d = compactPlanets([
      { pl_name: "Kepler-186 f", hostname: "Kepler-186", ra: 298.65, dec: 43.95, sy_dist: 177.594, sy_pnum: 5, pl_rade: 1.17, pl_bmasse: null, pl_orbper: 129.9441, disc_year: 2014, discoverymethod: "Transit", st_teff: 3755 },
      { pl_name: "Proxima Cen b", hostname: "Proxima Cen", ra: 217.39, dec: -62.67, sy_dist: 1.30119, sy_pnum: 2, pl_rade: 1.02, pl_bmasse: 1.055, pl_orbper: 11.18465, disc_year: 2016, discoverymethod: "Radial Velocity" },
      { pl_name: null, hostname: "x" },
    ], now);
    expect(d.planets.map((p: unknown[]) => p[0])).toEqual(["Proxima Cen b", "Kepler-186 f"]);
    const at = (k: string) => d.fields.indexOf(k);
    expect(d.planets[1][at("mass")]).toBeNull();
    expect(d.planets[0][at("pc")]).toBe(1.301);
    expect(PLANET_URL).toContain("pscomppars");
  });
  it("keeps headlines with safe links only", () => {
    const d = compactNews({ results: [
      { title: "A launch", news_site: "Somewhere", url: "https://example.org/a", published_at: "2026-12-21T10:00:00Z", summary: "long text" },
      { title: "Bad", news_site: "x", url: "javascript:alert(1)", published_at: "2026-12-21T10:00:00Z" },
      { title: "No date", news_site: "x", url: "https://example.org/b", published_at: "soon" }] }, now);
    expect(d.items).toEqual([{ title: "A launch", site: "Somewhere", url: "https://example.org/a", at: "2026-12-21T10:00:00Z", summary: "long text" }]);
  });
  it("lists coming launches in order and drops past ones", () => {
    const L = (name: string, net: string) => ({ name, net, status: { abbrev: "Go" }, launch_service_provider: { name: "ISRO" }, pad: { location: { name: "Sriharikota" } } });
    const d = compactLaunches({ results: [L("Later", "2027-01-05T00:00:00Z"), L("Old", "2026-12-01T00:00:00Z"), L("Soon", "2026-12-23T00:00:00Z")] }, now);
    expect(d.items.map((x: { name: string }) => x.name)).toEqual(["Soon", "Later"]);
    expect(d.items[0]).toMatchObject({ who: "ISRO", where: "Sriharikota", status: "Go" });
  });
  it("copes with empty or odd answers", () => {
    expect(compactNews(null, now).items).toEqual([]);
    expect(compactLaunches({}, now).items).toEqual([]);
    expect(compactPlanets(undefined, now).planets).toEqual([]);
  });
});
