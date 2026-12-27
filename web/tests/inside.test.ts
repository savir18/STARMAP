import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { article, articleParts, photoCredit } from "../src/data/wiki";
import { objectMedia } from "../src/data/uhd-files";
import { FAMOUS } from "../src/data/objects";
import { getFile } from "../src/ui/inside";
// @ts-expect-error plain JS module used by the deploy
import { compactNews } from "../scripts/live/extras.mjs";

const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? files(`${d}/${f}`) : /\.(ts|html)$/.test(f) ? [`${d}/${f}`] : []));
describe("nothing leads off the site", () => {
  const body = (f: string) => { const s = readFileSync(f, "utf8"); return f.endsWith(".html") ? s.slice(s.indexOf("<body")) : s; };
  const REPO = /<a class="by-star" href="https:\/\/github\.com\/savir18\/STARMAP" target="_blank" rel="noopener">/g; // the one button that may: "Star the repo"
  it("no link opens another site or another tab, but for the button to the project", () => {
    expect(readFileSync("index.html", "utf8").match(REPO)).toHaveLength(4); // the top of the title page, its foot, Discover, and the one time we ask
    for (const f of [...files("src"), "index.html"]) {
      const s = body(f).replace(REPO, "");
      expect(s.match(/target=\\?["']?_blank|window\.open\(|location\.(assign|replace)\(|location\.href\s*=[^=]/g), f).toBeNull();
      // a link may go to a place on this page or to one of the site's own files, and nowhere else
      for (const [, to] of s.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/g)) expect(to, f).toMatch(/^(#|\.\/|data:|\$\{hdUrl\()/);
    }
  });
});

describe("reading an article here", () => {
  const text = "Vega is a star.\nIt is bright.\n\n\n== Name ==\nFrom Arabic.\n\n== Planets ==\n\n=== Hints ===\n\n  {\\displaystyle x}\nThere may be some.\n\n== Empty ==\n\n== Notes ==\na note\n\n== References ==\n\n=== Books ===\na book\n\n== Legacy ==\nA car.\n\n== External links ==\nSolStation.";
  it("keeps headings and paragraphs, and drops sources, formulas and empty sections", () => {
    expect(articleParts(text).map((p) => `${p.level}${p.text}`)).toEqual(["0Vega is a star.", "0It is bright.", "2Name", "0From Arabic.", "2Planets", "3Hints", "0There may be some.", "2Legacy", "0A car."]);
    expect(articleParts("")).toEqual([]);
  });
  const answer = (o: unknown, ok = true) => async () => ({ ok, json: async () => o }) as Response;
  it("asks Wikipedia for the text and picture", async () => {
    const page = { title: "Vega", extract: text, thumbnail: { source: "https://thumb.wikimedia.org/a.png" }, pageimage: "A.png" };
    expect(await article("Vega", answer({ query: { pages: [page] } }))).toMatchObject({ title: "Vega", image: "https://thumb.wikimedia.org/a.png", file: "A.png" });
    expect((await article("Vega", answer({ query: { pages: [{ ...page, thumbnail: { source: "https://evil.test/a.png" } }] } })))!.image).toBeNull();
    expect(await article("Nothing", answer({ query: { pages: [{ title: "Nothing", missing: true }] } }))).toBeNull();
    expect(await article("Vega", answer({}, false))).toBeNull();
    expect(await article("Vega", async () => { throw new Error("offline"); })).toBeNull();
  });
  it("names the maker and licence of the photo as plain text", async () => {
    const meta = (Artist: string, LicenseShortName: string) => answer({ query: { pages: [{ imageinfo: [{ extmetadata: { Artist: { value: Artist }, LicenseShortName: { value: LicenseShortName } } }] }] } });
    expect(await photoCredit("A.png", meta('<a href="//x">Ann &amp; Bob</a>', "CC BY-SA 4.0"))).toBe("Photo: Ann & Bob, CC BY-SA 4.0, via Wikimedia Commons");
    expect(await photoCredit("A.png", answer({ query: { pages: [{}] } }))).toBeNull();
  });
});

describe("pictures and videos here", () => {
  it("every object has a picture, a light video and a 4K one", () => {
    for (const f of FAMOUS) { const m = objectMedia(f); expect(m.picture).toMatch(/^https:\/\/raw\.githubusercontent\.com\/.*-4k\.jpg$/); expect(m.video.uhd).toMatch(/-4k\.mp4$/); expect(m.video.hd).toMatch(/^\.\/films\/.*-1080p\.mp4$/); expect(m.video.mb).toBeGreaterThan(0); }
  });
  it("downloads in pieces, says how far it is, and gives the file its right type", async () => {
    const parts = [new Uint8Array(300), new Uint8Array(100)], seen: number[] = [];
    vi.stubGlobal("fetch", async () => new Response(new ReadableStream({ start(c) { parts.forEach((p) => c.enqueue(p)); c.close(); } }), { headers: { "content-length": "400" } }));
    const b = await getFile("https://x.test/a.mp4", "video/mp4", (d) => seen.push(d));
    expect([b.size, b.type]).toEqual([400, "video/mp4"]); expect(seen).toEqual([0.75, 0.99, 1]);
    vi.stubGlobal("fetch", async () => new Response("no", { status: 404 }));
    await expect(getFile("https://x.test/a.mp4", "video/mp4", () => {})).rejects.toThrow("404");
    vi.unstubAllGlobals();
  });
});

it("headlines come with their summary, kept short", () => {
  const a = { title: "T", news_site: "S", url: "https://s.test/1", published_at: "2026-12-24T00:00:00Z", summary: ` One\n two ${"x".repeat(900)}` };
  const [n] = compactNews({ results: [a] }).items;
  expect(n.summary.startsWith("One two x")).toBe(true); expect(n.summary.length).toBe(700);
  expect(compactNews({ results: [{ ...a, summary: undefined }] }).items[0].summary).toBe("");
});
