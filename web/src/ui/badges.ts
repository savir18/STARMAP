// Badge medals: a round medal with its own picture, gold when earned (violet for the rare ones), a dim engraving when not.
import { BADGES } from "./games";

export const GLYPHS: Record<string, string> = {
  "first-tour": '<path d="M12 4l3 8-3 8-3-8z"/><circle cx="12" cy="12" r="1.6"/>',
  scholar: '<path d="M3 10l9-4 9 4-9 4z"/><path d="M7 12v4c2.5 2 7.5 2 10 0v-4M21 10v5"/>',
  student: '<path d="M4 6c3-1 5.5-.5 8 1 2.5-1.5 5-2 8-1v12c-3-1-5.5-.5-8 1-2.5-1.5-5-2-8-1z"/><path d="M12 7v12"/>',
  hunter: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
  "con-ace": '<circle cx="5" cy="16" r="1.4"/><circle cx="10" cy="7" r="1.4"/><circle cx="15" cy="13" r="1.4"/><circle cx="20" cy="6" r="1.4"/><path d="M5 16l5-9 5 6 5-7"/>',
  daily: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="M12 13l1 2 2 .3-1.5 1.4.4 2.2-1.9-1-1.9 1 .4-2.2L9 15.3l2-.3z"/>',
  perfect: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  explorer: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  witness: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  light: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  hidden: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/><path d="M10.5 8v5M8 10.5h5"/>',
  birthday: '<path d="M5 12h14v8H5z"/><path d="M5 15c2 1.5 3.5-1.5 5 0s3.5 1.5 5 0 2.5-1.5 4 0"/><path d="M12 12V8"/><path d="M12 4.5c1 1 1 2.3 0 3-1-.7-1-2 0-3z"/>',
  maker: '<circle cx="5" cy="18" r="1.4"/><circle cx="11" cy="9" r="1.4"/><circle cx="18" cy="14" r="1.4"/><path d="M5 18l6-9 7 5"/><path d="M15 3l3 3-6 6h-3v-3z"/>',
  satellites: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-35 12 12)"/><circle cx="19.6" cy="6" r="1.4" fill="currentColor"/>',
  planets: '<circle cx="5" cy="12" r="2.6"/><path d="M10 5.5a10 10 0 0 1 0 13M15 3.5a14 14 0 0 1 0 17"/><circle cx="11.7" cy="9.5" r="1.3"/><circle cx="17" cy="15.5" r="1.7"/>',
  depth: '<circle cx="4" cy="12" r="1.8" fill="currentColor"/><path d="M5.5 11.4 11 6M5.6 12 20 9M5.5 12.8 15 18.5" stroke-dasharray="1.6 1.8"/><path d="M11.4 6 20 9l-5 9.5z"/>',
  vr: '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3.5l-1.8-2.4a2.1 2.1 0 0 0-3.4 0L8.5 17H5a2 2 0 0 1-2-2z"/><path d="M12 1.500v3M7 2.500l1 2.200M17 2.500l-1 2.2"/>',
  scale: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 2"/>',
  meteor: '<circle cx="16.5" cy="7.5" r="2.5"/><path d="M14.7 9.3L4 20M12.5 7L6 13.5M17 12l-6.5 6.5"/>',
  "grand-tour": '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13.3 13.3 8.5 15.5 10.7 10.700z"/><path d="M12 3v1.800M12 19.200V21M3 12h1.800M19.2 12H21"/>',
  streak3: '<circle cx="5" cy="14" r="2.6"/><circle cx="12" cy="9" r="2.6"/><circle cx="19" cy="14" r="2.6"/><path d="M7 12.300l3-1.900M14 10.400l3 1.9"/>',
  streak7: '<path d="M12 2.500c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.2-3.7 2.2-5 .5 1.5 1 2 1.8 2.5.2-3.5.2-6 1.5-8.500z"/><path d="M12 14.500c1.2 1 1.7 1.9 1.7 2.900a1.7 1.7 0 0 1-3.4 0c0-1 .5-1.9 1.7-2.900z"/>',
  regular: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/><path d="M8.5 20.500l7 0"/>',
  eagle: '<path d="M2 9c4-1 7 0 10 3 3-3 6-4 10-3-1 4-4 6-7 6.500L12 20l-3-4.500C6 15 3 13 2 9z"/>',
  depth5: '<path d="M12 4l9 4.5-9 4.5-9-4.500z"/><path d="M3 12.5 12 17l9-4.500M3 16.5 12 21l9-4.5"/>',
  "deep-time": '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v4.500h-4.5"/><path d="M12 8v4.500l3 1.5"/>',
  reader: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.500h7M7 16h4"/>',
  orbits: '<circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="6.8"/><circle cx="12" cy="12" r="9.5"/>',
  station: '<path d="M2.5 7h5v10h-5zM16.5 7h5v10h-5zM7.5 12h9M10 9.500h4v5h-4zM12 9.500V6"/><path d="M2.5 12h5M16.5 12h5"/>',
  ride: '<path d="M4 20c1-7 6-13 16-16-3 10-9 15-16 16z"/><path d="M4 20 14 10"/><path d="M3 13l2-2M11 21l2-2"/>',
  systems10: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><ellipse cx="12" cy="12" rx="6" ry="3.2"/><ellipse cx="12" cy="12" rx="10" ry="6.5"/><circle cx="17.6" cy="11" r="1.3" fill="currentColor"/><circle cx="4.5" cy="16.3" r="1.5" fill="currentColor"/>',
  goldilocks: '<path d="M12 3c4 5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2-6 6-11z"/><path d="M9 14.500a3 3 0 0 0 3 3"/>',
  sizes: '<circle cx="3.8" cy="15.5" r="1.5"/><circle cx="9" cy="14.2" r="2.6"/><circle cx="17" cy="11.5" r="5"/><path d="M2 19.500h20"/>',
  planner: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15h6M12 12.200v5.6"/>',
  night: '<path d="M19 14.500A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.500z"/><path d="M17 4v4M15 6h4"/>',
  sharer: '<rect x="3" y="6" width="18" height="13" rx="1.5"/><path d="M14 9.500h4v3.500h-4zM6 10h5M6 13h5M6 16h8"/>',
  polyglot: '<path d="M4 4h11v8H9l-3 3v-3H4z"/><path d="M17 9h3v8h-2v3l-3-3H10v-2.5"/>',
  moon: '<path d="M15.5 4.500a8 8 0 1 0 0 15A9.500 9.500 0 0 1 15.500 4.500z"/><circle cx="9.500" cy="10" r="1.200"/><circle cx="11" cy="15" r="1"/>',
  listen: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  worlds: '<circle cx="8" cy="14" r="5"/><circle cx="17.500" cy="7" r="3"/><path d="M8 11.500V14l1.700 1.300"/>',
  hologram: '<path d="M4.5 19h15L14.5 13h-5zM9.5 13 6 4.5h12L14.5 13"/><circle cx="12" cy="8" r="1.8"/>',
  offline: '<path d="M12 4v9M8.5 9.5 12 13l3.5-3.5"/><path d="M4 14a8.5 8.5 0 0 0 16 0M7 20.5h10"/>',
  collector: '<path d="M4 11h16v8H4zM4 11c0-4 2-6 4-6h8c2 0 4 2 4 6"/><path d="M10.5 10h3v4h-3z"/>',
};
let drawn = 0;
const RARE = new Set(BADGES.filter((b) => b.rare).map((b) => b.id));

/** A medal as SVG: rim, face, the badge's picture. */
export function medalSvg(id: string, earned: boolean): string {
  const g = GLYPHS[id] ?? GLYPHS.perfect;
  const uid = `m${++drawn}`; // the same medal can be on the page twice; a gradient inside a hidden copy would not draw
  const rare = RARE.has(id), [m1, m2, m3, f1, f2, f3] = rare ? ["#f4e9ff", "#9a7bf0", "#3d2a8a", "#e9deff", "#a98cf5", "#5a43b8"] : ["#fff1c2", "#e0a83a", "#8a5a12", "#ffe9a8", "#f2b33d", "#c4851e"];
  const rim = earned ? `url(#${uid}r)` : "rgba(160,175,190,.28)";
  const face = earned ? `url(#${uid}f)` : "rgba(20,26,34,.9)";
  const ink = earned ? (rare ? "#1c1150" : "#3a2604") : "rgba(170,185,200,.45)";
  return `<svg class="medal${earned ? " earned" : ""}${rare ? " rare" : ""}" viewBox="0 0 48 48" aria-hidden="true">
<defs>${earned ? `<linearGradient id="${uid}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m1}"/><stop offset=".45" stop-color="${m2}"/><stop offset="1" stop-color="${m3}"/></linearGradient>
<radialGradient id="${uid}f" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${f1}"/><stop offset=".6" stop-color="${f2}"/><stop offset="1" stop-color="${f3}"/></radialGradient><linearGradient id="${uid}h" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="48" y2="48" spreadMethod="repeat"><stop offset="0" stop-color="#ff6b8b"/><stop offset=".18" stop-color="#ffd36a"/><stop offset=".36" stop-color="#7dffb0"/><stop offset=".54" stop-color="#5fd9ff"/><stop offset=".72" stop-color="#9a8bff"/><stop offset=".88" stop-color="#ff8bd6"/><stop offset="1" stop-color="#ff6b8b"/></linearGradient><clipPath id="${uid}c"><circle cx="24" cy="24" r="18.5"/></clipPath>` : ""}</defs>
<circle cx="24" cy="24" r="22" fill="${rim}"/>
<circle cx="24" cy="24" r="18.5" fill="${face}" stroke="${earned ? "rgba(90,55,5,.35)" : "rgba(170,185,200,.18)"}" stroke-width="1"/>
${earned ? `<g clip-path="url(#${uid}c)"><rect class="foil" x="-96" y="-96" width="240" height="240" fill="url(#${uid}h)" opacity="0"/></g>` : ""}
${earned ? '<circle cx="24" cy="24" r="20.3" fill="none" stroke="rgba(255,250,230,.55)" stroke-width=".6" stroke-dasharray="1.2 2.2"/>' : ""}
<g transform="translate(12 12)" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${g}</g>
${earned ? "" : '<g transform="translate(33 31)"><rect x="0" y="4" width="10" height="8" rx="1.5" fill="#0b1118" stroke="rgba(170,185,200,.5)"/><path d="M2.5 4V2.5a2.5 2.5 0 0 1 5 0V4" fill="none" stroke="rgba(170,185,200,.5)"/></g>'}
</svg>`;
}
