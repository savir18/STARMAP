// When to ask a visitor for a star on GitHub: once ever, after they have enjoyed something, and never in a classroom or on somebody else's page.
export interface Visit { asked: boolean; tours: number; badges: number; classroom: boolean; embedded: boolean }
export const timeToAsk = (v: Visit): boolean => !v.asked && !v.classroom && !v.embedded && (v.tours > 0 || v.badges >= 3);
const KEY = "starmap.asked";
let now = false; // in private mode nothing is kept, so at least never twice in one visit
export function wasAsked(): boolean { if (now) return true; try { return localStorage.getItem(KEY) === "1"; } catch { return true; } }
export function noteAsked(): void { now = true; try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } }
