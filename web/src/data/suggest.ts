// A kinder search: other names people use for the same thing, and the nearest name when a word is misspelt.
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’*]/g, "").replace(/\s+/g, " ").trim();

/** Everyday names, and the Indian names of bright stars. */
const ALSO: Record<string, string[]> = {
  Polaris: ["north star", "pole star", "dhruva", "dhruv tara", "ध्रुव तारा", "ध्रुव"], Sirius: ["dog star", "brightest star", "lubdhaka", "लुब्धक"], Betelgeuse: ["ardra", "आर्द्रा"],
  Aldebaran: ["rohini", "रोहिणी", "eye of the bull"], Spica: ["chitra", "चित्रा"], Arcturus: ["swati", "स्वाति"], Regulus: ["magha", "मघा"], Antares: ["jyeshtha", "ज्येष्ठा", "heart of the scorpion"],
  Vega: ["abhijit", "अभिजित"], Altair: ["shravana", "श्रवण"], Canopus: ["agastya", "अगस्त्य"], "Proxima Centauri": ["nearest star", "closest star"], Algol: ["demon star"],
  Pleiades: ["seven sisters", "krittika", "कृत्तिका", "subaru"], Orion: ["mriga", "the hunter"], "Ursa Major": ["great bear", "सप्तर्षि"], Venus: ["evening star", "morning star", "shukra", "शुक्र"], Mars: ["red planet", "mangal", "मंगल"], Jupiter: ["guru", "गुरु"], Saturn: ["shani", "शनि", "ringed planet"], Mercury: ["budh", "बुध"], Moon: ["chandra", "चंद्र", "चाँद"], Sun: ["surya", "सूर्य"],
};
const PAIRS = Object.entries(ALSO).flatMap(([name, l]) => l.map((a) => [fold(a), a, name] as const));
/** The usual name behind another one, once enough of it is typed: "north st" → Polaris. */
export function alsoKnown(q: string): { name: string; via: string } | null {
  const t = fold(q);
  if (t.length < 2) return null;
  const hit = PAIRS.find(([a]) => a === t) ?? (t.length >= 4 ? PAIRS.find(([a]) => a.startsWith(t)) : undefined);
  return hit ? { name: hit[2], via: hit[1] } : null;
}

/** Slips of the finger between two words: a letter added, lost, changed, or two swapped. Stops counting past `max`. */
export function slips(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let least = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
      least = Math.min(least, row[j]);
    }
    if (least > max) return max + 1;
    two = one; one = row;
  }
  return one[b.length];
}
/** The names closest to a misspelt word, best first. Numbers are left alone: M32 is not a slip for M31. */
export function nearest(q: string, names: Iterable<string>, limit = 3): string[] {
  const t = fold(q);
  if (t.length < 4 || t.length > 30 || /\d/.test(t)) return [];
  const max = t.length < 6 ? 1 : t.length < 10 ? 2 : 3, found = new Map<string, number>();
  for (const n of names) {
    const f = fold(n).replace(/^the /, "");
    if (f.length < 3 || found.has(n)) continue;
    // also while it is still being typed: compare with the start of a longer name
    const d = Math.min(slips(t, f, max), f.length > t.length ? slips(t, f.slice(0, t.length), max - 1) + 0.5 : 99);
    if (d <= max) found.set(n, d + (f[0] === t[0] ? 0 : 0.4));
  }
  return [...found].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).slice(0, limit).map(([n]) => n);
}
