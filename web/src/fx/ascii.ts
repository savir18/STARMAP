/** The sky globe in letters, for the start-up screen: it fills in as the stars arrive. */
import { globeValue } from "../ui/globe";

const INK = " .:-=+*#%@";

/** `done` (0..1) is how much of it is filled in. A letter is about twice as tall as it is wide, so there are half as many rows. */
export function asciiGlobe(cols: number, spin: number, done: number): string {
  const rows = Math.round(cols / 2), out: string[] = [];
  for (let j = 0; j < rows; j++) {
    let line = "";
    for (let i = 0; i < cols; i++) {
      const x = (2 * (i + 0.5)) / cols - 1, y = (2 * (j + 0.5)) / rows - 1, v = globeValue(x, y, spin);
      const turn = ((Math.imul(i + 1, 73856093) ^ Math.imul(j + 1, 19349663)) >>> 0) % 997 / 997; // each letter has its own moment to appear
      line += v === null ? " " : turn > done ? (x * x + y * y > 0.93 ? "." : " ") : INK[Math.max(1, Math.min(INK.length - 1, Math.round(v * 1.15 * (INK.length - 1))))];
    }
    out.push(line.replace(/ +$/, ""));
  }
  return out.join("\n");
}
