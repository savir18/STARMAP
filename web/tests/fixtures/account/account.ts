// Stands in for src/account/account.ts in the test build (FAKE_ACCOUNT=1): Google and the saved copy are played by
// this browser's storage, and the syncing is the real thing.
import { Syncer } from "../../../src/account/sync";
import type { Progress } from "../../../src/account/progress";
import type { Who } from "../../../src/account/account";
export const authMessage = (code: string): string | null => (/closed/.test(code) ? null : `Sign-in didn't work (${code}).`);
const PEOPLE: Record<string, Who> = { asha: { uid: "asha", name: "Asha Rao", email: "asha@example.com" }, ben: { uid: "ben", name: "Ben <b>Bold</b>", email: "ben@example.com" } };
export function connect(_cfg: unknown, changed: (w: Who | null) => void, merged: (p: Progress) => void) {
  const key = (u: string) => `fake.cloud.${u}`, up = () => { if (localStorage.getItem("fake.offline")) throw new Error("offline"); };
  let who: Who | null = null;
  const syncer = new Syncer(localStorage, {
    get: async (u) => { up(); return JSON.parse(localStorage.getItem(key(u)) ?? "null"); },
    put: async (u, p) => { up(); localStorage.setItem(key(u), JSON.stringify(p)); },
  }, merged);
  const enter = (w: Who | null) => { who = w; syncer.use(w?.uid ?? null); changed(w); if (w) localStorage.setItem("fake.in", w.uid); else localStorage.removeItem("fake.in"); };
  const back = localStorage.getItem("fake.in");
  if (back) setTimeout(() => { enter(PEOPLE[back]); void syncer.sync(true).catch(() => {}); }, 30);
  return {
    signIn: async () => { const u = localStorage.getItem("fake.person") ?? "asha"; if (u === "closed") throw Object.assign(new Error(), { code: "auth/popup-closed-by-user" }); enter(PEOPLE[u]); await syncer.sync().catch(() => {}); },
    signOut: async () => { await syncer.leave(); enter(null); },
    sync: () => syncer.sync(),
    erase: async () => { const u = who!.uid; syncer.use(null); localStorage.removeItem(key(u)); syncer.forget(); enter(null); },
  };
}
