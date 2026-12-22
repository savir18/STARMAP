// Keeps this device and the account's saved copy the same. Knows nothing about Firebase, so it can be tested.
import { cleanProgress, mergeProgress, PROFILE_KEY, readProgress, sameProgress, writeProgress, type Progress } from "./progress";

export interface Cloud { get(uid: string): Promise<unknown>; put(uid: string, p: Progress): Promise<void> }
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const SYNCED = "starmap.synced";

export class Syncer {
  private uid: string | null = null;
  /** What this device and the account last agreed on. */
  private last: Progress | null = null;
  private busy: Promise<void> | null = null;
  constructor(private store: Store, private cloud: Cloud, private changed: (p: Progress) => void) {}

  /** Who is signed in now (null: nobody). */
  use(uid: string | null): void { if (uid !== this.uid) { this.uid = uid; this.last = null; } }

  /** Joins both copies, unless nothing changed here since the last time. One at a time. */
  async sync(force = false): Promise<void> {
    while (this.busy) await this.busy.catch(() => { /* the one that started it hears about it */ });
    if (!this.uid || (!force && this.last && sameProgress(this.last, readProgress(this.store, this.uid)))) return;
    this.busy = this.run(this.uid);
    try { await this.busy; } finally { this.busy = null; }
  }
  private async run(uid: string): Promise<void> {
    const saved = await this.cloud.get(uid), cloud = saved ? cleanProgress(saved) : null;
    if (this.uid !== uid) return; // signed out meanwhile
    const here = readProgress(this.store, uid), all = cloud ? mergeProgress(cloud, here, this.recall(uid)) : here;
    if (!sameProgress(all, here)) { writeProgress(this.store, all, uid); this.changed(all); }
    if (!cloud || !sameProgress(all, cloud)) await this.cloud.put(uid, all);
    if (this.uid !== uid) return;
    this.last = all;
    try { this.store.setItem(SYNCED, JSON.stringify({ uid, p: all })); } catch { /* private mode */ }
  }
  private recall(uid: string): Progress | null {
    try { const j = JSON.parse(this.store.getItem(SYNCED) ?? "null"); return j?.uid === uid ? cleanProgress(j.p) : null; } catch { return null; }
  }
  /** Before signing out: save, then take the profile off this device. It stays if it could not be saved. */
  async leave(): Promise<void> {
    try { await this.sync(); this.store.removeItem(PROFILE_KEY); } catch { /* offline: it is still tied to its account */ }
  }
  /** After deleting the account. */
  forget(): void { this.store.removeItem(PROFILE_KEY); this.store.removeItem(SYNCED); this.use(null); }
}
