// Every guide page: one for each constellation and famous object, and one for each thing people look up about the sky.
import { readFileSync } from "node:fs";
import { FAMOUS, type Famous, type ObjectKind } from "../../src/data/objects";
import { OBJECT_SLUGS, slug } from "../../src/data/guide";
import { chart, escapeHtml as esc } from "./chart";
import { bestMonth, hex, loadFacts, loadStars, LY, seenFrom, type Facts, type Star } from "./facts";
import { WORDS } from "./constellations";
import { OBJECT_WORDS } from "./objects";
import { facts, para, section, table, urlOf, type Page } from "./page";
import { day, eclipses, monthName, moonLit, moonWord, phases, planetsNow, showers, time } from "./sky";

export const light = (ly: number): string => (ly < 100 ? ly.toFixed(ly < 20 ? 1 : 0) : (ly < 1000 ? Math.round(ly / 10) * 10 : Math.round(ly / 100) * 100).toLocaleString("en-US"));
const lat = (d: number): string => (Math.round(Math.abs(d)) === 0 ? "the equator" : `${Math.round(Math.abs(d))}° ${d > 0 ? "north" : "south"}`);
const list = (a: string[]): string => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const n = (s: string | number) => `<span class="n">${esc(String(s).replace(/-(?=\d)/g, "−"))}</span>`; // a real minus sign
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A star's name, or the best label there is for it. */
const called = (s: Star): string => s.name || s.bayer || (s.hip ? `HIP ${s.hip}` : "");
const KIND: Record<ObjectKind, string> = { star: "Star", system: "Star system", blackhole: "Black hole", cluster: "Star cluster", nebula: "Nebula", galaxy: "Galaxy", simulation: "Simulation" };
const pic = (id: string, alt: string, eager = true) => `<img src="{guide}pictures/${id}.webp" width="1280" height="720" alt="${esc(alt)}"${eager ? "" : ' loading="lazy"'}>`;

export interface Site { pages: Page[]; stars: Star[]; cons: Facts[] }
export function guide(now: Date): Site {
  const stars = loadStars(), cons = loadFacts(stars), byId = new Map(cons.map((c) => [c.id, c])), byName = new Map(cons.map((c) => [c.name, c])), pages: Page[] = [];
  const conPath = (c: Facts) => `constellations/${slug(c.name)}`, conLink = (c: Facts) => `<a href="{guide}${conPath(c)}/">${esc(c.name)}</a>`;
  const linkCon = (name: string): string => { const c = byName.get(name) ?? cons.find((x) => slug(x.name) === slug(name)); return c ? conLink(c) : esc(name); };
  const objPath = (o: Famous) => `objects/${OBJECT_SLUGS[o.id]}`;
  const whereIs = (o: Famous): Facts | undefined => o.sky && cons.map((c) => ({ c, s: c })).find(({ c }) => c.id === conAt(o.sky![0], o.sky![1]))?.c;
  const conAt = (ra: number, dec: number): string => { let best = "", d = 9; for (const s of stars) { const k = Math.hypot((((s.ra - ra + 540) % 360) - 180) * Math.cos((dec * Math.PI) / 180), s.dec - dec); if (k < d) { d = k; best = s.con; } } return best; };
  const objCon = new Map(FAMOUS.map((o) => [o.id, o.id === "gaiabh3" ? byId.get("Aql") : whereIs(o)]));
  const objCard = (o: Famous) => `<li><a href="{guide}${objPath(o)}/">${pic(o.id, "", false)}<b>${esc(o.name)}</b><span>${esc(o.tagline)}</span></a></li>`;
  const small = (c: Facts, label = `${c.name}, drawn from its real stars`) => chart(cons, stars, { w: 480, h: 300, centre: c.centre, span: 40, lit: c.id, label, names: false, faintest: 4.8 });
  const conCard = (c: Facts) => `<li><a href="{guide}${conPath(c)}/">${small(c)}<b>${esc(c.name)}</b><span>${esc(cap(WORDS[c.id].is))} · ${monthName(c.month)}</span></a></li>`;
  const showerOf = showers(now);

  // ---------------------------------------------------------------- constellations
  for (const c of cons) {
    const w = WORDS[c.id], seen = seenFrom(c.decMin, c.decMax), top = c.stars.filter((s) => called(s)).slice(0, 8), here = FAMOUS.filter((o) => objCon.get(o.id)?.id === c.id && o.kind !== "simulation"), rain = showerOf.filter((s) => s.con === c.name);
    const next = c.next.map((x) => byId.get(x)).filter((x): x is Facts => !!x);
    const where = seen.all[0] <= -90 + 1 ? `anywhere south of ${lat(seen.all[1])}` : seen.all[1] >= 89 ? `anywhere north of ${lat(seen.all[0])}` : `between ${lat(seen.all[1])} and ${lat(seen.all[0])}`;
    pages.push({
      path: conPath(c), up: [["Constellations", "constellations"]], h1: c.name, title: `${c.name} constellation: star map, stars and how to find it`,
      about: `Where to find ${c.name}, ${w.is}: a chart from real star positions, its brightest stars and their distances, the best month to see it, and its story.`.slice(0, 200),
      lead: `${cap(w.is)}. It is highest in the evening sky in ${monthName(c.month)}.`,
      open: [`See ${c.name} in the live sky`, `?see=${c.id.toLowerCase()}#planetarium`], more: ["See how deep it is in 3D", `?see=${c.id.toLowerCase()}&in=3d#planetarium`],
      picture: chart(cons, stars, { w: 1000, h: 720, centre: c.centre, span: 40, lit: c.id, label: `Star chart of ${c.name}, with its lines and brightest stars` }),
      card: `constellation-${slug(c.name)}`, cardAlt: `Star chart of ${c.name}`,
      body: section("How to find it", para(w.find))
        + section("The story", para(w.story))
        + section("In numbers", facts([["Best evening month", monthName(c.month)], ["All of it rises", where], ["Size", `about ${c.area} square degrees`], ["Rank by size", `${c.rank} of 88`], ["Stars brighter than magnitude 6", String(c.naked)], ["In star names", c.genitive]]))
        + section("Its brightest stars", table(["Star", "Brightness", "Distance"], top.map((s) => [`<span class="sw" style="background:${hex(s.rgb)}"></span>${esc(called(s))}`, n(`mag ${s.g.toFixed(1)}`), s.ly ? n(`${light(s.ly)} light-years`) : "not known well"]), `Brightest stars of ${c.name}`)
          + `<p class="note">The dot is the star's real colour. Smaller magnitudes are brighter. These are measured in Gaia's own colour band, so they can differ a little from other lists.</p>`)
        + (here.length ? section("Turn these in 3D", `<ul class="cards">${here.map(objCard).join("")}</ul>`) : "")
        + (c.deep.length ? section("Messier objects", table(["Object", "What it is", "Brightness"], c.deep.map((d) => [esc(d.name === d.id ? d.id : `${d.id}, ${d.name}`), esc(d.kind), Number.isFinite(d.mag) ? n(`mag ${d.mag.toFixed(1)}`) : ""]), `Messier objects in ${c.name}`)) : "")
        + (rain.length ? section("Meteor shower", rain.map((r) => `<p>The ${esc(r.shower.name)} seem to stream from here. They next peak around ${day(r.peak)}. <a href="{guide}meteor-showers/">All the year's showers</a></p>`).join("")) : "")
        + section("Next to it", `<ul class="links">${next.map((x) => `<li>${conLink(x)}</li>`).join("")}</ul>`),
    });
  }
  pages.push({
    path: "constellations", h1: "All 88 constellations", title: "All 88 constellations, with star charts and the best month for each",
    about: "Every constellation with a chart drawn from real star positions, its story, how to find it, its brightest stars and the month it is highest in the evening.",
    lead: "Each chart is drawn from measured star positions. Pick one to learn how to find it, what it shows and which stars are in it.",
    open: ["Open the planetarium", "#planetarium"], more: ["Play the constellation quiz", "?play=con#planetarium"], picture: chart(cons, stars, { w: 1000, h: 720, centre: [84, 10], span: 74, label: "Star chart of the winter sky round Orion" }), card: "constellations", cardAlt: "Star chart round Orion",
    body: section("What is up when", `<p>This is what stands highest at about nine in the evening. The stars rise four minutes earlier each night, so the same sky comes round again after a year.</p>` + table(["Month", "Highest in the evening"], Array.from({ length: 12 }, (_, m) => [monthName(m), cons.filter((c) => c.month === m).map(conLink).join(", ")]), "Constellations by month"))
      + `<section class="wide"><h2>From Andromeda to Vulpecula</h2><ul class="cards">${cons.map(conCard).join("")}</ul></section>`,
  });

  // ---------------------------------------------------------------- objects
  const mags = new Map((JSON.parse(readFileSync(new URL("../../public/data/messier.json", import.meta.url), "utf8")).objects as { id: string; mag: number }[]).map((m) => [m.id, Number(m.mag)]));
  for (const o of FAMOUS) {
    const w = OBJECT_WORDS[o.id], c = objCon.get(o.id), sim = o.kind === "simulation", film = o.id !== "sim-collision";
    const extra: [string, string][] = [...(c ? [["Constellation", c.name] as [string, string]] : []), ...(o.sky ? [["Best evening month", monthName(c?.month ?? bestMonth(o.sky[0]))] as [string, string]] : []), ...(o.dso && mags.has(o.dso) ? [["Brightness", `magnitude ${mags.get(o.dso)!.toFixed(1)}`] as [string, string]] : [])];
    const kin = FAMOUS.filter((x) => x !== o && (x.kind === o.kind || objCon.get(x.id)?.id === c?.id)).slice(0, 3);
    pages.push({
      path: objPath(o), up: [["Objects", "objects"]], h1: o.name, title: sim ? `${o.name}: watch the simulation` : `${o.name} in 3D: facts, pictures and where to find it`,
      about: `${o.tagline}. ${sim ? "Watch it happen in your browser, and read what is likely and what is not." : `Turn ${o.name.replace(/^The /, "the ")} in 3D in your browser, and learn how far it is, how big it is and how to see the real one.`}`,
      lead: `${o.tagline}.`, open: [sim ? "Run the simulation" : "Turn it in 3D", `#objects/${o.id}`], more: film ? ["See all objects", "#objects"] : ["Watch the film", "#films"],
      picture: pic(o.id, `${o.name}, drawn as a 3D model`), card: `object-${OBJECT_SLUGS[o.id]}`, cardAlt: `${o.name} as a 3D model`,
      body: section(sim ? "What you will see" : "What it is", para(o.text, w.more))
        + section(sim ? "See the real thing" : "How to see it", para(w.see))
        + section("In numbers", facts([["Type", KIND[o.kind]], ...o.facts.map(([k, v]): [string, string] => [k, cap(v)]), ...extra]))
        + (o.sky ? section("Where it is", `${chart(cons, stars, { w: 900, h: 560, centre: o.sky, span: 46, ring: { at: o.sky, label: o.name }, label: `Star chart showing where ${o.name} is` })}${c ? `<p class="note">It is in the direction of ${conLink(c)}.</p>` : ""}`) : "")
        + section("See also", `<ul class="cards">${kin.map(objCard).join("")}</ul>`)
        + section("About the picture", para(sim ? "The picture is from Starloom's own simulation. It shows one likely way for things to go, not a forecast of every detail." : "The picture is a 3D model drawn by Starloom from published sizes, colours and shapes. It is not a photograph. In the live version you can turn it, zoom in, and see a real photo beside it.")),
    });
  }
  const groups: [string, ObjectKind[]][] = [["Stars", ["star", "system"]], ["Black holes", ["blackhole"]], ["Clusters", ["cluster"]], ["Nebulae", ["nebula"]], ["Galaxies", ["galaxy"]], ["Simulations", ["simulation"]]];
  pages.push({
    path: "objects", h1: "Famous objects in 3D", title: "Stars, nebulae, black holes and galaxies in 3D", about: "Turn famous stars, nebulae, star clusters, black holes and galaxies in 3D in your browser, with facts and how to see each one in the real sky.",
    lead: "Thirty-two of the sky's best sights and two simulations, all drawn live in your browser. Each page tells you how to see the real one.", open: ["Open the 3D gallery", "#objects"], more: ["Watch the films", "#films"], picture: pic("m51", "The Whirlpool Galaxy as a 3D model"), card: "objects", cardAlt: "The Whirlpool Galaxy as a 3D model",
    body: groups.map(([name, kinds]) => `<section class="wide"><h2>${name}</h2><ul class="cards">${FAMOUS.filter((o) => kinds.includes(o.kind)).map(objCard).join("")}</ul></section>`).join(""),
  });

  // ---------------------------------------------------------------- the calendar pages
  const ph = phases(now, 52), lit = Math.round(moonLit(now) * 100), word = moonWord(now), planets = planetsNow(now), rain = showerOf[0], dark = ph.find((x) => x.name === "New Moon")!;
  const up = cons.filter((c) => c.month === now.getUTCMonth()), ecl = eclipses(now, 5), nextSun = ecl.find((e) => e.body === "Sun")!, nextMoon = ecl.find((e) => e.body === "Moon" && e.kind !== "penumbral")!;
  pages.push({
    path: "tonight", daily: true, h1: "Tonight's sky", title: "Tonight's sky: planets, Moon and constellations to see now", about: "What to look for in the sky tonight: which planets are up and when, the phase of the Moon, the constellations of the month and the next meteor shower. Updated every day.",
    lead: `${day(now)}. The Moon is ${lit}% lit${planets.some((p) => p.when !== "Too close to the Sun to see") ? `, and ${list(planets.filter((p) => p.when !== "Too close to the Sun to see").map((p) => p.name))} can be seen` : ""}.`, open: ["See the sky over your place", "#tonight"], more: ["Open the space calendar", "?play=calendar#planetarium"],
    picture: `<img src="{guide}pictures/tonight.webp" width="1280" height="720" alt="Starloom's view of the night sky over a dark horizon, with the Milky Way">`, card: "tonight", cardAlt: "The night sky in Starloom",
    body: section("Planets", table(["Planet", "When to look", "In front of", "Brightness"], planets.map((p) => [p.name, esc(p.when), linkCon(p.con), n(`mag ${p.mag.toFixed(1)}`)]), "Planets tonight") + `<p class="note">This is right for most places on Earth. For your exact times, open the live sky and let it use your position, which stays on your device.</p>`)
      + section("The Moon", `<p>${word}, ${lit}% lit. The next New Moon, when the sky is darkest, is on ${day(dark.at)}. <a href="{guide}moon-phases/">All the phases of the coming year</a></p>`)
      + `<section><h2>Constellations of ${monthName(now.getUTCMonth())}</h2><ul class="cards">${up.map(conCard).join("")}</ul></section>`
      + section("Coming up", `<p>The ${esc(rain.shower.name)} meteors peak around ${day(rain.peak)}. <a href="{guide}meteor-showers/">Meteor showers</a></p><p>The next eclipse of the Sun is on ${day(nextSun.at)}, and the next of the Moon that is easy to notice is on ${day(nextMoon.at)}. <a href="{guide}eclipses/">Eclipses</a></p>`),
  });
  const years = `${now.getUTCMonth() > 10 ? now.getUTCFullYear() + 1 : now.getUTCFullYear()}`;
  pages.push({
    path: "meteor-showers", daily: true, h1: `Meteor showers ${years}`, title: `Meteor showers ${years}: dates, where to look and how dark the Moon will be`, about: `When each of the ten main meteor showers of ${years} peaks, how many meteors to expect, where they seem to come from, and whether the Moon will spoil the view.`,
    lead: `Next: the ${rain.shower.name}, around ${day(rain.peak)}, with the Moon ${Math.round(rain.lit * 100)}% lit.`, open: ["Watch a shower in the live sky", "?play=meteors#planetarium"], more: ["Add them to your calendar", "?play=calendar#planetarium"],
    picture: chart(cons, stars, { w: 1000, h: 720, centre: [rain.shower.ra, rain.shower.dec], span: 60, ring: { at: [rain.shower.ra, rain.shower.dec], label: rain.shower.name }, label: `Star chart of where the ${rain.shower.name} come from` }), card: "meteor-showers", cardAlt: "Star chart of where the Geminid meteors come from",
    body: section("The next twelve months", table(["Shower", "Peak", "At best", "Comes from", "Moon"], showerOf.map((s) => [esc(s.shower.name), n(day(s.peak)), n(`${s.shower.zhr} an hour`), linkCon(s.con), s.lit < 0.25 ? "Dark sky" : s.lit < 0.6 ? "Some moonlight" : "Bright Moon"]), "Meteor showers") + `<p class="note">"At best" is the rate for a perfectly dark sky with the shower overhead. Expect a good deal fewer. The peak can move by a day.</p>`)
      + section("How to watch", para("Go somewhere dark, lie back and look at as much sky as you can. You need no telescope. Give your eyes 20 minutes away from your phone. The hours after midnight are usually best, because your side of the Earth is then facing forwards into the dust."))
      + section("What they are", para("A comet, and now and then an asteroid, leaves a trail of dust along its orbit. When the Earth crosses the trail each year, the grains burn up about 100 km above our heads. They travel side by side, and like railway tracks they seem to spread out from one point."))
      + section("Each shower", showerOf.map((s) => `<p><strong>${esc(s.shower.name)}.</strong> ${esc(s.shower.note)} Source: ${esc(s.shower.parent)}.</p>`).join("")),
  });
  const eclKind: Record<string, string> = { total: "Total", annular: "Annular (a ring)", partial: "Partial", hybrid: "Hybrid (ring and total)", penumbral: "Penumbral (a faint shading)" };
  const eclTable = (body: "Sun" | "Moon") => table(["Date", "Kind", "Greatest at (UTC)", "Where"], ecl.filter((e) => e.body === body).map((e) => [n(day(e.at)), eclKind[e.kind] ?? e.kind, n(time(e.at)), esc(e.where)]), `Eclipses of the ${body}`);
  pages.push({
    path: "eclipses", daily: true, h1: "Every eclipse for five years", title: `Solar and lunar eclipses ${now.getUTCFullYear() + (now.getUTCMonth() > 10 ? 1 : 0)} to ${ecl.at(-1)!.at.getUTCFullYear()}: dates and where to see them`, about: "The dates of all solar and lunar eclipses in the next five years, what kind each one is and where in the world it can be seen, including the long total eclipse of 2 August 2027.",
    lead: `The next eclipse of the Sun is ${nextSun.kind} and falls on ${day(nextSun.at)}.`, open: ["See eclipses for your place", "?play=calendar#planetarium"], picture: `<svg viewBox="0 0 1000 720" role="img" aria-label="Drawing of a total eclipse of the Sun"><defs><radialGradient id="c"><stop offset=".3" stop-color="#fff" stop-opacity=".95"/><stop offset=".36" stop-color="#e8f3ff" stop-opacity=".62"/><stop offset=".5" stop-color="#bcd8ee" stop-opacity=".26"/><stop offset=".72" stop-color="#8fb6d3" stop-opacity=".08"/><stop offset="1" stop-color="#8fb6d3" stop-opacity="0"/></radialGradient></defs><rect width="1000" height="720" fill="#03070a"/><ellipse cx="500" cy="360" rx="470" ry="340" fill="url(#c)" transform="rotate(-18 500 360)"/><circle cx="500" cy="360" r="132" fill="#020406"/><circle cx="604" cy="279" r="7" fill="#fff"/></svg>`, card: "eclipses", cardAlt: "Drawing of a total eclipse of the Sun",
    body: section("Eclipses of the Sun", eclTable("Sun") + `<p class="warn">Never look at the Sun without certified eclipse glasses. The only safe moment to look without them is totality itself, from inside the narrow path of a total eclipse.</p>`)
      + section("Eclipses of the Moon", eclTable("Moon") + `<p class="note">An eclipse of the Moon is safe to watch with nothing but your eyes, from anywhere the Moon is up. You will hardly notice a penumbral one.</p>`)
      + section("Why not every month?", para("The Moon's orbit is tilted by about five degrees, so at most New and Full Moons it passes above or below the line from the Sun to the Earth. Twice a year the line-up is close enough for eclipses, and they come in pairs or threes about two weeks apart."))
      + section("2 August 2027", para("This one is worth planning for. The Moon's shadow crosses southern Spain and North Africa, and near Luxor in Egypt the Sun stays hidden for over six minutes, one of the longest of this century. August skies there are almost always clear.")),
  });
  const moonRows: string[][] = []; for (let i = ph.findIndex((x) => x.name === "New Moon"); i + 3 < ph.length; i += 4) moonRows.push(ph.slice(i, i + 4).map((x) => n(day(x.at))));
  const moonSvg = (() => { // the eight phases, lit from the right, as seen from the north
    const names = ["New", "Crescent", "First quarter", "Gibbous", "Full", "Gibbous", "Last quarter", "Crescent"];
    return `<svg viewBox="0 0 1000 560" role="img" aria-label="The eight phases of the Moon">${names.map((name, k) => {
      const cx = 140 + (k % 4) * 240, cy = k < 4 ? 150 : 400, r = 78, a = (k / 8) * 2 * Math.PI, bulge = Math.cos(a) * r, wax = k <= 4;
      const limb = `M${cx} ${cy - r}A${r} ${r} 0 0 ${wax ? 1 : 0} ${cx} ${cy + r}`, inner = `A${Math.abs(bulge).toFixed(1)} ${r} 0 0 ${(bulge > 0) === wax ? 0 : 1} ${cx} ${cy - r}Z`;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#101b22"/>${k ? `<path d="${limb}${inner}" fill="#e6e2d6"/>` : ""}<text x="${cx}" y="${cy + 116}" text-anchor="middle" fill="#8fa5b3" font-family="Geist, sans-serif" font-size="22">${name}</text>`;
    }).join("")}</svg>`;
  })();
  pages.push({
    path: "moon-phases", daily: true, h1: `Moon phases ${years}`, title: `Moon phases ${years}: every New Moon, Full Moon and quarter`, about: `Dates of every New Moon, first quarter, Full Moon and last quarter for the next twelve months, and the phase of the Moon today.`,
    lead: `On ${day(now)}: ${word.toLowerCase()}, ${lit}% lit.`.replace("new moon", "New Moon").replace("full moon", "Full Moon"), open: ["Open the Moon tonight", "?play=moon#planetarium"], picture: moonSvg, card: "moon-phases", cardAlt: "The eight phases of the Moon",
    body: section("The next twelve months", table(["New Moon", "First quarter", "Full Moon", "Last quarter"], moonRows, "Phases of the Moon") + `<p class="note">Dates are in UTC, so they can fall a day later in Asia and Australia, or a day earlier in the Americas.</p>`)
      + section("Which phase for what", para("For faint things such as the Milky Way, galaxies and meteors, choose the week around New Moon. For the Moon itself, choose first quarter rather than Full Moon: shadows along the line between day and night make the craters stand out."))
      + section("Why it changes", para("Half of the Moon is always in sunlight. As it goes round us in about a month we see that lit half from different sides. It has nothing to do with the Earth's shadow, which falls on the Moon only during an eclipse. From south of the equator the picture is the other way up.")),
  });

  // ---------------------------------------------------------------- stars
  const V: [string, number, string][] = [["Sirius", -1.46, "CMa"], ["Canopus", -0.74, "Car"], ["Alpha Centauri", -0.27, "Cen"], ["Arcturus", -0.05, "Boo"], ["Vega", 0.03, "Lyr"], ["Capella", 0.08, "Aur"], ["Rigel", 0.13, "Ori"], ["Procyon", 0.34, "CMi"], ["Betelgeuse", 0.42, "Ori"], ["Achernar", 0.46, "Eri"], ["Hadar", 0.61, "Cen"], ["Altair", 0.76, "Aql"], ["Acrux", 0.76, "Cru"], ["Aldebaran", 0.86, "Tau"], ["Antares", 0.96, "Sco"], ["Spica", 0.97, "Vir"], ["Pollux", 1.14, "Gem"], ["Fomalhaut", 1.16, "PsA"], ["Deneb", 1.25, "Cyg"], ["Mimosa", 1.25, "Cru"], ["Regulus", 1.35, "Leo"]];
  const starNamed = (name: string) => stars.find((s) => s.name === (name === "Alpha Centauri" ? "Rigil Kentaurus" : name))!;
  pages.push({
    path: "brightest-stars", h1: "The 21 brightest stars", title: "The brightest stars in the night sky, in order, with distances", about: "The 21 stars of first magnitude in order of brightness, how far away each one is, which constellation it is in and the best month to see it.",
    lead: "These are the stars of \"first magnitude\". You can see all of them from a city, though never all from one place at once.", open: ["Find them in the live sky", "#planetarium"], more: ["Play Higher or lower", "?play=compare#planetarium"], picture: chart(cons, stars, { w: 1000, h: 720, centre: [100, 5], span: 74, label: "Star chart of the brightest part of the sky, round Orion" }), card: "brightest-stars", cardAlt: "Star chart round Orion and Sirius",
    body: section("In order", table(["Star", "Brightness", "Distance", "Constellation", "Best month"], V.map(([name, v, c]) => { const s = starNamed(name); return [`<span class="sw" style="background:${hex(s.rgb)}"></span>${name}`, n(`mag ${v.toFixed(2)}`), n(`${light(name === "Alpha Centauri" ? 4.34 : s.ly!)} light-years`), conLink(byId.get(c)!), monthName(byId.get(c)!.month)]; }), "The brightest stars") + `<p class="note">Brightness as the eye sees it (V). Betelgeuse and Antares vary, so they move up and down the list. Alpha Centauri, Capella and Acrux are several stars that look like one.</p>`)
      + section("Near or mighty?", para("A star can look bright because it is close or because it is truly powerful. Sirius and Alpha Centauri are near. Deneb, Rigel and Betelgeuse are hundreds of light-years away or more, and tens of thousands of times as luminous as the Sun.")),
  });
  const near = JSON.parse(readFileSync(new URL("../../public/data/near.json", import.meta.url), "utf8")) as { id: string[]; hip: number[]; x: number[]; y: number[]; z: number[]; bp_rp: number[]; rgb: number[]; g: number[] };
  const NEAR: [string, string, string][] = [["-71683", "Alpha Centauri A and B", "Two stars much like the Sun"], ["5853498713190525696", "Proxima Centauri", "Red dwarf, the nearest of all, with at least one planet"], ["4472832822427129472", "Barnard's Star", "Red dwarf that crosses our sky faster than any other star"], ["3864972938605115520", "Wolf 359", "Small, faint red dwarf that flares"], ["762815470562110464", "Lalande 21185", "Red dwarf, just too faint for the eye"], ["-32349", "Sirius A and B", "The brightest star of the night, with a white dwarf"], ["4075141768785646848", "Ross 154", "Young red dwarf that flares"], ["1926461164913660160", "Ross 248", "Red dwarf that will be the nearest star in about 36,000 years"], ["5164707970261890560", "Epsilon Eridani (Ran)", "Young orange star with a disc of dust and a planet"], ["6553614253923452800", "Lacaille 9352", "Red dwarf with planets"], ["3796072592206250624", "Ross 128", "Quiet red dwarf with a planet about the size of Earth"], ["1872046609345556480", "61 Cygni", "Two orange stars; the first distance to a star published, in 1838"], ["-37279", "Procyon A and B", "Bright white star with a white dwarf"], ["6412595290592307840", "Epsilon Indi", "Orange star with a giant planet and two brown dwarfs"], ["703790044252850688", "DX Cancri", "Very faint red dwarf"], ["2452378776434477184", "Tau Ceti", "The nearest single star much like the Sun"], ["2358524597030794112", "YZ Ceti", "Red dwarf with small, close-in planets"], ["3139847906307949696", "Luyten's Star", "Red dwarf with planets"], ["35226776302030976", "Teegarden's Star", "Tiny red dwarf with Earth-sized planets, found in 2003"], ["4810594479418041856", "Kapteyn's Star", "Very old red star that goes round the galaxy the wrong way"]];
  const nearRows = NEAR.map(([id, name, what]) => { const i = near.id.indexOf(id); if (i < 0) throw new Error(`${name} is not in near.json`); return { name, what, rgb: near.rgb[i], ly: name.startsWith("Alpha") ? 4.34 : Math.hypot(near.x[i], near.y[i], near.z[i]) * LY }; }).sort((a, b) => a.ly - b.ly);
  pages.push({
    path: "nearest-stars", h1: "The nearest stars", title: "The nearest stars to the Sun, with distances measured by Gaia", about: "Twenty of the closest stars to the Sun with their distances in light-years as measured by ESA's Gaia space telescope. Fly between them in 3D in your browser.",
    lead: "Most of the Sun's neighbours are small red stars too faint to see. Here are twenty of the closest, with distances from Gaia.", open: ["Fly between them in 3D", "#3d"], more: ["Compare the sizes of things", "?play=scale#planetarium"], picture: pic("proxima", "Proxima Centauri beside the Sun, as 3D models"), card: "nearest-stars", cardAlt: "Proxima Centauri beside the Sun, as 3D models",
    body: section("Twenty neighbours", table(["Star", "Distance", "What it is"], nearRows.map((r) => [`<span class="sw" style="background:${hex(r.rgb)}"></span>${esc(r.name)}`, n(`${r.ly.toFixed(2)} light-years`), esc(r.what)]), "The nearest stars") + `<p class="note">This is not a full list. It leaves out brown dwarfs, such as the pair Luhman 16 at 6.5 light-years, and some close pairs of stars that are hard for Gaia to measure. The bright stars' distances come from Gaia's forerunner, Hipparcos.</p>`)
      + section("How the distance is measured", para("Hold up a finger and close one eye, then the other: the finger jumps against the background. Gaia did the same with stars, looking at each one from opposite sides of the Earth's orbit. The nearer the star, the bigger the jump. Even for Proxima it is smaller than a coin seen from three kilometres away."))
      + section("What a light-year is", para("It is how far light goes in a year: about 9.5 trillion kilometres. When you look at Sirius you see it as it was more than eight years ago.")),
  });
  const crb = byId.get("CrB")!, blaze: [number, number] = [239.876, 25.92];
  pages.push({
    path: "blaze-star", h1: "The Blaze Star", title: "Blaze Star (T Coronae Borealis): where to look for the nova", about: "T Coronae Borealis, the Blaze Star, is due to flare up into naked-eye view for the first time since 1946. See exactly where to look, with a star chart.",
    lead: "A star you can't normally see is due to flare up and join the northern crown for a few nights. Nobody knows which night.", open: ["Find the spot in the live sky", "?see=crb#planetarium"], picture: chart(cons, stars, { w: 1000, h: 720, centre: [236, 28], span: 44, ring: { at: blaze, label: "Blaze Star" }, label: "Star chart showing where the Blaze Star is in Corona Borealis" }), card: "blaze-star", cardAlt: "Star chart showing where the Blaze Star is",
    body: section("Where to look", `<p>Follow the Big Dipper's handle to orange Arcturus. To the east of it is a small half circle of stars, ${conLink(crb)}. The Blaze Star is just outside the crown, near the star at its eastern end. Learn the shape now, and an extra star will be easy to spot. The crown is highest in the evening in ${monthName(crb.month)}; in winter and spring look before dawn.</p>`)
      + section("What will happen", para("The Blaze Star is really two stars, about 3,000 light-years away. A white dwarf pulls gas off a swollen red giant until, about every 80 years, the gas on its surface explodes. The star should jump from magnitude 10, far too faint for the eye, to about magnitude 2, as bright as the North Star. You should be able to see it without binoculars for several nights."))
      + section("Is it overdue?", para("It was seen to flare in 1866 and in 1946. Several predicted dates since 2024 have passed quietly, so treat any exact date with care. The star itself survives each time, and will do it all again.")),
  });

  // ---------------------------------------------------------------- the data, and what the site can do
  pages.push({
    path: "gaia-dr4", h1: "Gaia DR4, in your browser", title: "Gaia DR4 explained, with a 3D map you can explore", about: "What ESA's Gaia Data Release 4 is, what is new in it and how to explore 7.3 million of its stars in 3D in your browser, with nothing to install.",
    lead: "In December 2026 ESA released the most detailed map of our galaxy yet. You can fly through 7.3 million of its stars here.", open: ["Fly through the stars", "#3d"], more: ["Find stars by type or distance", "#map"], picture: `<img src="{guide}pictures/milky-way-map.webp" width="1280" height="720" alt="The whole sky as a map, with the Milky Way across it, drawn from Gaia data">`, card: "gaia-dr4", cardAlt: "The whole sky as a map, drawn from Gaia data",
    body: section("What Gaia did", para("Gaia was a space telescope that measured the position, distance, motion and colour of stars, over and over, from 2014 until 2025. It took no pretty pictures of single objects. Its product is a catalogue: a list of where things are and how they move, for nearly two billion stars."))
      + section("What is new in release 4", para("It came out on 2 December 2026 and uses five and a half years of measurements, about twice as long as the release before. Longer watching means better distances and motions. It also shows small wobbles in how stars move, which give away hidden companions: planets, and black holes that give off no light."))
      + section("What Starloom shows", `<ul class="links"><li><a href="{root}#map">7.3 million stars on the sky</a></li><li><a href="{root}#3d">Nearby stars in 3D</a></li><li><a href="{guide}black-holes/">Black holes</a></li><li><a href="{root}#films">Films made from the data</a></li></ul>`)
      + section("How it fits in a browser", para("The whole catalogue is far too big to download. A Python program takes every star brighter than magnitude 13 and packs its place, distance, motion and colour into small tiles. Your browser loads only the tiles you are looking at and draws them on your graphics card. The code is open source, under the MIT licence."))
      + section("Use the data yourself", para("Gaia's data are free for everybody. If you publish something made with them, credit ESA/Gaia/DPAC.")),
  });
  const obj = (id: string) => FAMOUS.find((o) => o.id === id)!;
  pages.push({
    path: "black-holes", h1: "Black holes you can visit", title: "Black holes in 3D: the nearest, the first photographed and our galaxy's own", about: "The black holes found by Gaia, the giant at the centre of the Milky Way and the first ever photographed. See light bend round them in 3D in your browser.",
    lead: "See how a black hole bends the light around it, and where the nearest ones are.", open: ["Turn a black hole in 3D", "#objects/m87star"], more: ["See Gaia's own black hole", "#objects/gaiabh3"], picture: pic("m87star", "The black hole M87*, as a 3D model"), card: "black-holes", cardAlt: "The black hole M87*, as a 3D model",
    body: `<section class="wide"><h2>Three to turn in 3D</h2><ul class="cards">${["m87star", "sgra", "gaiabh3"].map((x) => objCard(obj(x))).join("")}</ul></section>`
      + section("From near to far", table(["Black hole", "Distance", "Mass", "How it was found"], [["Gaia BH1", n("about 1,560 light-years"), n("9.6 Suns"), "A Sun-like star circles it every 186 days"], ["Gaia BH3", n("about 1,950 light-years"), n("31 Suns"), "An old giant star wobbles round it"], ["Gaia BH2", n("about 3,800 light-years"), n("8.9 Suns"), "A red giant circles it every 3.5 years"], ["Cygnus X-1", n("about 7,200 light-years"), n("21 Suns"), "X-rays from gas it pulls off a giant star"], ["Sagittarius A*", n("26,000 light-years"), n("4.3 million Suns"), "Stars whip round it at the galaxy's centre"], ["M87*", n("55 million light-years"), n("6.5 billion Suns"), "Photographed in 2019"]], "Black holes from near to far"))
      + section("Are they dangerous?", para("Not at this distance. A black hole pulls no harder than a star of the same mass would. If the Sun turned into one, which it can't, the Earth would go cold but stay in the same orbit."))
      + section("Why the ring looks folded", para("The disc of hot gas round a black hole is flat. Light from its far side is bent over the top and under the bottom on its way to us, so we see the back of the disc as an arch.")),
  });
  pages.push({
    path: "satellites", h1: "Every satellite, live in 3D", title: "Live satellite map in 3D: Starlink, the space station and passes over you", about: "See about 17,000 satellites round the Earth in 3D in your browser: Starlink, the space stations, GPS and more. Find out when you can see one pass over you.",
    lead: "About 17,000 working satellites round a real Earth, with fresh orbits every day.", open: ["Open the satellite map", "#satellites"], picture: `<img src="{guide}pictures/satellites.webp" width="1280" height="720" alt="Thousands of satellites as dots round the Earth">`, card: "satellites", cardAlt: "Thousands of satellites as dots round the Earth",
    body: section("What you can do", para("Tap any dot to learn what it is, how high and how fast it goes, and when you could see it from where you are. Search by name, or show one group at a time."))
      + section("Where they fly", table(["Orbit", "Height", "Once round", "Who is there"], [["Low", n("up to 2,000 km"), n("90 min to 2 h"), "Space stations, Starlink, satellites that watch the Earth"], ["Medium", n("around 20,000 km"), n("about 12 h"), "GPS, Galileo and other navigation"], ["Geostationary", n("35,786 km"), n("24 h"), "Television and weather; they seem to hang still"], ["Highly elliptical", n("near, then very far"), n("hours to days"), "Radio for the far north, and space telescopes"]], "Kinds of orbit"))
      + section("How to spot one", para("Look within an hour or two of sunset or before sunrise, when the sky is dark but the satellite, high up, is still in sunlight. It is a steady light that glides across in a few minutes with no blinking. If it blinks, it is an aeroplane. The International Space Station is the brightest by far.")),
  });
  pages.push({
    path: "exoplanets", h1: "Planets of other stars", title: "Exoplanets in 3D: explore planetary systems and compare them with ours", about: "Explore about 6,500 confirmed planets of other stars in your browser: watch them orbit, see true sizes and distances, and compare each system with our own.",
    lead: "About 6,500 worlds have been confirmed round other stars. See how their systems move, and how they compare with ours.", open: ["Explore the systems", "#planets"], more: ["Turn TRAPPIST-1 in 3D", "#objects/trappist1"], picture: `<img src="{guide}pictures/planetary-systems.webp" width="1280" height="720" alt="The seven planets of TRAPPIST-1 in their orbits">`, card: "exoplanets", cardAlt: "The seven planets of TRAPPIST-1 in their orbits",
    body: section("Good ones to start with", table(["System", "Distance", "Why look"], [[`<a href="{guide}${objPath(obj("trappist1"))}/">TRAPPIST-1</a>`, n("40 light-years"), "Seven planets the size of Earth, three where water could be liquid"], [`<a href="{guide}${objPath(obj("proxima"))}/">Proxima Centauri</a>`, n("4.2 light-years"), "The nearest planet beyond the Solar System"], ["51 Pegasi", n("50 light-years"), "The first planet found round a star like the Sun, in 1995"], ["Kepler-90", n("about 2,800 light-years"), "Eight known planets, as many as ours"], ["TOI-700", n("about 100 light-years"), "Two worlds near Earth's size in the right place for water"]], "Planetary systems"))
      + section("How they are found", para("Most planets were found because they pass in front of their star and dim it slightly. Others make their star wobble as they go round. Gaia looks for that wobble directly, as a small side-to-side motion on the sky, and its 2026 release lists thousands of candidates still to be checked."))
      + section("The habitable zone", para("It is the range of distances where a planet gets roughly the right warmth for liquid water. It says nothing about air or life: Venus is only just outside ours, and hot enough to melt lead.")),
  });
  pages.push({
    path: "vr", h1: "A planetarium in VR", title: "Free VR planetarium in your browser, for phones and headsets", about: "Stand under a dome of real stars in virtual reality, free and with nothing to install. Works with a phone in a cardboard or plastic VR box, and with VR headsets.",
    lead: "Stand under the real sky and let a guide bring nebulae down in front of you. It runs in the browser, on a phone or a headset.", open: ["Start in VR", "?play=vr#planetarium"], picture: `<img src="{guide}pictures/vr.webp" width="1280" height="720" alt="The sky split into two pictures, one for each eye">`, card: "vr", cardAlt: "The sky split into two pictures, one for each eye",
    body: section("With a phone", para("Open this page on the phone, start VR and slide the phone into any VR box, cardboard or plastic. Turn your head to look round. Look at a star for a moment to learn its name, and look down for the menu."))
      + section("With a headset", para("Open the site in the headset's own browser and choose \"Enter with the headset\". Point at a star for its name. You can also step into a room full of nearby stars and walk among them."))
      + section("Tours", para("Every guided tour can be taken in VR. At each stop the object rises out of the sky in front of you while the voice tells its story."))
      + section("Be comfortable", para("Sit on a chair that turns. If you feel queasy, stop for a while. Most makers of headsets advise against VR for young children, so check the advice for yours.")),
  });
  pages.push({
    path: "teachers", h1: "For teachers", title: "Free astronomy lessons for schools, with worksheets and a 3D sky", about: "Seven ready-made astronomy lessons for ages 8 to 16, with timings, printable worksheets, an answer key and a 3D star map to show on the projector. Free, no accounts.",
    lead: "Seven lesson plans for ages 8 to 16, with worksheets to print and a sky to put on the projector. No accounts, no adverts.", open: ["Open the lesson plans", "?play=teach#planetarium"], more: ["See the pupils' lessons", "#learn"], picture: `<img src="{guide}pictures/learn.webp" width="1280" height="720" alt="A guided lesson in Starloom">`, card: "teachers", cardAlt: "A guided lesson in Starloom",
    body: section("The lessons", table(["Lesson", "Ages", "Time"], [["How bright is a star?", "10 to 14", "40 min"], ["Why stars have colours", "11 to 15", "40 min"], ["How far is a light-year?", "11 to 16", "45 min"], ["Finding your way by the stars", "9 to 13", "35 min"], ["Pictures in the sky", "8 to 12", "40 min"], ["Our neighbours in space", "12 to 16", "45 min"], ["What's up this month", "Any", "30 min"]].map(([a, b, c]) => [a, b, n(c)]), "Lesson plans"))
      + section("In the classroom", para("Each plan has buttons that open the right activity at the right moment, and a mode with bigger text for the projector. Worksheets print with an answer key. The site works on phones, tablets and laptops, and in nine languages. The lesson texts themselves are in English."))
      + section("No good internet?", para("Download the site onto a laptop beforehand and run the lesson offline."))
      + section("Privacy", `<p>Pupils don't need accounts. There are no adverts and no analytics. <a href="{root}#privacy">How data is used</a></p>`)
      + section("Put it on your school's site", `<p>You can show the live sky on your own page. <a href="{guide}embed/">Copy the code</a></p>`),
  });
  const code = (hash: string, title: string) => `<pre>${esc(`<iframe src="https://savir18.github.io/STARMAP/${hash}" title="${title}" width="100%" height="560" style="border:0" allow="fullscreen; geolocation; gyroscope; accelerometer" loading="lazy"></iframe>`)}</pre>`;
  pages.push({
    path: "embed", h1: "Put the sky on your website", title: "Embed a live 3D star map or planetarium on your website", about: "Copy one line of code to show a live star map, tonight's sky, a turning nebula or a satellite map on your own website or blog. Free, with no account or key.",
    lead: "Copy one line of code to show a live star map on your own page. It is free, and you need no account and no key.", open: ["Open the star map", "#planetarium"], picture: `<img src="{guide}pictures/tonight.webp" width="1280" height="720" alt="Starloom's view of the night sky over a dark horizon">`, card: "embed", cardAlt: "The night sky in Starloom",
    body: section("The planetarium", code("#planetarium", "Starloom planetarium")) + section("Tonight's sky", code("#tonight", "Tonight's sky, by Starloom")) + section("One object in 3D", `${code("#objects/m31", "The Andromeda Galaxy in 3D, by Starloom")}<p class="note">For another object, open it on the site and copy the end of its address.</p>`) + section("Satellites", code("#satellites", "Satellites round the Earth, by Starloom"))
      + section("Good to know", para("Leave at least 500 pixels of height. A graphics card or a phone from the last few years will draw it smoothly. Films and pictures from the site can be shared too, with the credit \"Starloom, data ESA/Gaia/DPAC\".")),
  });
  const CHAPTERS: [string, string[]][] = [["This year in the sky", ["tonight", "meteor-showers", "eclipses", "moon-phases", "blaze-star"]], ["Stars and the map", ["constellations", "brightest-stars", "nearest-stars", "gaia-dr4"]], ["Further out", ["objects", "black-holes", "exoplanets", "satellites"]], ["Use it", ["vr", "teachers", "embed"]]];
  const BLURB: Record<string, string> = { tonight: "Planets, Moon and constellations to see now.", "meteor-showers": "When each one peaks, and whether the Moon will spoil it.", eclipses: "Dates, and where in the world to see them.", "moon-phases": "Every New Moon and Full Moon of the coming year." };
  const topic = (path: string) => { const p = pages.find((x) => x.path === path)!; return `<li><a href="{guide}${path}/">${p.picture.replace("<img ", '<img loading="lazy" ').replace(/id="c"/, 'id="c2"').replace("url(#c)", "url(#c2)").replace(/^<svg viewBox/, '<svg class="chart" viewBox')}<b>${esc(p.h1)}</b><span>${esc(BLURB[path] ?? p.lead.split(/(?<=\.) /)[0])}</span></a></li>`; };
  pages.push({
    path: "", h1: "A guide to the night sky", title: "A guide to the night sky: constellations, planets, eclipses and more", about: "Plain guides to the night sky with charts made from real star data: all 88 constellations, tonight's planets, eclipses, meteor showers, black holes and more.",
    lead: "Short, plain pages on what is up there and how to find it, each with a way into the live 3D map.", open: ["Open the star map", ""], more: ["Tonight's sky", "#tonight"], picture: chart(cons, stars, { w: 1000, h: 720, centre: [84, 10], span: 74, label: "Star chart of the sky round Orion" }), card: "guide", cardAlt: "Star chart of the sky round Orion",
    body: CHAPTERS.map(([name, paths]) => `<section class="wide"><h2>${name}</h2><ul class="cards">${paths.map(topic).join("")}</ul></section>`).join(""),
  });
  return { pages, stars, cons };
}

export function sitemap(pages: Page[], today: string, written: string): string {
  const row = (loc: string, mod: string, image?: string) => `  <url><loc>${loc}</loc><lastmod>${mod}</lastmod>${image ? `<image:image><image:loc>${image}</image:loc></image:image>` : ""}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[row("https://savir18.github.io/STARMAP/", today, "https://savir18.github.io/STARMAP/og.png"), ...pages.map((p) => row(urlOf(p), p.daily ? today : written, `https://savir18.github.io/STARMAP/guide/cards/${p.card}.jpg`))].join("\n")}\n</urlset>\n`;
}
