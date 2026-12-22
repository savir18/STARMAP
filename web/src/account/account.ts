// Google sign-in and progress sync, with Firebase. Only downloaded when sign-in is switched on (config.ts) and
// someone uses it, or has signed in on this browser before.
import { initializeApp } from "firebase/app";
import { deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut, type User } from "firebase/auth";
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from "firebase/firestore/lite";
import type { FirebaseSettings } from "./config";
import { cleanProgress, mergeProgress, readProgress, sameProgress, writeProgress, type Progress } from "./progress";

export interface Who { name: string; email: string }
export interface AccountHandle { signIn(): Promise<void>; signOut(): Promise<void>; sync(): Promise<void>; erase(): Promise<void> }

/** Error codes from Firebase, in plain words; null means the person simply closed the window. */
export function authMessage(code: string): string | null {
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return null;
  if (/popup-blocked/.test(code)) return "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.";
  if (/network/.test(code)) return "No connection. Your progress is still saved on this device.";
  if (/unauthorized-domain/.test(code)) return "Sign-in isn't set up for this web address yet.";
  return "Sign-in didn't work. Your progress is still saved on this device.";
}

export function connect(cfg: FirebaseSettings, changed: (w: Who | null) => void, merged: (p: Progress) => void): AccountHandle {
  const app = initializeApp(cfg), auth = getAuth(app), db = getFirestore(app);
  let user: User | null = null, last: Progress | null = null; // last: what this device and the account agreed on
  const SYNCED = "starmap.synced";
  const remember = (uid: string, p: Progress) => { last = p; try { localStorage.setItem(SYNCED, JSON.stringify({ uid, p })); } catch { /* private mode */ } };
  const recall = (uid: string): Progress | null => { try { const j = JSON.parse(localStorage.getItem(SYNCED) ?? "null"); return j?.uid === uid ? cleanProgress(j.p) : null; } catch { return null; } };
  const ref = (u: User) => doc(db, "progress", u.uid);
  const sync = async () => {
    const u = user;
    if (!u) return;
    const snap = await getDoc(ref(u)), cloud = snap.exists() ? cleanProgress(snap.data()) : null;
    const here = readProgress(localStorage), all = cloud ? mergeProgress(cloud, here, recall(u.uid)) : here;
    if (user !== u) return; // signed out meanwhile
    if (!sameProgress(all, here)) { writeProgress(localStorage, all); merged(all); }
    if (!cloud || !sameProgress(all, cloud)) await setDoc(ref(u), { ...all, updated: serverTimestamp() });
    remember(u.uid, all);
  };
  onAuthStateChanged(auth, (u) => {
    user = u; last = null;
    changed(u ? { name: u.displayName ?? "", email: u.email ?? "" } : null);
    if (u) sync().catch((e) => console.warn("sync", e));
  });
  return {
    signIn: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    signOut: () => signOut(auth),
    sync: async () => { if (user && !(last && sameProgress(last, readProgress(localStorage)))) await sync(); },
    // the saved copy goes first: once the account is gone, the rules would no longer let us delete it
    erase: async () => {
      if (!user) return;
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      await deleteDoc(ref(user));
      await deleteUser(user);
      localStorage.removeItem(SYNCED);
    },
  };
}
