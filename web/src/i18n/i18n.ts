// Interface languages. The site is written in English; for another language a dictionary (hi.json, es.json…) is loaded
// and swapped into the page as text appears. Anything missing from the dictionary simply stays in English.
// Keys may hold changing parts: {#} is a number ("{#} days ago"), {} is any text, which is looked up in turn.
// The parts keep their order in the translation.
export type Lang = "en" | "hi" | "bn" | "ta" | "te" | "es" | "fr" | "de" | "pt";
export const LANGS: { id: Lang; name: string }[] = [{ id: "en", name: "English" }, { id: "hi", name: "हिन्दी" }, { id: "bn", name: "বাংলা" }, { id: "ta", name: "தமிழ்" }, { id: "te", name: "తెలుగు" },
  { id: "es", name: "Español" }, { id: "fr", name: "Français" }, { id: "de", name: "Deutsch" }, { id: "pt", name: "Português" }];
const KEY = "starmap.lang";
const ATTRS = ["aria-label", "placeholder", "title"];
const SKIP = "script, style, noscript, textarea, [translate=no]";

export function savedLang(): Lang {
  try { const l = localStorage.getItem(KEY); return LANGS.some((x) => x.id === l) ? (l as Lang) : "en"; } catch { return "en"; }
}
export function saveLang(l: Lang): void { try { localStorage.setItem(KEY, l); } catch { /* private mode */ } }

/** For dates: month and day names in the chosen language, with ordinary digits. */
export const dateLocale = (): string => ({ en: "en-GB", hi: "hi-IN-u-nu-latn", bn: "bn-IN-u-nu-latn", ta: "ta-IN-u-nu-latn", te: "te-IN-u-nu-latn", es: "es-ES", fr: "fr-FR", de: "de-DE", pt: "pt-BR" })[savedLang()];
/** One file a language, fetched only when it is chosen. */
const DICTS: Record<Exclude<Lang, "en">, () => Promise<{ default: Record<string, string> }>> = {
  hi: () => import("./hi.json"), bn: () => import("./bn.json"), ta: () => import("./ta.json"), te: () => import("./te.json"),
  es: () => import("./es.json"), fr: () => import("./fr.json"), de: () => import("./de.json"), pt: () => import("./pt.json"),
};

export type Translate = (s: string) => string;
export function translator(dict: Record<string, string>): Translate {
  const exact = new Map(Object.entries(dict).filter(([k]) => !/\{#?\}/.test(k)));
  const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // the pattern with the most fixed text wins, so "{} known planets · {}" beats "{} planets"
  const patterns = Object.entries(dict).filter(([k]) => /\{#?\}/.test(k)).sort((a, b) => b[0].length - a[0].length)
    .map(([k, v]) => ({ re: new RegExp(`^${k.split(/(\{#?\})/).map((p) => (p === "{#}" ? "([\\d.,\u2212-]+)" : p === "{}" ? "(.+?)" : quote(p))).join("")}$`), v }));
  const one = (s: string, depth: number): string => {
    const hit = exact.get(s);
    if (hit !== undefined) return hit;
    if (depth > 2 || s.length > 300) return s;
    for (const { re, v } of patterns) {
      const m = re.exec(s);
      if (m) { let i = 1; return v.replace(/\{#?\}/g, () => part(m[i++], depth + 1)); }
    }
    return s;
  };
  /** A changing part may be a list of names ("Venus, Mars"): each is looked up. */
  const part = (s: string, depth: number): string => { const t = one(s, depth); return t === s && s.includes(", ") ? s.split(", ").map((x) => one(x, depth)).join(", ") : t; };
  return (raw) => {
    const s = raw.replace(/\s+/g, " ").trim();
    if (!s) return raw;
    const t = one(s, 0);
    return t === s ? raw : `${/^\s/.test(raw) ? " " : ""}${t}${/\s$/.test(raw) ? " " : ""}`;
  };
}

export function translateTree(root: Node, t: Translate): void {
  const text = (n: Text) => { const v = t(n.data); if (v !== n.data) n.data = v; };
  const attrs = (e: Element) => { for (const a of ATTRS) { const v = e.getAttribute(a); if (v) { const w = t(v); if (w !== v) e.setAttribute(a, w); } } };
  if (root.nodeType === 3) { if (!root.parentElement?.closest(SKIP)) text(root as Text); return; }
  if (root.nodeType !== 1 || (root as Element).closest(SKIP)) return;
  attrs(root as Element);
  for (const c of root.childNodes) translateTree(c, t);
}

let now: Translate = (s) => s;
/** A phrase in the language the page is in. */
export const translateNow: Translate = (s) => now(s);

/** Loads the chosen language and keeps the page in it as things change. Does nothing for English. */
export async function startI18n(): Promise<void> {
  const lang = savedLang();
  for (const s of document.querySelectorAll<HTMLSelectElement>("select.lang-pick")) {
    s.innerHTML = LANGS.map((l) => `<option value="${l.id}" lang="${l.id}">${l.name}</option>`).join("");
    s.value = lang;
    s.addEventListener("change", () => { saveLang(s.value as Lang); location.reload(); });
  }
  if (lang === "en") return;
  const t = translator((await DICTS[lang]()).default);
  now = t;
  document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
  for (const w of ["On", "Off"]) document.documentElement.style.setProperty(`--${w.toLowerCase()}`, JSON.stringify(t(w))); // the words on the switches
  translateTree(document.body, t);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "childList") m.addedNodes.forEach((n) => translateTree(n, t));
      else if (m.type === "characterData") translateTree(m.target, t);
      else { const e = m.target as Element, a = m.attributeName!, v = e.getAttribute(a); if (v && !e.closest(SKIP)) { const w = t(v); if (w !== v) e.setAttribute(a, w); } }
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
