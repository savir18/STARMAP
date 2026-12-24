// The Moon's face as you see it from Earth, north up: the grey "seas" and the brightest craters, painted once.
// [x, y (up), half width, half height, turn in degrees, darkness], in Moon radii
const SEAS: [number, number, number, number, number, number][] = [
  [-0.27, 0.53, 0.31, 0.29, 0, 0.5], [0.27, 0.45, 0.18, 0.17, 0, 0.55], [0.47, 0.13, 0.22, 0.18, -20, 0.6], [0.8, 0.29, 0.085, 0.11, 0, 0.6],
  [0.74, -0.09, 0.12, 0.19, 12, 0.5], [0.53, -0.27, 0.1, 0.1, 0, 0.5], [-0.72, 0.18, 0.2, 0.46, 8, 0.45], [-0.36, 0.1, 0.26, 0.16, 20, 0.36],
  [-0.27, -0.34, 0.2, 0.17, 0, 0.42], [-0.58, -0.4, 0.12, 0.11, 0, 0.5], [0.02, 0.83, 0.42, 0.045, 0, 0.32], [0.05, 0.23, 0.09, 0.07, 0, 0.4], [-0.45, -0.17, 0.2, 0.13, 0, 0.32],
];
const CRATERS: [number, number, number][] = [[-0.14, -0.68, 0.055], [-0.33, 0.17, 0.05], [-0.6, 0.13, 0.035], [-0.67, 0.4, 0.035], [0.9, -0.15, 0.035]];
let face: HTMLCanvasElement | null = null;
export function moonFace(size = 256): HTMLCanvasElement {
  if (face) return face;
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d")!, R = size / 2;
  x.beginPath(); x.arc(R, R, R, 0, 7); x.clip();
  const g = x.createRadialGradient(R, R, R * 0.2, R, R, R);
  g.addColorStop(0, "#f3efe4"); g.addColorStop(0.75, "#e6e1d5"); g.addColorStop(1, "#b9b4aa");
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  x.filter = `blur(${size * 0.022}px)`;
  for (const [cx, cy, a, b, t, d] of SEAS) {
    x.fillStyle = `rgba(92,94,102,${d})`;
    x.beginPath(); x.ellipse(R + cx * R, R - cy * R, a * R, b * R, (-t * Math.PI) / 180, 0, 7); x.fill();
  }
  x.filter = "none";
  for (const [cx, cy, r] of CRATERS) {
    const px = R + cx * R, py = R - cy * R, rays = x.createRadialGradient(px, py, 0, px, py, r * R * 5);
    rays.addColorStop(0, "rgba(255,253,246,.85)"); rays.addColorStop(0.2, "rgba(255,253,246,.32)"); rays.addColorStop(1, "rgba(255,253,246,0)");
    x.fillStyle = rays; x.beginPath(); x.arc(px, py, r * R * 5, 0, 7); x.fill();
  }
  // a speckle of small craters, the same each time
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const px = rnd() * size, py = rnd() * size, r = (0.004 + 0.013 * rnd() ** 3) * size;
    x.fillStyle = `rgba(70,70,78,${0.1 + 0.12 * rnd()})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    x.fillStyle = "rgba(255,255,250,.16)"; x.beginPath(); x.arc(px - r * 0.35, py - r * 0.35, r * 0.7, 0, 7); x.fill();
  }
  return (face = c);
}
