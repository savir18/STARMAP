// How sharp things are drawn. "Automatic" matches the screen and stays smooth on weaker devices; 4K draws at least
// 3840 pixels along the window's longer side whatever the screen, which also smooths edges on ordinary screens.
export const UHD = 3840;
let uhd = false;
export const setUhd = (on: boolean): void => { uhd = on; };
export const isUhd = (): boolean => uhd;

/** Canvas pixels for each CSS pixel. `cap` is the most the automatic setting goes to. */
export function pixelRatio(cap = 2, w = globalThis.innerWidth || 1, h = globalThis.innerHeight || 1): number {
  const screen = globalThis.devicePixelRatio || 1;
  return uhd ? Math.min(4, Math.max(screen, UHD / Math.max(w, h, 1))) : Math.min(cap, screen);
}

/** The width to ask Wikipedia for: it never sends more than the original has. */
export const photoWidth = (): number => (uhd ? UHD : 1280);
