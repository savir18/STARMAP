import { describe, expect, it } from "vitest";
import { bayerToTitle, fetchWiki, wikiCandidates } from "../src/data/wiki";

const genitives = { CMa: "Canis Majoris", Gem: "Geminorum", Ori: "Orionis", Cen: "Centauri" };

describe("wikipedia titles", () => {
  it("spells out Bayer designations", () => {
    expect(bayerToTitle("Alp CMa", genitives)).toBe("Alpha Canis Majoris");
    expect(bayerToTitle("Alp1 Cen", genitives)).toBe("Alpha1 Centauri");
    expect(bayerToTitle("Xi Ori", genitives)).toBe("Xi Orionis");
    expect(bayerToTitle("", genitives)).toBeNull();
    expect(bayerToTitle("Zzz Qqq", genitives)).toBeNull();
  });
  it("tries the Bayer title first, then the name as a star, then the name", () => {
    expect(wikiCandidates({ name: "Castor", bayer: "Alp Gem" }, genitives)).toEqual(["Alpha Geminorum", "Castor (star)", "Castor"]);
    expect(wikiCandidates({ name: "Jupiter", kind: "planet" }, genitives)).toEqual(["Jupiter"]);
    expect(wikiCandidates({ name: "Orion Nebula", id: "M42", kind: "dso" }, genitives)).toEqual(["Messier 42", "Orion Nebula"]);
  });
});

function fakeFetch(pages: Record<string, object>) {
  const calls: string[] = [];
  const f = async (url: string) => {
    calls.push(url);
    const title = decodeURIComponent(url.split("/summary/")[1]).replace(/_/g, " ");
    const page = pages[title];
    return { ok: !!page, json: async () => page } as Response;
  };
  return { f, calls };
}

describe("wikipedia summaries", () => {
  it("skips disambiguation and non-star pages", async () => {
    const { f } = fakeFetch({
      "Castor (star)": { type: "standard", title: "Castor (star)", description: "Star in the constellation Gemini", extract: "Castor is a sextuple star system.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Castor_(star)" } }, thumbnail: { source: "https://upload.wikimedia.org/x.jpg", width: 320, height: 240 } },
      Castor: { type: "disambiguation", title: "Castor" },
    });
    const w = await fetchWiki(["Alpha Geminorum", "Castor (star)", "Castor"], "star", f);
    expect(w?.title).toBe("Castor (star)");
    expect(w?.image).toBe("https://upload.wikimedia.org/x.jpg");
  });
  it("rejects a page that is not about a star", async () => {
    const { f } = fakeFetch({ Mira: { type: "standard", title: "Mira (film)", description: "2010 film", extract: "A film." } });
    expect(await fetchWiki(["Mira"], "star", f)).toBeNull();
  });
  it("returns null when offline", async () => {
    const f = async () => { throw new Error("offline"); };
    expect(await fetchWiki(["Sirius"], "star", f as never)).toBeNull();
  });
  it("only accepts images from Wikimedia", async () => {
    const { f } = fakeFetch({ Sirius: { type: "standard", title: "Sirius", description: "Brightest star", extract: "Sirius is a star.", thumbnail: { source: "https://evil.example/x.jpg" } } });
    expect((await fetchWiki(["Sirius"], "star", f))?.image).toBeNull();
  });
  it("caches answers", async () => {
    const { f, calls } = fakeFetch({ Vega: { type: "standard", title: "Vega", description: "Star in the constellation Lyra", extract: "Vega is a star." } });
    await fetchWiki(["Vega"], "star", f);
    await fetchWiki(["Vega"], "star", f);
    expect(calls.length).toBe(1);
  });
});

import { wikiImage } from "../src/data/wiki";
describe("larger Wikipedia pictures", () => {
  it("asks the Wikipedia API for a sized thumbnail it can actually serve", async () => {
    const asked: string[] = [];
    const fetcher = async (u: string) => {
      asked.push(u);
      return { ok: true, json: async () => ({ query: { pages: [{ title: "Orion Nebula", thumbnail: { source: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Orion.jpg/960px-Orion.jpg", width: 960, height: 960 } }] } }) } as Response;
    };
    const url = await wikiImage("Orion Nebula", 960, fetcher);
    expect(url).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Orion.jpg/960px-Orion.jpg");
    expect(asked[0]).toContain("prop=pageimages");
    expect(asked[0]).toContain("pithumbsize=960");
    expect(asked[0]).toContain("origin=*");
    expect(asked[0]).toContain("titles=Orion%20Nebula");
  });
  it("gives null when the page has no picture, the answer is odd, or the network fails", async () => {
    const none = async () => ({ ok: true, json: async () => ({ query: { pages: [{ title: "X" }] } }) } as Response);
    expect(await wikiImage("X", 960, none)).toBeNull();
    const foreign = async () => ({ ok: true, json: async () => ({ query: { pages: [{ thumbnail: { source: "https://evil.example/x.jpg" } }] } }) } as Response);
    expect(await wikiImage("Y", 960, foreign)).toBeNull();
    const down = async () => { throw new Error("offline"); };
    expect(await wikiImage("Z", 960, down)).toBeNull();
  });
});

describe("Wikipedia picture hosts", () => {
  it("accepts pictures from Wikimedia's new thumbnail host as well as the old one", async () => {
    const thumb = "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Orion.jpg/960px-Orion.jpg?utm_source=en.wikipedia.org";
    const f = async () => ({ ok: true, json: async () => ({ query: { pages: [{ thumbnail: { source: thumb } }] } }) } as Response);
    expect(await wikiImage("Orion Nebula (thumb host)", 960, f)).toBe(thumb);
    const s = async () => ({ ok: true, json: async () => ({ type: "standard", title: "Vega", extract: "Vega is the brightest star in the northern constellation of Lyra.",
      thumbnail: { source: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Vega.jpg/330px-Vega.jpg" }, content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Vega" } } }) } as Response);
    const w = await fetchWiki(["Vega (thumb host)"], "star", s);
    expect(w?.image).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Vega.jpg/330px-Vega.jpg");
  });
});
