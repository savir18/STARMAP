/** Short Wikipedia summaries (text, a picture and a link) for named stars, planets and Messier objects. */

const GREEK: Record<string, string> = {
  Alp: "Alpha", Bet: "Beta", Gam: "Gamma", Del: "Delta", Eps: "Epsilon", Zet: "Zeta", Eta: "Eta", The: "Theta",
  Iot: "Iota", Kap: "Kappa", Lam: "Lambda", Mu: "Mu", Nu: "Nu", Xi: "Xi", Omi: "Omicron", Pi: "Pi", Rho: "Rho",
  Sig: "Sigma", Tau: "Tau", Ups: "Upsilon", Phi: "Phi", Chi: "Chi", Psi: "Psi", Ome: "Omega",
};

export function bayerToTitle(bayer: string, genitives: Record<string, string>): string | null {
  const m = /^([A-Z][a-z]{1,2})(\d?)\s+([A-Za-z]{3})$/.exec(bayer.trim());
  if (!m || !GREEK[m[1]] || !genitives[m[3]]) return null;
  return `${GREEK[m[1]]}${m[2]} ${genitives[m[3]]}`;
}

export interface WikiSubject { name: string; bayer?: string; id?: string; kind?: "star" | "planet" | "dso" }

export function wikiCandidates(s: WikiSubject, genitives: Record<string, string>): string[] {
  if (s.kind === "planet") return [s.name];
  if (s.kind === "dso") {
    const m = /^M(\d+)$/.exec(s.id ?? "");
    return [...(m ? [`Messier ${m[1]}`] : []), ...(s.name && s.name !== s.id ? [s.name] : [])];
  }
  const out: string[] = [];
  const b = s.bayer ? bayerToTitle(s.bayer, genitives) : null;
  if (b) out.push(b);
  if (s.name) out.push(`${s.name} (star)`, s.name);
  return out;
}

/** Wikimedia's picture servers: the old upload host and the newer thumbnail host. */
export const WIKIMEDIA_IMAGE = /^https:\/\/(upload|thumb)\.wikimedia\.org\//;

export interface WikiSummary { title: string; extract: string; image: string | null; url: string }

const cache = new Map<string, WikiSummary | null>();
const ABOUT: Record<string, RegExp> = {
  star: /\b(star|binary|stellar|giant|dwarf|supergiant|variable|system|constellation)\b/i,
  planet: /\b(planet|moon|satellite|sun|star)\b/i,
  dso: /\b(nebula|galaxy|cluster|messier|supernova|remnant|asterism)\b/i,
};

type Fetcher = (url: string) => Promise<Response>;

/** First candidate whose Wikipedia page is really about this kind of object. Null when nothing fits or offline. */
export async function fetchWiki(candidates: string[], kind: "star" | "planet" | "dso",
                                fetcher: Fetcher = (u) => fetch(u)): Promise<WikiSummary | null> {
  const key = `${kind}|${candidates.join("|")}`;
  if (cache.has(key)) return cache.get(key)!;
  let found: WikiSummary | null = null;
  let offline = false;
  for (const title of candidates) {
    try {
      const r = await fetcher(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
      if (!r.ok) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j: any = await r.json();
      if (!j || j.type === "disambiguation") continue;
      const about = `${j.description ?? ""} ${j.extract ?? ""}`;
      if (!ABOUT[kind].test(about)) continue;
      const img = typeof j.thumbnail?.source === "string" && WIKIMEDIA_IMAGE.test(j.thumbnail.source) ? j.thumbnail.source : null;
      found = {
        title: String(j.title ?? title), extract: String(j.extract ?? ""), image: img,
        url: typeof j.content_urls?.desktop?.page === "string" ? j.content_urls.desktop.page
          : `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      };
      break;
    } catch {
      offline = true; // offline or blocked: stop trying, and try again next time
      break;
    }
  }
  if (!offline) cache.set(key, found);
  return found;
}

const imageCache = new Map<string, string | null>();

/**
 * A larger picture for a Wikipedia article. The API makes the thumbnail at a size the image servers will
 * actually hand out (rewriting the size in a thumbnail address can fail), and it never upscales.
 */
export async function wikiImage(title: string, size: number, fetcher: Fetcher = (u) => fetch(u)): Promise<string | null> {
  const key = `${size}|${title}`;
  if (imageCache.has(key)) return imageCache.get(key)!;
  const u = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1"
    + `&prop=pageimages&piprop=thumbnail&pithumbsize=${size}&titles=${encodeURIComponent(title)}`;
  try {
    const r = await fetcher(u);
    if (!r.ok) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const j: any = await r.json();
    const src = j?.query?.pages?.[0]?.thumbnail?.source;
    const ok = typeof src === "string" && WIKIMEDIA_IMAGE.test(src) ? src : null;
    imageCache.set(key, ok);
    return ok;
  } catch {
    return null; // offline or blocked: try again next time
  }
}

export interface Article { title: string; image: string | null; file: string | null; parts: { level: number; text: string }[] }
const LEAVE_OUT = /^(see also|references|notes|footnotes|explanatory notes|citations|bibliography|sources|external links|further reading|gallery)$/i;

/** A Wikipedia extract as headings and paragraphs, without the lists of sources at the end, bare formulas and empty sections. */
export function articleParts(extract: string): Article["parts"] {
  const out: Article["parts"] = [];
  let skip = 0; // the level of the section being left out
  for (const line of extract.split("\n")) {
    const h = /^(={2,6})\s*(.+?)\s*\1$/.exec(line.trim());
    if (h) {
      const level = h[1].length;
      if (skip && level > skip) continue;
      skip = LEAVE_OUT.test(h[2]) ? level : 0;
      if (!skip) { while (out.length && out[out.length - 1].level >= level) out.pop(); out.push({ level, text: h[2] }); }
    } else if (!skip && line.trim() && !/^\s{2,}|\\displaystyle|\\textstyle/.test(line)) out.push({ level: 0, text: line.trim() });
  }
  while (out.length && out[out.length - 1].level) out.pop();
  return out;
}

const API = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*";
/** The whole article as plain text, with its main picture. Null when there is none or the visitor is offline. */
export async function article(title: string, fetcher: Fetcher = (u) => fetch(u)): Promise<Article | null> {
  try {
    const r = await fetcher(`${API}&redirects=1&prop=extracts%7Cpageimages&explaintext=1&exsectionformat=wiki&piprop=thumbnail%7Cname&pithumbsize=960&titles=${encodeURIComponent(title)}`);
    if (!r.ok) return null;
    const p = (await r.json())?.query?.pages?.[0], parts = articleParts(String(p?.extract ?? "")), src = p?.thumbnail?.source;
    return parts.length ? { title: String(p.title ?? title), parts, image: typeof src === "string" && WIKIMEDIA_IMAGE.test(src) ? src : null, file: typeof p.pageimage === "string" ? p.pageimage : null } : null;
  } catch { return null; }
}

/** Who made a picture and under which licence, as its page on Wikimedia Commons says. */
export async function photoCredit(file: string, fetcher: Fetcher = (u) => fetch(u)): Promise<string | null> {
  try {
    const r = await fetcher(`${API}&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist%7CLicenseShortName&titles=${encodeURIComponent(`File:${file}`)}`);
    if (!r.ok) return null;
    const m = (await r.json())?.query?.pages?.[0]?.imageinfo?.[0]?.extmetadata, plain = (h: unknown) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim();
    const who = plain(m?.Artist?.value).slice(0, 160), under = plain(m?.LicenseShortName?.value);
    return who || under ? `Photo: ${[who, under].filter(Boolean).join(", ")}, via Wikimedia Commons` : null;
  } catch { return null; }
}
