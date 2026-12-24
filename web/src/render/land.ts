// The land around you in Tonight: three rows of hills. The same sums run in the shader (which paints them) and here
// (so constellation lines and labels stop at the hills), so keep the two in step: LAND_GLSL is made from the numbers below.
const TAU = Math.PI * 2;
/** [height in degrees, then waves: size, how many round the horizon, start] for the far, middle and near rows. */
export const ROWS: { base: number; waves: [number, number, number][] }[] = [
  { base: 2.3, waves: [[0.9, 3, 1.1], [0.65, 7, 2.3], [0.35, 13, 0.7], [0.16, 31, 4.0], [0.07, 67, 1.9]] },
  { base: 1.25, waves: [[0.6, 2, 4.2], [0.4, 9, 0.4], [0.2, 19, 2.9], [0.08, 47, 5.1]] },
  { base: 0.35, waves: [[0.3, 4, 3.0], [0.2, 11, 1.3], [0.06, 37, 0.2]] },
];
const row = (r: (typeof ROWS)[number], a: number): number => r.waves.reduce((s, [h, n, p]) => s + h * Math.sin(n * a + p), r.base);
/** How high the land reaches in a direction (azimuth in degrees), in degrees above the true horizon. */
export function landHeight(azDeg: number): number {
  const a = ((((azDeg % 360) + 360) % 360) / 360) * TAU;
  return Math.max(0, ...ROWS.map((r) => row(r, a)));
}
const f = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));
export const LAND_GLSL = ROWS.map((r, k) => `float row${k}(float a) { return ${f(r.base)}${r.waves.map(([h, n, p]) => ` + ${f(h)} * sin(${f(n)} * a + ${f(p)})`).join("")}; }`).join("\n");
