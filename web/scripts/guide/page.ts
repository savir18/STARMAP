// The frame round every guide page: head, header, footer and the few shapes the pages are made of.
import { createHash } from "node:crypto";
import { escapeHtml as esc } from "./chart";

export const SITE = "https://savir18.github.io/STARMAP/";
export const REPO = `<a class="by-star" href="https://github.com/savir18/STARMAP" target="_blank" rel="noopener">`;
/** Where the words were last changed. The calendar pages use the day they were built instead. */
export const WRITTEN = "2026-12-27";
export interface Page {
  /** Folder under guide/, "" for the front page. */
  path: string;
  title: string; about: string; h1: string;
  /** Under the title: one or two plain sentences. */
  lead: string;
  /** Button into the live site: words, and what follows the site's address. */
  open: [string, string]; more?: [string, string];
  picture: string; body: string;
  /** Share picture under guide/cards/, and what it shows. */
  card: string; cardAlt: string;
  /** Trail back up: [name, path]. */
  up?: [string, string][];
  daily?: boolean;
}
export const urlOf = (p: { path: string }): string => `${SITE}guide/${p.path ? `${p.path}/` : ""}`;
const LOGO = `<svg viewBox="0 0 64 64" class="logo" aria-hidden="true"><ellipse cx="32" cy="50" rx="21" ry="6" fill="none" class="lc" stroke-opacity=".55" stroke-width="2"/><path d="M11 50 32 16 53 50" fill="none" class="lc" stroke-width="2.4" stroke-linejoin="round"/><circle cx="11" cy="50" r="3.8" class="lf"/><circle cx="53" cy="50" r="3.8" class="lf"/><path d="M32 4 35.3 11.7 43 15 35.3 18.3 32 26 28.7 18.3 21 15 28.7 11.7Z" class="star"/></svg>`;
export const TOP: [string, string][] = [["Constellations", "constellations"], ["Objects", "objects"], ["Tonight", "tonight"], ["Eclipses", "eclipses"]];

export const facts = (list: [string, string][]): string => `<dl class="facts">${list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
/** On a phone a table with long cells turns into a list: each row a small block, each cell with its heading beside it. */
export const table = (head: string[], rows: string[][], caption: string): string => {
  const long = (c: string) => { let n = 0, tag = false; for (const x of c) { if (x === "<") tag = true; else if (x === ">") tag = false; else if (!tag) n++; } return n >= 24; }; // letters on the page, not in the markup
  const short = head.length <= 3 && !rows.some((r) => r.some(long));
  return `<div class="table${short ? "" : " folds"}" tabindex="0" role="region" aria-label="${esc(caption)}"><table role="table"><thead role="rowgroup"><tr role="row">${head.map((h) => `<th scope="col" role="columnheader">${esc(h)}</th>`).join("")}</tr></thead><tbody role="rowgroup">${rows.map((r) => `<tr role="row">${r.map((c, k) => (k ? `<td role="cell" data-h="${esc(head[k])}">${c}</td>` : `<th scope="row" role="rowheader">${c}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
};
export const section = (title: string, html: string): string => `<section><h2>${esc(title)}</h2>${html}</section>`;
/** On a phone each part of a page is a heading you open; the first is open already. Without the script below every part is open, as on a computer. */
const folding = (body: string): string => body.replace(/<section><h2>([^]*?)<\/h2>([^]*?)<\/section>/g, (_, h: string, html: string) => `<section><h2>${h}</h2><details open><summary><span>${h}</span></summary><div>${html}</div></details></section>`);
export const FOLD = `if(innerWidth<641)document.querySelectorAll(".body details").forEach(function(d,i){d.open=!i})`;
const FOLD_HASH = createHash("sha256").update(FOLD).digest("base64");
export const para = (...text: string[]): string => text.map((t) => `<p>${esc(t)}</p>`).join("");

export function render(p: Page, css: { fonts: Record<string, string>; hash: string }, today: string): string {
  const deep = "../".repeat(p.path ? p.path.split("/").length : 0), root = `${deep}../`, url = urlOf(p), card = `${SITE}guide/cards/${p.card}.jpg`;
  const link = (html: string) => html.replaceAll("{guide}", deep || "./").replaceAll("{root}", root);
  const crumbs: [string, string][] = [["Starloom", SITE], ...(p.path ? [["Guide", urlOf({ path: "" })] as [string, string]] : []), ...(p.up ?? []).map(([n, q]): [string, string] => [n, urlOf({ path: q })]), [p.h1, url]];
  const data = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.about, image: card, url, mainEntityOfPage: url, datePublished: WRITTEN, dateModified: p.daily ? today : WRITTEN, isAccessibleForFree: true, inLanguage: "en", author: { "@type": "Person", name: "Savir Ghai" }, publisher: { "@type": "Organization", name: "Starloom", url: SITE } },
  ];
  const face = (family: string, key: string, weight: string) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(${root}assets/${css.fonts[key]}) format("woff2")}`;
  return link(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'sha256-${FOLD_HASH}'; base-uri 'none'; form-action 'none'" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<meta name="theme-color" content="#05090c" />
<title>${esc(p.title)} · Starloom</title>
<meta name="description" content="${esc(p.about)}" />
<link rel="canonical" href="${url}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Starloom" />
<meta property="og:title" content="${esc(p.title)}" />
<meta property="og:description" content="${esc(p.about)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${card}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${esc(p.cardAlt)}" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
<link rel="icon" type="image/svg+xml" href="{root}icon.svg" />
<link rel="apple-touch-icon" href="{root}apple-touch-icon.png" />
<style>${face("Unbounded", "unbounded", "200 900")}${face("Geist", "geist", "100 900")}${face("DM Mono", "mono", "400")}</style>
<link rel="stylesheet" href="{guide}guide.css?${css.hash}" />
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<header class="top"><a class="brand" href="{root}">${LOGO}<span>Starloom</span></a><nav aria-label="Guide">${TOP.map(([n, q]) => `<a href="{guide}${q}/"${p.path.split("/")[0] === q ? ' aria-current="true"' : ""}>${n}</a>`).join("")}</nav><a class="go" href="{root}">Open the star map</a></header>
<main id="main">
<div class="hero"><div class="say">${p.path ? `<nav class="crumbs" aria-label="Where you are"><a href="{guide}">Guide</a>${(p.up ?? []).map(([n, q]) => `<a href="{guide}${q}/">${esc(n)}</a>`).join("")}</nav>` : ""}<h1>${esc(p.h1)}</h1><p class="lead">${esc(p.lead)}</p><p class="acts"><a class="main" href="{root}${esc(p.open[1])}">${esc(p.open[0])}</a>${p.more ? `<a class="second" href="{root}${esc(p.more[1])}">${esc(p.more[0])}</a>` : ""}</p></div><div class="pic">${p.picture}</div></div>
<div class="body">${folding(p.body)}</div>
<script>${FOLD}</script>
</main>
<footer><div><p>Starloom is a free 3D star map of 7.3 million real stars, made by Savir Ghai. There is nothing to install and no account is needed.</p><p>Star data: ESA/Gaia/DPAC. Constellation lines: d3-celestial by Olaf Frohn.</p></div><div class="ask"><p>Did this help? A star on GitHub helps other people find it.</p>${REPO}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.800 2.850 5.900 6.450.900-4.700 4.500 1.150 6.400L12 17.400l-5.750 3.100 1.150-6.400-4.700-4.500 6.450-.900z"/></svg><span>Star on GitHub</span></a></div></footer>
</body>
</html>
`);
}
