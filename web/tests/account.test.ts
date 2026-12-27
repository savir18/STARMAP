import { beforeEach, describe, expect, it } from "vitest";
import { cleanProgress, mergeProgress, readProgress, sameProgress, writeProgress, type Progress } from "../src/account/progress";

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
let store: Mem;
beforeEach(() => { store = new Mem(); });
const P = (p: Partial<Progress>): Progress => ({ badges: [], tallies: {}, mine: [], huntBest: 0, profile: null, ...p });

describe("progress that follows an account", () => {
  it("is not upset by a count named like something every object has", () => {
    for (const k of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      const odd = cleanProgress(JSON.parse(`{"tallies":{"${k}":["a"],"days":["2"]}}`)), mine = P({ tallies: { days: ["1"] } });
      expect(mergeProgress(odd, mine).tallies).toEqual({ days: ["2", "1"] }); expect(mergeProgress(mine, odd).tallies).toEqual({ days: ["1", "2"] });
      expect(({} as Record<string, unknown>).a).toBeUndefined();
    }
  });
  it("joins two devices without losing anything", () => {
    const m = mergeProgress(P({ badges: ["a", "b"], tallies: { x: ["1"] }, mine: ["Kite~1"], huntBest: 40 }), P({ badges: ["b", "c"], tallies: { x: ["2"], y: ["3"] }, mine: ["Kite~1", "Boat~2"], huntBest: 90 }));
    expect(m.badges.sort()).toEqual(["a", "b", "c"]);
    expect(m.tallies.x.sort()).toEqual(["1", "2"]); expect(m.tallies.y).toEqual(["3"]);
    expect(m.mine).toEqual(["Kite~1", "Boat~2"]); expect(m.huntBest).toBe(90);
  });
  it("gives the same answer whichever way round, and twice over", () => {
    const a = P({ badges: ["a"], huntBest: 3 }), b = P({ badges: ["b"], mine: ["m"] });
    expect(sameProgress(mergeProgress(a, b), mergeProgress(b, a))).toBe(true);
    const m = mergeProgress(a, b); expect(sameProgress(mergeProgress(m, b), m)).toBe(true);
  });
  it("reads and writes the browser's own copy", () => {
    const p = P({ badges: ["a"], tallies: { t: ["1"] }, mine: ["m"], huntBest: 7 });
    writeProgress(store, p);
    expect(sameProgress(readProgress(store), p)).toBe(true);
  });
  it("survives damaged or hostile data", () => {
    store.setItem("starmap.badges", "{oops"); store.setItem("starmap.huntBest", "NaN");
    expect(readProgress(store)).toEqual(P({}));
    expect(cleanProgress({ badges: ["ok", 5, "x".repeat(500)], tallies: { a: "no", b: ["1", null] }, mine: "?", huntBest: -4 })).toEqual(P({ badges: ["ok"], tallies: { b: ["1"] } }));
    expect(cleanProgress(null)).toEqual(P({}));
    expect(cleanProgress({ mine: Array.from({ length: 80 }, (_, i) => `f${i}`) }).mine).toHaveLength(20);
  });
  it("never includes the birthday, the class name or the place", () => {
    store.setItem("starmap.birthday", "2005-01-01"); store.setItem("starmap.className", "7B"); store.setItem("starmap.settings", '{"city":"1,2"}');
    expect(JSON.stringify(readProgress(store))).not.toMatch(/2005|7B|1,2/);
  });
});

import { authMessage } from "../src/account/account";
describe("sign-in messages", () => {
  it("stays quiet when someone closes the window, and explains the rest", () => {
    expect(authMessage("auth/popup-closed-by-user")).toBeNull();
    expect(authMessage("auth/popup-blocked")).toMatch(/pop-ups/);
    expect(authMessage("auth/network-request-failed")).toMatch(/still saved/);
    expect(authMessage("auth/anything-else")).toMatch(/didn't work/);
  });
});
describe("deleting a constellation while signed in", () => {
  it("stays deleted, while one made elsewhere still arrives", () => {
    const base = P({ mine: ["A", "B"] }), here = P({ mine: ["A"] }), cloud = P({ mine: ["A", "B", "C"] });
    expect(mergeProgress(cloud, here, base).mine).toEqual(["A", "C"]);
  });
});

import { cleanName, cleanProfile, COLOURS, EMBLEMS, emblemSvg, rank, RANKS, type Profile } from "../src/account/profile";
import { Syncer } from "../src/account/sync";
const ME: Profile = { name: "Asha", emblem: "comet", colour: "gold", con: "Ori", since: "2026-12-22", at: 100 };
describe("a profile", () => {
  it("keeps only what belongs in it", () => {
    expect(cleanProfile({ ...ME, email: "a@b.c", at: "5" })).toEqual({ ...ME, at: 5 });
    expect(cleanProfile({ ...ME, emblem: "constructor", colour: "red;x", con: "<b>", since: "soon", at: -1 })).toMatchObject({ emblem: "star", colour: "teal", con: "", at: 0 });
    for (const bad of [null, 5, "x", {}, { ...ME, name: "  \u200b " }]) expect(cleanProfile(bad)).toBeNull();
  });
  it("has a tidy name of at most 24 characters, in any script", () => {
    expect(cleanName("  Star\n\u202eGazer  ")).toBe("Star Gazer");
    expect(cleanName("सावित्री")).toBe("सावित्री");
    expect([...cleanName("🚀".repeat(40))]).toHaveLength(24);
  });
  it("goes with the account: the latest change wins, and the first day is kept", () => {
    const old = P({ profile: ME }), now = P({ profile: { ...ME, name: "Asha R", since: "2027-01-05", at: 200 } });
    for (const m of [mergeProgress(old, now), mergeProgress(now, old)]) expect(m.profile).toEqual({ ...ME, name: "Asha R", at: 200 });
    expect(mergeProgress(P({}), old).profile).toEqual(ME);
    expect(sameProgress(old, now)).toBe(false);
  });
  it("is not handed to the next person who signs in on the same browser", () => {
    writeProgress(store, P({ profile: ME }), "u1");
    expect(readProgress(store, "u1").profile).toEqual(ME);
    expect(readProgress(store, "u2").profile).toBeNull(); expect(readProgress(store).profile).toBeNull();
  });
  it("ranks rise with badges", () => {
    expect(rank(0)).toEqual({ name: RANKS[0][1], next: { name: RANKS[1][1], need: 3 } });
    expect(rank(14).name).toBe("Star hopper"); expect(rank(15).name).toBe("Navigator"); expect(rank(99).next).toBeNull();
  });
  it("every emblem and colour draws", () => { for (const e in EMBLEMS) for (const c in COLOURS) expect(emblemSvg(e, c)).toContain(COLOURS[c].hex); });
});
describe("syncing with the account", () => {
  const cloudOf = (m: Map<string, Progress>) => ({ puts: 0, down: false, async get(u: string) { if (this.down) throw new Error("offline"); return m.get(u) ?? null; }, async put(u: string, p: Progress) { if (this.down) throw new Error("offline"); this.puts++; m.set(u, structuredClone(p)); } });
  it("carries badges and the profile from one device to another", async () => {
    const m = new Map<string, Progress>(), cloud = cloudOf(m), b = new Mem();
    writeProgress(store, P({ badges: ["daily"], profile: ME }), "u1"); b.setItem("starmap.badges", '["ride"]');
    const one = new Syncer(store, cloud, () => {}); one.use("u1"); await one.sync();
    let told = 0; const two = new Syncer(b, cloud, () => { told++; }); two.use("u1"); await two.sync();
    expect(told).toBe(1); expect(readProgress(b, "u1")).toMatchObject({ profile: ME }); expect(readProgress(b).badges.sort()).toEqual(["daily", "ride"]);
    const n = cloud.puts; await two.sync(); await two.sync(); expect(cloud.puts).toBe(n); // nothing new, nothing sent
    await one.sync(true); expect(readProgress(store).badges.sort()).toEqual(["daily", "ride"]);
  });
  it("takes the profile off a device on signing out, but not before it is saved", async () => {
    const cloud = cloudOf(new Map()), s = new Syncer(store, cloud, () => {}); s.use("u1");
    writeProgress(store, P({ profile: ME }), "u1");
    cloud.down = true; await s.leave(); expect(readProgress(store, "u1").profile).toEqual(ME);
    cloud.down = false; await s.leave(); expect(store.getItem("starmap.profile")).toBeNull();
  });
  it("saves nothing when someone signs out in the middle", async () => {
    const m = new Map<string, Progress>(), cloud = cloudOf(m), s = new Syncer(store, cloud, () => {}); s.use("u1");
    const going = s.sync(); s.use(null); await going; expect(m.size).toBe(0);
  });
  it("two syncs at once do the work once", async () => {
    const cloud = cloudOf(new Map()), s = new Syncer(store, cloud, () => {}); s.use("u1");
    await Promise.all([s.sync(), s.sync(), s.sync()]); expect(cloud.puts).toBe(1);
  });
});

import { FIREBASE } from "../src/account/config";
import { PRIVACY } from "../src/account/privacy";
import { policy } from "../scripts/security-policy";
describe("sign-in on the real site", () => {
  it("is on, with a whole set of settings that belong together", () => {
    expect(FIREBASE).not.toBeNull(); const f = FIREBASE!;
    expect(f.apiKey).toMatch(/^AIza[\w-]{35}$/); expect(f.authDomain).toBe(`${f.projectId}.firebaseapp.com`); expect(f.appId).toMatch(/^1:\d+:web:[0-9a-f]+$/);
    expect(policy(f)).toContain(`frame-src https://${f.authDomain};`);
  });
  it("comes with a privacy page that names everything saved", () => {
    const all = PRIVACY.flatMap(([, l]) => l).join(" ");
    for (const w of ["name", "email", "picture", "profile", "emblem", "colour", "constellation", "badges", "counts", "star-hunt score", "Delete my account", "Firebase"]) expect(all).toContain(w);
  });
});
