// "Space news": the latest headlines and the next rocket launches. A headline opens its summary here.
import { dateLocale } from "../i18n/i18n";
import { insideOpen, openStory } from "./inside";
import "./page.css";
import "./news.css";

export interface NewsItem { title: string; site: string; url: string; at: string; summary?: string }
export interface Launch { name: string; at: string; status: string; who: string; where: string; precise: boolean }
export interface NewsOptions { data: string; onClose: () => void }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function since(then: Date, now: Date): string {
  const m = (now.getTime() - then.getTime()) / 60e3;
  if (m < 60) return `${Math.max(1, Math.round(m))} min ago`;
  if (m < 36 * 60) { const h = Math.round(m / 60); return `${h} ${h === 1 ? "hour" : "hours"} ago`; }
  const d = Math.round(m / 1440);
  return d < 14 ? `${d} days ago` : then.toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
}
/** "2 d 4 h", "3 h 12 min", "12 min 05 s", or "any moment". */
export function countdown(to: Date, now: Date): string {
  const s = Math.floor((to.getTime() - now.getTime()) / 1000);
  if (s <= 0) return "any moment";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min ${String(s % 60).padStart(2, "0")} s`;
}
const STATUS: Record<string, string> = { Go: "Ready to fly", TBC: "Date to be confirmed", TBD: "Date not set", Hold: "On hold", "In Flight": "Flying now" };

export function newsHtml(items: NewsItem[], now: Date): string {
  return items.map((n, i) => `<li><button data-story="${i}"><b>${esc(n.title)}</b><span>${esc(n.site)} · ${since(new Date(n.at), now)}</span></button></li>`).join("");
}
export function launchHtml(items: Launch[], now: Date): string {
  return items.map((l) => {
    const t = new Date(l.at), [rocket, ...rest] = l.name.split(" | "), when = l.precise
      ? t.toLocaleString(dateLocale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : `around ${t.toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" })}`;
    return `<li><div><b>${esc(rest.join(" | ") || rocket)}</b><span>${rest.length ? `${esc(rocket)} · ` : ""}${esc(l.who)}</span><span>${esc(l.where)}</span></div><div class="nw-when">${l.precise ? `<span>Time to launch</span><b data-to="${esc(l.at)}">${countdown(t, now)}</b>` : "<b>Soon</b>"}<span>${when}</span><span>${esc(STATUS[l.status] ?? l.status)}</span></div></li>`;
  }).join("");
}

export function openNews(host: HTMLElement, o: NewsOptions): { close: () => void; state: () => Record<string, unknown> } {
  host.innerHTML = `<div class="nw"><header class="pg-head nw-head"><div><h2>Space news</h2><p class="pg-sub" data-sub>Loading the latest…</p></div><button class="pg-close" data-close aria-label="Close space news">✕</button></header>
<div class="nw-cols"><section aria-labelledby="nw-h"><h3 id="nw-h">Headlines</h3><ol class="nw-list" data-news></ol></section><section aria-labelledby="nw-l"><h3 id="nw-l">Next launches</h3><ol class="nw-list nw-launch" data-launch></ol></section></div>
<p class="nw-foot">Headlines from the Spaceflight News API; tap one to read what it is about. Launch times from Launch Library 2 by The Space Devs, on your device's clock. Refreshed once a day, so late changes may be missing.</p></div>`;
  const q = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!;
  let stories: NewsItem[] = [], closed = false, news = 0, launches = 0;
  const get = async (f: string) => { const r = await fetch(`${o.data}/${f}.json`); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  void Promise.allSettled([get("news"), get("launches")]).then(([n, l]) => {
    if (closed) return;
    const now = new Date();
    if (n.status === "fulfilled" && n.value.items?.length) { stories = n.value.items; news = stories.length; q("[data-news]").innerHTML = newsHtml(n.value.items, now); }
    else q("[data-news]").innerHTML = `<li class="none">The headlines could not be loaded. Try again later.</li>`;
    const coming = l.status === "fulfilled" ? ((l.value.items ?? []) as Launch[]).filter((x) => Date.parse(x.at) > now.getTime() - 1800e3) : [];
    launches = coming.length;
    q("[data-launch]").innerHTML = coming.length ? launchHtml(coming, now) : `<li class="none">No launch times to show right now.</li>`;
    const up = n.status === "fulfilled" ? n.value.updated : l.status === "fulfilled" ? l.value.updated : null;
    q("[data-sub]").textContent = up ? `Updated ${since(new Date(up), now)}` : "Nothing could be loaded. Check your connection.";
    host.classList.add("ready");
  });
  const tick = setInterval(() => { const now = new Date(); for (const e of host.querySelectorAll<HTMLElement>("[data-to]")) e.textContent = countdown(new Date(e.dataset.to!), now); }, 1000);
  const onClick = (e: Event) => { const n = stories[Number((e.target as HTMLElement).closest<HTMLElement>("[data-story]")?.dataset.story ?? -1)]; if (n) openStory(n, since(new Date(n.at), new Date())); if ((e.target as HTMLElement).closest("[data-close]")) close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !insideOpen()) { e.stopPropagation(); close(); } };
  host.addEventListener("click", onClick); addEventListener("keydown", onKey, true);
  function close(): void {
    if (closed) return;
    closed = true; clearInterval(tick); host.removeEventListener("click", onClick); removeEventListener("keydown", onKey, true);
    host.innerHTML = ""; host.classList.remove("ready"); o.onClose();
  }
  return { close, state: () => ({ ready: host.classList.contains("ready"), news, launches }) };
}
