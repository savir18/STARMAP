// Google sign-in and progress sync, with Firebase. Only downloaded when sign-in is switched on (config.ts) and
// someone uses it, or has signed in on this browser before.
import { initializeApp } from "firebase/app";
import { deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut, type User } from "firebase/auth";
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from "firebase/firestore/lite";
import type { FirebaseSettings } from "./config";
import type { Progress } from "./progress";
import { Syncer } from "./sync";

export interface Who { uid: string; name: string; email: string }
export interface AccountHandle { signIn(): Promise<void>; signOut(): Promise<void>; sync(): Promise<void>; erase(): Promise<void> }

/** Error codes from Firebase, in plain words; null means the person simply closed the window. */
export function authMessage(code: string): string | null {
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return null;
  if (/popup-blocked/.test(code)) return "Your browser blocked the sign-in window. Tap the button once more. If that doesn't help, allow pop-ups for this site.";
  if (/network/.test(code)) return "No connection. Your progress is still saved on this device.";
  if (/unauthorized-domain/.test(code)) return "Sign-in isn't set up for this web address yet.";
  return "Sign-in didn't work. Your progress is still saved on this device.";
}

export function connect(cfg: FirebaseSettings, changed: (w: Who | null) => void, merged: (p: Progress) => void): AccountHandle {
  const app = initializeApp(cfg), auth = getAuth(app), db = getFirestore(app);
  let user: User | null = null;
  const ref = (uid: string) => doc(db, "progress", uid);
  const syncer = new Syncer(localStorage, {
    get: async (uid) => { const s = await getDoc(ref(uid)); return s.exists() ? s.data() : null; },
    put: (uid, p) => setDoc(ref(uid), { ...p, updated: serverTimestamp() }),
  }, merged);
  const enter = (u: User | null) => {
    if (u && u.uid === user?.uid) return;
    user = u; syncer.use(u?.uid ?? null);
    changed(u ? { uid: u.uid, name: u.displayName ?? "", email: u.email ?? "" } : null);
  };
  onAuthStateChanged(auth, (u) => { enter(u); if (u) syncer.sync(true).catch((e) => console.warn("sync", e)); });
  return {
    // waits for the first sync, so that a profile made on another device is here before we ask for a new one
    signIn: async () => { enter((await signInWithPopup(auth, new GoogleAuthProvider())).user); await syncer.sync().catch((e) => console.warn("sync", e)); },
    signOut: async () => { await syncer.leave(); await signOut(auth); },
    sync: () => syncer.sync(),
    // the saved copy goes first: once the account is gone, the rules would no longer let us delete it
    erase: async () => {
      if (!user) return;
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      const u = user;
      syncer.use(null); // nothing may write the copy back
      try { await deleteDoc(ref(u.uid)); await deleteUser(u); } catch (e) { syncer.use(u.uid); throw e; }
      syncer.forget();
    },
  };
}
