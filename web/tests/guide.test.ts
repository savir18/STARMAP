import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAMOUS } from "../src/data/objects";
import { constellationPage, objectPage, OBJECT_SLUGS, slug } from "../src/data/guide";
import { timeToAsk, type Visit } from "../src/ui/ask";
import { WORDS } from "../scripts/guide/constellations";
import { bestMonth, seenFrom } from "../scripts/guide/facts";
import { OBJECT_WORDS } from "../scripts/guide/objects";
import { FOLD, render, urlOf } from "../scripts/guide/page";
import { guide, light, sitemap } from "../scripts/guide/pages";
import { eclipses, planetsNow, showers } from "../scripts/guide/sky";

const NOW = new Date("2026-12-27T00:00:00Z"), site = guide(NOW), css = { fonts: { unbounded: "u.woff2", geist: "g.woff2", mono: "m.woff2" }, hash: "x" };
const html = new Map(site.pages.map((p) => [p.path, render(p, css, "2026-12-27")]));

describe("guide pages", () => {
  it("has one for every constellation and famous object, with words for each", () => {
    expect(site.cons).toHaveLength(88); expect(Object.keys(WORDS)).toHaveLength(88);
    for (const c of site.cons) expect(html.has(`constellations/${slug(c.name)}`), c.name).toBe(true);
    for (const o of FAMOUS) { expect(OBJECT_WORDS[o.id], o.id).toBeTruthy(); expect(html.has(`objects/${OBJECT_SLUGS[o.id]}`), o.id).toBe(true); }
  });
  it("gives each page its own address, title and description, of a length that search results show", () => {
    for (const k of ["path", "title", "about", "card"] as const) expect(new Set(site.pages.map((p) => p[k])).size, k).toBe(site.pages.length);
    for (const p of site.pages) { expect(p.title.length, p.title).toBeLessThan(90); expect(p.about.length, p.path).toBeGreaterThan(60); expect(p.about.length, p.path).toBeLessThanOrEqual(200); }
  });
  it("leaves no gaps in the text", () => { for (const [path, h] of html) expect(/undefined|NaN|\{guide\}|\{root\}|\[object/.exec(h)?.[0], path).toBeUndefined(); });
  it("links only to pages and pictures that exist, and off the site only to the project", () => {
    for (const p of site.pages) {
      const here = new URL(urlOf(p)), h = html.get(p.path)!, body = h.slice(h.indexOf("<body"));
      for (const [, to] of body.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (to === "https://github.com/savir18/STARMAP" || to.startsWith("#")) continue;
        const u = new URL(to, here); expect(u.origin, `${p.path} ${to}`).toBe("https://savir18.github.io");
        const path = u.pathname.replace("/STARMAP/", "");
        if (path.startsWith("guide/") && path.endsWith("/")) expect(html.has(path.slice(6, -1)), `${p.path} → ${to}`).toBe(true);
        else if (path) expect(existsSync(`public/${path}`), `${p.path} → ${to}`).toBe(true);
      }
      expect(existsSync(`public/guide/cards/${p.card}.jpg`), `${p.card}: run scripts/guide-cards.mjs`).toBe(true);
    }
  });
  it("opens views that the site has", () => {
    const app = readFileSync("src/app.ts", "utf8"), ids = new Set(site.cons.map((c) => c.id.toLowerCase()));
    for (const p of site.pages) for (const to of [p.open[1], p.more?.[1] ?? ""]) {
      const play = /\?play=([a-z]+)/.exec(to)?.[1], see = /\?see=([a-z]+)/.exec(to)?.[1], object = /#objects\/(.+)/.exec(to)?.[1];
      if (play) expect(app.includes(`game === "${play}"`) || ["con", "compare"].includes(play), to).toBe(true);
      if (see) expect(ids.has(see), to).toBe(true);
      if (object) expect(FAMOUS.some((o) => o.id === object), to).toBe(true);
    }
  });
  it("runs nothing but the one line that folds a page on a phone, and carries data that search engines can read", () => {
    const OPEN = '<script type="application/ld+json">';
    for (const [path, h] of html) {
      expect(h, path).toContain("default-src 'none'");
      const parts = h.split(OPEN); expect(parts, path).toHaveLength(2); expect(h.toLowerCase().split("<script"), path).toHaveLength(3); expect(h.split(`<script>${FOLD}</script>`), path).toHaveLength(2);
      expect(h, path).toContain(`script-src 'sha256-${createHash("sha256").update(FOLD).digest("base64")}'`); expect(h.split("<details open>").length, path).toBe(h.split("<details").length); // folded only by that line
      expect(() => JSON.parse(parts[1].slice(0, parts[1].indexOf("</"))), path).not.toThrow();
    }
  });
  it("lists every page in the sitemap once", () => {
    const locs = [...sitemap(site.pages, "2026-12-27", "2026-12-01").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toHaveLength(site.pages.length + 1); expect(new Set(locs).size).toBe(locs.length);
  });
  it("is what the site's Share buttons point to", () => {
    expect(html.has(objectPage("m31").replace(/^.*guide\/|\/$/g, ""))).toBe(true);
    expect(constellationPage("Boötes")).toBe("https://savir18.github.io/STARMAP/guide/constellations/bootes/");
  });
});

describe("what the pages say", () => {
  const con = (id: string) => site.cons.find((c) => c.id === id)!;
  it("agrees with the published sizes of the constellations", () => {
    for (const [id, area] of [["Hya", 1303], ["Vir", 1294], ["Ori", 594], ["Cru", 68], ["UMa", 1280]] as const) expect(Math.abs(con(id).area - area), id).toBeLessThan(6);
    expect(con("Hya").rank).toBe(1); expect(con("Cru").rank).toBe(88);
  });
  it("knows the season and the neighbours", () => {
    expect(bestMonth(84)).toBe(0); expect(con("Sco").month).toBe(6); expect(con("Cru").next.sort()).toEqual(["Cen", "Mus"]);
    expect(seenFrom(-11, 23).all).toEqual([-67, 79]);
  });
  it("shows no distance for bright stars that Gaia could not measure well", () => {
    expect(site.stars.find((s) => s.name === "Mintaka")!.ly).toBeNull(); expect(site.stars.find((s) => s.name === "Vega")!.ly).toBeCloseTo(25, 0);
    expect([light(4.246), light(25.04), light(548), light(1977)]).toEqual(["4.2", "25", "550", "2,000"]);
  });
  it("colours stars the right way round", () => { const rgb = (n: string) => site.stars.find((s) => s.name === n)!.rgb; expect(rgb("Betelgeuse") >> 16).toBeGreaterThan(rgb("Betelgeuse") & 255); expect(rgb("Rigel") >> 16).toBeLessThan(rgb("Rigel") & 255); });
  it("has the eclipses right", () => {
    const e = eclipses(NOW, 5).map((x) => `${x.at.toISOString().slice(0, 10)} ${x.body} ${x.kind}`);
    for (const x of ["2027-02-06 Sun annular", "2027-08-02 Sun total", "2028-07-22 Sun total", "2028-12-31 Moon total", "2030-11-25 Sun total"]) expect(e).toContain(x);
    expect(eclipses(NOW, 5).filter((x) => x.body === "Sun" && x.where.startsWith("See the"))).toEqual([]);
  });
  it("lists ten showers and five planets for any day", () => {
    for (const d of ["2027-01-01", "2027-06-30", "2028-02-29"]) { expect(showers(new Date(d))).toHaveLength(10); expect(planetsNow(new Date(d))).toHaveLength(5); expect(() => guide(new Date(d))).not.toThrow(); }
  }, 60_000);
});

describe("asking for a star", () => {
  const v: Visit = { asked: false, tours: 0, badges: 0, classroom: false, embedded: false };
  it("waits until someone has enjoyed something", () => { expect(timeToAsk(v)).toBe(false); expect(timeToAsk({ ...v, badges: 2 })).toBe(false); expect(timeToAsk({ ...v, badges: 3 })).toBe(true); expect(timeToAsk({ ...v, tours: 1 })).toBe(true); });
  it("never asks twice, in a classroom, or on another site's page", () => { for (const k of ["asked", "classroom", "embedded"] as const) expect(timeToAsk({ ...v, tours: 3, [k]: true }), k).toBe(false); });
});
