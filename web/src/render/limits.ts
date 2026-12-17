/** Faintest magnitude drawn for a field of view (degrees), capped by the loaded band. */
export function limitingMag(fieldDeg: number, bandMax: number): number {
  const m = 6.0 + 2.4 * Math.log10(180 / Math.max(fieldDeg, 0.1));
  return Math.max(5.5, Math.min(bandMax, m));
}
