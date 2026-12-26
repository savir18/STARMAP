// The profile panel: signing in, creating and editing a profile, and the profile itself. Only used when Google
// sign-in is switched on (config.ts); until then nothing of it shows.
import { medalSvg } from "../ui/badges";
import { BADGES, bestStreak, type Logbook } from "../ui/games";
import type { ShareCard } from "../ui/sharecard";
import type { AccountHandle, Who } from "./account";
import { FIREBASE } from "./config";
import { openPrivacy } from "./privacy";
import { cleanName, COLOURS, EMBLEMS, emblemSvg, NAME_MAX, rank, today, type Profile } from "./profile";
import { readProgress, writeProgress, type Progress } from "./progress";

export interface PanelDeps {
  logbook: Logbook;
  constellations: () => { id: string; name: string }[];
  /** Go to a constellation in the sky map. */
  show: (con: string) => void;
  share: (c: ShareCard, text: string) => void;
  /** Progress from another device has arrived. */
  merged: (p: Progress) => void;
  /** Open or close the panel. */
  open: (on: boolean) => void;
  locale: () => string;
}
const esc = (t: string) => t.replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]!);
const SIGNED = "starmap.signedIn";

export interface Account { refresh: () => void }
export function setupAccount(d: PanelDeps): Account | null {
  if (!FIREBASE || window.top !== window.self) return null; // and none inside another site's frame, where it could be laid under a decoy
  const cfg = FIREBASE, $ = (s: string) => document.querySelector<HTMLElement>(s)!;
  const row = $("#account"), lp = $("#lp-account"), body = $("#profile-body");
  let acc: AccountHandle | null = null, who: Who | null = null, busy = false, asking = false, msg = "";
  let draft: { emblem: string; colour: string; con: string; name: string } | null = null; // being created or edited

  const mine = (): Profile | null => (who ? readProgress(localStorage, who.uid).profile : null);
  const PRIVATE = `<button type="button" class="acc-privacy" data-acc="privacy">How your data is used</button>`;
  const GOOGLE = () => `<button class="pg-google" data-acc="in"${busy ? " disabled" : ""}>${busy ? "Opening Google…" : "Sign in with Google"}</button>${PRIVATE}`;

  /** The short line in the Play menu and on the title page. */
  const chip = (): string => {
    const p = mine(), got = BADGES.filter((b) => d.logbook.has(b.id)).length;
    if (!who) return `<p>Sign in to create a profile and keep your badges on all your devices. You don't need an account to use Starloom.</p>${GOOGLE()}`;
    return `<button class="pf-chip" data-acc="open">${p ? emblemSvg(p.emblem, p.colour) : emblemSvg("star", "teal")}<span>${p ? `<b translate="no">${esc(p.name)}</b><span>${rank(got).name}</span>` : "<b>Create your profile</b><span>Pick a name and an emblem</span>"}</span><i aria-hidden="true">→</i></button>`;
  };

  const form = (): string => {
    const f = draft!, editing = !!mine();
    const pick = (kind: "emblem" | "colour", id: string, name: string, inner: string) => `<label title="${name}"><input type="radio" name="pf-${kind}" value="${id}"${f[kind] === id ? " checked" : ""} aria-label="${name}"><span>${inner}</span></label>`;
    return `<h3 id="profile-title">${editing ? "Edit your profile" : "Create your profile"}</h3>
<form data-form>
  <div class="pf-preview"><span data-emblem>${emblemSvg(f.emblem, f.colour)}</span><label>Name<input name="pf-name" type="text" maxlength="${NAME_MAX * 2}" autocomplete="nickname" value="${esc(f.name)}" placeholder="A nickname is fine"></label></div><p class="account-msg" data-need role="status"></p>
  <fieldset class="pf-emblems"><legend>Emblem</legend>${Object.entries(EMBLEMS).map(([id, e]) => pick("emblem", id, e.name, emblemSvg(id, f.colour))).join("")}</fieldset>
  <fieldset class="pf-colours"><legend>Colour</legend>${Object.entries(COLOURS).map(([id, c]) => pick("colour", id, c.name, `<i style="background:${c.hex}"></i>`)).join("")}</fieldset>
  <label class="pf-con">Favourite constellation<select name="pf-con"><option value="">None yet</option>${d.constellations().map((c) => `<option value="${c.id}"${c.id === f.con ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
  <p class="pf-note">Other visitors can't see your profile. It is saved to your account.</p>
  <div class="card-actions"><button type="submit" class="primary">${editing ? "Save" : "Create profile"}</button>${editing ? `<button type="button" data-acc="cancel">Cancel</button>` : `<button type="button" data-acc="close">Not now</button>`}</div>
</form>`;
  };

  const profile = (p: Profile): string => {
    const l = d.logbook, got = BADGES.filter((b) => l.has(b.id)), r = rank(got.length);
    const since = new Date(`${p.since}T12:00:00`).toLocaleDateString(d.locale(), { month: "long", year: "numeric" });
    const con = d.constellations().find((c) => c.id === p.con);
    const nums: [number | string, string][] = [[`${got.length}/${BADGES.length}`, "badges"], [l.counted("days"), "daily challenges"], [bestStreak(l.items("days")), "days in a row"], [readProgress(localStorage).huntBest, "best star hunt"]];
    const best = [...got].sort((a, b) => Number(!!b.rare) - Number(!!a.rare)).slice(0, 8);
    return `<header class="pf-head">${emblemSvg(p.emblem, p.colour)}<div><h3 id="profile-title" translate="no">${esc(p.name)}</h3><p class="pf-rank">${r.name}</p><p>Stargazing since ${since}</p></div></header>
${r.next ? `<div class="pp-bar"><i style="width:${(100 * got.length) / (got.length + r.next.need)}%"></i></div><p class="pf-next">${r.next.need} more ${r.next.need === 1 ? "badge" : "badges"} to ${r.next.name}</p>` : ""}
<dl class="pf-stats">${nums.map(([n, t]) => `<div><dd>${n}</dd><dt>${t}</dt></div>`).join("")}</dl>
${best.length ? `<div class="pf-medals">${best.map((b) => `<span title="${b.name}">${medalSvg(b.id, true)}</span>`).join("")}</div>` : `<p class="pf-note">Your badges will show up here. Try a guided tour to earn the first one.</p>`}
${con ? `<button class="tour-item" data-acc="con"><b>Favourite: <span>${esc(con.name)}</span></b><span>See it in the sky</span></button>` : ""}
<div class="card-actions"><button data-acc="edit">Edit</button><button data-acc="share">Share a picture</button></div>`;
  };

  const account = (): string => `<div class="pf-account"><p>Signed in as <b translate="no">${esc(who!.email || who!.name)}</b></p>${asking
    ? `<p>Delete your account, your profile and the saved copy? Badges on this device stay.</p><div class="card-actions"><button data-acc="erase">Yes, delete it</button><button data-acc="keep" class="primary">Keep it</button></div>`
    : `<div class="card-actions"><button data-acc="out"${busy ? " disabled" : ""}>Sign out</button><button data-acc="ask" class="ghost">Delete my account</button></div>`}${PRIVATE}</div>`;

  const render = () => {
    const p = mine(), note = msg ? `<p class="account-msg" role="status">${esc(msg)}</p>` : "";
    row.innerHTML = chip() + note; lp.innerHTML = chip() + note;
    if (!who) body.innerHTML = `<h3 id="profile-title">Your profile</h3>${chip()}${note}`;
    else { if (!p && !draft) draft = start(); body.innerHTML = (draft ? form() : profile(p!)) + note + (draft && p ? "" : account()); }
  };
  const start = () => { const p = mine(); return p ? { name: p.name, emblem: p.emblem, colour: p.colour, con: p.con } : { name: cleanName((who?.name ?? "").split(" ")[0]), emblem: "star", colour: "teal", con: "" }; };

  const load = async (): Promise<AccountHandle> => (acc ??= (await import("./account")).connect(cfg, (w) => {
    who = w; asking = false; draft = null; msg = "";
    try { if (w) localStorage.setItem(SIGNED, "1"); else localStorage.removeItem(SIGNED); } catch { /* private mode */ }
    render();
  }, (p) => {
    d.merged(p);
    if (!draft || p.profile) { draft = null; render(); } // don't disturb a form someone is filling in, unless their profile just arrived
  }));

  // Phones only let a page open Google's window right after a tap, so the sign-in code is fetched (from this site) as soon as the
  // button is in view. Nothing is asked of Google until someone taps it, or is signed in already.
  const near = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { near.disconnect(); void import("./account").catch(() => { /* offline: tried again on the tap */ }); } });
  for (const el of [row, lp, body]) near.observe(el);

  const act = async (a: string) => {
    if (a === "privacy") { openPrivacy(); return; }
    if (busy) return;
    msg = "";
    if (a === "open") { render(); d.open(true); return; }
    if (a === "close") { d.open(false); return; }
    if (a === "ask" || a === "keep") { asking = a === "ask"; render(); return; }
    if (a === "edit" || a === "cancel") { draft = a === "edit" ? start() : null; render(); return; }
    const p = mine();
    if (a === "con") { if (p?.con) { d.open(false); d.show(p.con); } return; }
    if (a === "share") {
      if (!p) return;
      const got = BADGES.filter((b) => d.logbook.has(b.id)).sort((x, y) => Number(!!y.rare) - Number(!!x.rare));
      d.share({ kind: "profile", kicker: "My Starloom profile", title: p.name, medals: [emblemSvg(p.emblem, p.colour), ...got.slice(0, 9).map((b) => medalSvg(b.id, true))], lines: [`${rank(got.length).name} · ${got.length} of ${BADGES.length} badges`] }, `I'm a ${rank(got.length).name.toLowerCase()} on Starloom, with ${got.length} badges.`);
      return;
    }
    busy = true; render();
    try {
      const h = await load();
      if (a === "in") await h.signIn(); else if (a === "out") await h.signOut(); else if (a === "erase") await h.erase();
    } catch (err) {
      const { authMessage } = await import("./account");
      msg = authMessage(String((err as { code?: string }).code ?? err)) ?? "";
    }
    busy = false; render();
    if (a === "in" && who && !mine()) d.open(true); // the first time: straight to "Create your profile"
  };
  for (const el of [row, lp, body]) el.addEventListener("click", (e) => { const a = (e.target as HTMLElement).closest<HTMLElement>("[data-acc]")?.dataset.acc; if (a) { e.stopPropagation(); void act(a); } });
  body.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (!draft) return;
    if (t.name === "pf-name") { draft.name = t.value; body.querySelector("[data-need]")!.textContent = ""; }
    else if (t.name === "pf-con") draft.con = t.value;
    else if (t.name === "pf-emblem") draft.emblem = t.value;
    else if (t.name === "pf-colour") {
      draft.colour = t.value;
      body.querySelectorAll<HTMLInputElement>('[name="pf-emblem"]').forEach((i) => { i.nextElementSibling!.innerHTML = emblemSvg(i.value, t.value); });
    }
    body.querySelector("[data-emblem]")!.innerHTML = emblemSvg(draft.emblem, draft.colour);
  });
  body.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!draft || !who) return;
    const name = cleanName(draft.name), input = body.querySelector<HTMLInputElement>('[name="pf-name"]')!;
    if (!name) { input.value = ""; input.focus(); body.querySelector("[data-need]")!.textContent = "Type a name first."; return; }
    const old = mine();
    writeProgress(localStorage, { ...readProgress(localStorage, who.uid), profile: { ...draft, name, since: old?.since ?? today(), at: Date.now() } }, who.uid);
    draft = null; msg = ""; render();
    acc?.sync().catch(() => { msg = "Saved on this device. It will reach your account when you're back online."; render(); });
  });

  $("#lp-privacy").textContent = "No analytics and no ads. Signing in is optional; it saves your Google name, email and picture link, your profile, your badges and your constellations.";
  row.hidden = lp.hidden = false; render();
  try { if (localStorage.getItem(SIGNED)) void load().catch(() => { /* offline: progress stays here */ }); } catch { /* private mode */ }
  // save when the page is put away, and now and then while it is open
  const save = () => { void acc?.sync().catch(() => { /* tried again later */ }); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });
  setInterval(save, 60e3);
  return { refresh: () => { if (!draft) render(); } };
}
