// Badge medals: a round medal with its own picture, gold when earned, a dim engraving when not.

const GLYPH: Record<string, string> = {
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
  vr: '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3.5l-1.8-2.4a2.1 2.1 0 0 0-3.4 0L8.500 17H5a2 2 0 0 1-2-2z"/><path d="M12 1.500v3M7 2.500l1 2.200M17 2.500l-1 2.200"/>',
  scale: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 2"/>',
  meteor: '<circle cx="16.5" cy="7.5" r="2.5"/><path d="M14.7 9.3L4 20M12.5 7L6 13.5M17 12l-6.5 6.5"/>',
};

/** A medal as SVG: rim, face, the badge's picture. */
export function medalSvg(id: string, earned: boolean): string {
  const g = GLYPH[id] ?? GLYPH.perfect;
  const uid = `m-${id}-${earned ? 1 : 0}`;
  const rim = earned ? `url(#${uid}r)` : "rgba(160,175,190,.28)";
  const face = earned ? `url(#${uid}f)` : "rgba(20,26,34,.9)";
  const ink = earned ? "#3a2604" : "rgba(170,185,200,.45)";
  return `<svg class="medal${earned ? " earned" : ""}" viewBox="0 0 48 48" aria-hidden="true">
<defs>${earned ? `<linearGradient id="${uid}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c2"/><stop offset=".45" stop-color="#e0a83a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
<radialGradient id="${uid}f" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".6" stop-color="#f0bd52"/><stop offset="1" stop-color="#c4851e"/></radialGradient>` : ""}</defs>
<circle cx="24" cy="24" r="22" fill="${rim}"/>
<circle cx="24" cy="24" r="18.5" fill="${face}" stroke="${earned ? "rgba(90,55,5,.35)" : "rgba(170,185,200,.18)"}" stroke-width="1"/>
${earned ? '<circle cx="24" cy="24" r="20.3" fill="none" stroke="rgba(255,250,230,.55)" stroke-width=".6" stroke-dasharray="1.2 2.2"/>' : ""}
<g transform="translate(12 12)" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${g}</g>
${earned ? "" : '<g transform="translate(33 31)"><rect x="0" y="4" width="10" height="8" rx="1.5" fill="#0b1118" stroke="rgba(170,185,200,.5)"/><path d="M2.5 4V2.5a2.5 2.5 0 0 1 5 0V4" fill="none" stroke="rgba(170,185,200,.5)"/></g>'}
</svg>`;
}
