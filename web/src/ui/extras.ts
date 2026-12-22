// The Moon tonight, and your age and weight on other worlds: the two small panels in Discover.
import { litPath, moonAge, moonAt, moonMonth, moonSvg, moonTimes, nextPhase } from "../astro/moon";
import { phaseName } from "../astro/tonight";
import { ageOn, jumpOn, weightOn, WORLDS } from "../astro/otherworlds";

export interface MoonView { year: number; month: number; day: number }
export function moonPanel(v: MoonView, lat: number, lon: number, locale: string | undefined): string {
  const south = lat < 0, now = new Date(), days = moonMonth(v.year, v.month);
  const isToday = v.year === now.getFullYear() && v.month === now.getMonth() && v.day === now.getDate();
  const d = isToday ? moonAt(now) : days[v.day - 1], start = new Date(v.year, v.month, v.day), t = moonTimes(start, lat, lon);
  const clock = (x: Date | null) => (x && x.getTime() - start.getTime() < 86400e3 ? x.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }) : "—");
  const date = (x: Date | null) => (x ? x.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }) : "—");
  const week = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "narrow" })); // 1 Jan 2024 was a Monday
  const pad = (new Date(v.year, v.month, 1).getDay() + 6) % 7;
  return `<div class="moon-hero">${moonSvg(d.phase, 132, south)}<div><b>${phaseName(d.phase)}</b><span>${start.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</span><span>${Math.round(d.lit * 100)}% lit</span><span>${moonAge(d.phase).toFixed(0)} days since new Moon</span></div></div>
<dl class="moon-facts"><div><dt>Moonrise</dt><dd>${clock(t.rise)}</dd></div><div><dt>Moonset</dt><dd>${clock(t.set)}</dd></div><div><dt>Next full Moon</dt><dd>${date(nextPhase(start, 180))}</dd></div><div><dt>Next new Moon</dt><dd>${date(nextPhase(start, 0))}</dd></div></dl>
<div class="moon-nav"><button data-moon-step="-1" aria-label="Previous month">‹</button><b>${start.toLocaleDateString(locale, { month: "long", year: "numeric" })}</b><button data-moon-step="1" aria-label="Next month">›</button></div>
<div class="moon-grid">${week.map((w) => `<i aria-hidden="true">${w}</i>`).join("")}${"<span></span>".repeat(pad)}${days.map((m, i) => `<button data-moon-day="${i + 1}" aria-pressed="${i + 1 === v.day}" aria-label="${i + 1}"><svg viewBox="-11 -11 22 22" aria-hidden="true"><circle r="10" fill="#1a222c"/><path d="${litPath(m.phase, 10, south)}" fill="#e4e4dd"/></svg>${i + 1}</button>`).join("")}</div>
<button class="intro-launch" data-moon-show>See it in the sky <span aria-hidden="true">→</span></button>`;
}

export function worldsPanel(born: Date | null, kg: number, locale: string | undefined): string {
  const now = new Date(), date = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  return `<ul class="worlds">${WORLDS.map((w) => {
    const a = born && w.name !== "Moon" ? ageOn(w, born, now) : null;
    return `<li><i style="--c:${w.colour}"></i><div><b>${w.name}</b>${a ? `<span>You are <strong>${a.years < 10 ? a.years.toFixed(2) : a.years.toFixed(1)}</strong> years old here</span><span>Next birthday: ${date(a.next)}</span>` : ""}<span>${weightOn(w, kg).toFixed(1)} kg on the scales · a 40 cm jump goes ${jumpOn(w) >= 100 ? `${(jumpOn(w) / 100).toFixed(1)} m` : `${jumpOn(w).toFixed(0)} cm`}</span><em>${w.note}</em></div></li>`;
  }).join("")}</ul>`;
}
