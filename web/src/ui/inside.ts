// Shows pictures, videos and articles on top of the page, so that nothing sends the visitor to another site.
// One window at a time; the cross, Escape, a tap beside it and the phone's back button all close it.
import "./page.css";
import "./inside.css";
import { type Article, article, photoCredit } from "../data/wiki";

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
interface Sheet { el: HTMLDialogElement; body: HTMLElement; foot: HTMLElement; signal: AbortSignal; close: () => void }
let open: Sheet | null = null;
/** True while a window is open: the page behind it leaves the keys alone. */
export const insideOpen = (): boolean => !!open;
let leaving = 0;
/** Also true just after closing, until the browser has taken back the window's step in the history. */
export const insideBusy = (): boolean => !!open || Date.now() < leaving;

function sheet(title: string, kind: "media" | "text", onClose?: () => void): Sheet {
  open?.close();
  const el = make("dialog", `inside ${kind}`), head = make("header"), h = make("h2", "", title), x = make("button", "pg-close", "✕"), body = make("div", "in-body"), foot = make("footer"), stop = new AbortController();
  h.id = "in-title"; h.translate = false; el.setAttribute("aria-labelledby", h.id); x.setAttribute("aria-label", "Close");
  head.append(h, x); el.append(head, body, foot); document.body.append(el);
  for (const v of document.querySelectorAll("video")) v.pause();
  // the back button closes the window instead of leaving the site
  let mine = false; try { history.pushState({ inside: true }, ""); mine = true; } catch { /* some hosts do not allow it */ }
  const shut = (back: boolean) => {
    if (stop.signal.aborted) return;
    stop.abort(); open = null; removeEventListener("popstate", onBack);
    if (back && mine) { leaving = Date.now() + 1500; addEventListener("popstate", () => { leaving = 0; }, { once: true }); history.back(); }
    el.close(); el.remove(); onClose?.();
  };
  const onBack = () => shut(false), close = () => shut(true);
  addEventListener("popstate", onBack);
  x.addEventListener("click", close);
  el.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  el.addEventListener("keydown", (e) => e.stopPropagation()); // the map has shortcuts of its own
  el.showModal();
  return (open = { el, body, foot, signal: stop.signal, close });
}

/** Downloads a file into memory, saying how far it is (0 … 1). */
export async function getFile(url: string, type: string, progress: (done: number) => void, signal?: AbortSignal, guess = 0): Promise<Blob> {
  const r = await fetch(url, { signal });
  if (!r.ok || !r.body) throw new Error(`${r.status}`);
  const all = Number(r.headers.get("content-length")) || guess, parts: Uint8Array<ArrayBuffer>[] = [], from = r.body.getReader();
  for (let got = 0; ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); got += value.length; progress(all ? Math.min(0.99, got / all) : 0); }
  progress(1);
  return new Blob(parts, { type }); // the file's own server calls videos "octet-stream", which some browsers refuse to play
}
export function saveBlob(blob: Blob, name: string): void {
  const a = make("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const nameOf = (url: string) => { const n = url.split("/").pop()!; return n.startsWith("starloom-") ? n : `starloom-${n}`; };
const TYPE = { picture: "image/jpeg", video: "video/mp4" } as const;

/** Turns a button into "Downloading: 40%" and saves the file, all without leaving the page. */
export async function download(button: HTMLButtonElement, url: string, kind: "picture" | "video", mb = 0, ready?: Promise<Blob>): Promise<void> {
  if (button.disabled) return;
  const was = [...button.childNodes], say = make("span"); button.disabled = true; button.replaceChildren(say); say.textContent = "Downloading: 0%";
  try { saveBlob(await (ready ?? getFile(url, TYPE[kind], (d) => { say.textContent = `Downloading: ${Math.floor(d * 100)}%`; }, undefined, mb * 1e6)), nameOf(url)); button.replaceChildren(...was); }
  catch { say.textContent = "The download failed"; setTimeout(() => button.replaceChildren(...was), 4000); }
  button.disabled = false;
}

export interface Media { title: string; thumb: string; picture?: string; video?: { uhd: string; hd: string; mb: number; loop?: boolean } }
export function openMedia(m: Media, first: "picture" | "video", onClose?: () => void): void {
  const s = sheet(m.title, "media", onClose), urls: string[] = [];
  s.signal.addEventListener("abort", () => { for (const v of s.body.querySelectorAll("video")) { v.pause(); v.removeAttribute("src"); v.load(); } urls.forEach((u) => URL.revokeObjectURL(u)); });
  const say = make("p", "in-say"), save = make("button", "pg-btn", ""), saveText = make("span", "", "Download 4K"), zoom = make("button", "pg-btn", "Zoom in");
  say.setAttribute("role", "status"); save.append(saveText);
  let film: Promise<Blob> | null = null, shown = first;
  const tabs = m.picture && m.video ? (["picture", "video"] as const).map((k) => { const b = make("button", "pg-btn", k === "picture" ? "Picture" : "Video"); b.addEventListener("click", () => { if (shown !== k) show(k); }); return [k, b] as const; }) : [];
  s.foot.append(...tabs.map((t) => t[1]), zoom, save, say);

  function showPicture(): void {
    const box = make("div", "in-pic"), small = make("img", "small"), big = make("img", "big");
    small.src = m.thumb; small.alt = ""; big.alt = m.title; big.hidden = true; big.decoding = "async";
    big.onload = () => { big.hidden = false; small.remove(); zoom.hidden = false; say.textContent = "4K · 3840 × 2160"; };
    big.onerror = () => { say.textContent = "The picture could not be loaded. Check your connection and try again."; };
    say.textContent = "Loading…"; big.src = m.picture!;
    /** From the whole picture to its real pixels, around the point (x, y from 0 to 1), and back. */
    const turn = (x: number, y: number) => { const on = box.classList.toggle("full"); zoom.textContent = on ? "Zoom out" : "Zoom in"; big.style.width = on ? `${Math.max(big.naturalWidth / devicePixelRatio, box.clientWidth * 2)}px` : ""; if (on) box.scrollTo(x * big.offsetWidth - box.clientWidth / 2, y * big.offsetHeight - box.clientHeight / 2); };
    zoom.onclick = () => turn(0.5, 0.5);
    big.addEventListener("click", (e) => { const r = big.getBoundingClientRect(); turn((e.clientX - r.x) / r.width, (e.clientY - r.y) / r.height); });
    box.append(small, big); s.body.replaceChildren(box);
  }
  function showVideo(): void {
    const v = make("video"), film4k = m.video!;
    v.controls = true; v.playsInline = true; v.muted = true; v.loop = !!film4k.loop; v.poster = m.thumb; v.src = film4k.hd; v.setAttribute("aria-label", m.title);
    s.body.replaceChildren(v); void v.play().catch(() => { /* the visitor can press play */ });
    // the light copy plays at once; the 4K one takes its place when it has arrived
    let failed = false; v.onerror = () => { failed = true; };
    say.textContent = "Loading 4K: 0%";
    film ??= getFile(film4k.uhd, TYPE.video, (d) => { if (shown === "video") say.textContent = `Loading 4K: ${Math.floor(d * 100)}%`; }, s.signal, film4k.mb * 1e6);
    film.then((b) => {
      if (s.signal.aborted || !v.isConnected) return;
      const at = failed ? 0 : v.currentTime, going = failed || !v.paused, u = URL.createObjectURL(b); urls.push(u);
      v.onerror = () => { v.onerror = null; v.src = film4k.hd; void v.play().catch(() => {}); say.textContent = "This device can't play 4K, so this is 1080p."; };
      v.addEventListener("loadedmetadata", () => { v.currentTime = at; if (going) void v.play().catch(() => {}); say.textContent = `${v.videoWidth >= 3840 ? "4K · " : ""}${v.videoWidth} × ${v.videoHeight}`; }, { once: true });
      v.src = u;
    }, () => { film = null; if (!s.signal.aborted && v.isConnected) say.textContent = failed ? "The video could not be loaded. Check your connection and try again." : "Playing in 1080p. The 4K version could not be loaded."; });
  }
  function show(k: "picture" | "video"): void {
    for (const v of s.body.querySelectorAll("video")) { v.onerror = null; v.pause(); }
    shown = k; zoom.hidden = true; zoom.textContent = "Zoom in";
    for (const [n, b] of tabs) b.setAttribute("aria-pressed", String(n === k));
    if (k === "picture") showPicture(); else showVideo();
  }
  save.addEventListener("click", () => void download(save, shown === "picture" ? m.picture! : m.video!.uhd, shown, m.video?.mb, shown === "video" ? film ?? undefined : undefined));
  show(first);
}

/** A Wikipedia article, to read here. */
export function openArticle(title: string, find: string = title, onClose?: () => void): void {
  const s = sheet(title, "text", onClose), wait = make("p", "in-wait", "Loading the article…"); s.body.append(wait);
  void article(find).then((a: Article | null) => {
    if (s.signal.aborted) return;
    if (!a) { wait.textContent = "The article could not be loaded. Check your connection and try again."; return; }
    const text = make("div", "in-text"); text.lang = "en"; text.translate = false;
    if (a.image) {
      const f = make("figure"), i = make("img"), c = make("figcaption"); i.src = a.image; i.alt = a.title; f.append(i, c); text.append(f); i.onerror = () => f.remove();
      if (a.file) void photoCredit(a.file).then((t) => { c.textContent = t ?? "Photo: Wikimedia Commons"; });
    }
    for (const p of a.parts) text.append(make(p.level ? (p.level === 2 ? "h3" : "h4") : "p", "", p.text));
    s.body.replaceChildren(text); s.body.scrollTop = 0;
    const from = make("p", "in-from", `From the Wikipedia article “${a.title}”, by its contributors, CC BY-SA 4.0. en.wikipedia.org/wiki/${a.title.replace(/ /g, "_")}`); from.translate = false; from.lang = "en"; s.foot.append(from);
  });
}

/** A headline with its summary. The whole story belongs to the site that wrote it, so its address is given as text. */
export function openStory(n: { title: string; site: string; url: string; summary?: string }, when: string): void {
  const s = sheet(n.title, "text"), text = make("div", "in-text"), by = make("p", "in-by", `${n.site} · ${when}`), body = make("p", "", n.summary || "No summary came with this headline.");
  if (n.summary) { body.lang = "en"; body.translate = false; }
  text.append(by, body); s.body.append(text);
  const where = make("p", "in-from", ""), copy = make("button", "pg-btn", "Copy the address"), a = make("span", "in-url", n.url.replace(/^https:\/\//, "")); a.translate = false;
  where.append(make("span", "", `The full story is on ${n.site}:`), " ", a);
  copy.addEventListener("click", () => { void navigator.clipboard?.writeText(n.url).then(() => { copy.textContent = "Copied"; }, () => { /* it can still be selected by hand */ }); });
  s.foot.append(where, copy);
}

/** A page of the site's own words. */
export function openText(title: string, parts: [heading: string, lines: string[]][], note = ""): void {
  const s = sheet(title, "text"), text = make("div", "in-text"); text.lang = "en"; text.translate = false;
  for (const [heading, lines] of parts) text.append(make("h3", "", heading), ...lines.map((l) => make("p", "", l)));
  s.body.append(text);
  if (note) { const n = make("p", "in-from", note); n.lang = "en"; n.translate = false; s.foot.append(n); }
}
