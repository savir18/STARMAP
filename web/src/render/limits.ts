/** Faintest magnitude drawn for a field of view (degrees), capped by the loaded band. */
export function limitingMag(fieldDeg: number, bandMax: number): number {
  const m = 6.5 + 2.2 * Math.log10(180 / Math.max(fieldDeg, 0.1));
  return Math.max(6, Math.min(bandMax, m));
}
