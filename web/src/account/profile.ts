// A profile: the name, emblem and favourite constellation someone picks after signing in. Only they see it.
export interface Profile {
  name: string; emblem: string; colour: string;
  /** Favourite constellation, by its short name ("Ori"), or "". */
  con: string;
  /** The day it was made (2026-12-22), and when it was last changed. */
  since: string; at: number;
}
export const NAME_MAX = 24;
export const COLOURS: Record<string, { name: string; hex: string }> = {
  teal: { name: "Teal", hex: "#3fd0e0" }, gold: { name: "Gold", hex: "#f2b33d" }, rose: { name: "Rose", hex: "#ff7d9c" },
  violet: { name: "Violet", hex: "#a98cf5" }, green: { name: "Green", hex: "#6fdc9a" }, blue: { name: "Blue", hex: "#6ea8ff" },
};
export const EMBLEMS: Record<string, { name: string; draw: string }> = {
  star: { name: "Star", draw: '<path d="M12 2.5c.8 5.6 3.9 8.7 9.5 9.5-5.6.8-8.7 3.9-9.5 9.5-.8-5.6-3.9-8.7-9.5-9.5 5.6-.8 8.7-3.9 9.5-9.500z"/>' },
  saturn: { name: "Saturn", draw: '<circle cx="12" cy="12" r="5"/><path d="M7.3 14.200C3.7 16.3 1.6 18 2.1 18.900c.9 1.5 6.6-.3 12.3-3.700S23.3 7 22.4 5.600c-.5-.9-3 .1-6.6 1.9"/>' },
  moon: { name: "Moon", draw: '<path d="M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500z"/>' },
  sun: { name: "Sun", draw: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.100M19.1 4.9 17 7M7 17l-2.1 2.1"/>' },
  comet: { name: "Comet", draw: '<circle cx="16.5" cy="7.5" r="3.5"/><path d="M13.5 9.5 3 20M12.5 6 5 12.500M18 11.5 11 19"/>' },
  rocket: { name: "Rocket", draw: '<path d="M12 2.500c3.5 2.5 5 6 5 10.500l-2 3H9l-2-3c0-4.5 1.5-8 5-10.500z"/><circle cx="12" cy="9" r="1.7"/><path d="M7 13l-3 3.500V19l4-2M17 13l3 3.500V19l-4-2M10.5 19l1.5 3 1.5-3"/>' },
  galaxy: { name: "Galaxy", draw: '<circle cx="12" cy="12" r="1.8"/><path d="M12 7.500c4 0 6 2.5 5 5.5-.8 2.5-3.5 4.5-7 4.5-4 0-7-2-7.5-5"/><path d="M12 16.500c-4 0-6-2.5-5-5.5.8-2.5 3.5-4.5 7-4.5 4 0 7 2 7.5 5"/>' },
  telescope: { name: "Telescope", draw: '<path d="M3 12.5 16 5l2.5 4.3-13 7.500zM16 5l2-1.2 3 5.2-2.5 1.300M12 13.5 8.5 21.500M12.5 13.200l4 8.3"/>' },
  orbit: { name: "Atom of orbits", draw: '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)"/>' },
  helmet: { name: "Astronaut", draw: '<circle cx="12" cy="11" r="8.5"/><rect x="6.5" y="7" width="11" height="8" rx="4"/><path d="M7 18v3h10v-3M9 9.500c.8-.8 1.7-1 2.5-1"/>' },
  dipper: { name: "Dipper", draw: '<path d="M2.5 6 7 7.500l3.5 3 4 1.5 1 6 5.5-1 .5-6.5-6.5 1.5"/><circle cx="2.5" cy="6" r="1"/><circle cx="7" cy="7.5" r="1"/><circle cx="10.5" cy="10.5" r="1"/><circle cx="15.5" cy="18" r="1"/><circle cx="21" cy="17" r="1"/>' },
  eclipse: { name: "Eclipse", draw: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.500a8.5 8.5 0 0 1 0 17 11 11 0 0 0 0-17z"/><path d="M12 1v1M23 12h-1M12 23v-1M1 12h1"/>' },
};
export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A name as it can be shown: no line breaks or invisible characters, not too long. */
export const cleanName = (s: unknown): string => (typeof s === "string" ? [...s.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, NAME_MAX).join("").trim() : "");

/** A valid profile, or null when there is none. */
export function cleanProfile(j: unknown): Profile | null {
  if (!j || typeof j !== "object") return null;
  const o = j as Record<string, unknown>, name = cleanName(o.name), at = Number(o.at);
  if (!name) return null;
  const pick = (v: unknown, from: object, first: string) => (typeof v === "string" && Object.hasOwn(from, v) ? v : first);
  return {
    name, emblem: pick(o.emblem, EMBLEMS, "star"), colour: pick(o.colour, COLOURS, "teal"),
    con: typeof o.con === "string" && /^[A-Za-z]{2,4}\d?$/.test(o.con) ? o.con : "",
    since: typeof o.since === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.since) ? o.since : today(),
    at: Number.isFinite(at) && at > 0 ? Math.floor(at) : 0,
  };
}

/** Ranks go up with the number of badges. */
export const RANKS: [number, string][] = [[0, "New stargazer"], [3, "Skywatcher"], [8, "Star hopper"], [15, "Navigator"], [24, "Astronomer"], [34, "Keeper of the sky"]];
export function rank(badges: number): { name: string; next: { name: string; need: number } | null } {
  let i = 0;
  while (i + 1 < RANKS.length && badges >= RANKS[i + 1][0]) i++;
  return { name: RANKS[i][1], next: RANKS[i + 1] ? { name: RANKS[i + 1][1], need: RANKS[i + 1][0] - badges } : null };
}

let drawn = 0; // each copy gets its own gradient: one inside a hidden copy would not draw
/** The emblem on a disc in the chosen colour. */
export function emblemSvg(emblem: string, colour: string): string {
  if (!Object.hasOwn(EMBLEMS, emblem)) emblem = "star"; // only names from the lists go into the markup
  if (!Object.hasOwn(COLOURS, colour)) colour = "teal";
  const e = EMBLEMS[emblem], c = COLOURS[colour].hex, id = `em${++drawn}`;
  return `<svg class="emblem" data-look="${emblem}-${colour}" viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity=".08"/></radialGradient></defs>
<circle cx="24" cy="24" r="22.5" fill="#0a1119"/><circle cx="24" cy="24" r="22.5" fill="url(#${id})" stroke="${c}" stroke-width="1.5"/><g transform="translate(12 12)" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${e.draw}</g></svg>`;
}
