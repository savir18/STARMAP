/** Faintest magnitude drawn for a field of view (degrees), capped by the loaded band. */
export function limitingMag(fieldDeg: number, bandMax: number): number {
  // reaches G 10 at about 8 degrees across, G 12 at 1.5 and G 13 at under a degree
  const m = 6.2 + 2.9 * Math.log10(180 / Math.max(fieldDeg, 0.1));
  return Math.max(5.5, Math.min(bandMax, m));
}
