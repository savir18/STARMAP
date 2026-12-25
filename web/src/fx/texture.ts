/** Pictures painted once by the page itself and used as backgrounds: faint clouds behind the tabs, and grain that keeps dark fades from showing bands. */
import { warped } from "./noise";

const css = (c: HTMLCanvasElement, name: string) => c.toBlob((b) => { if (b) document.documentElement.style.setProperty(name, `url(${URL.createObjectURL(b)})`); });

export function paintTextures(): void {
  const W = 224, H = 140, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); if (!x) return;
  const d = x.createImageData(W, H);
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 4) {
    const { v, q } = warped(i / 62, j / 62), f = Math.max(0, Math.min(1, (v - 0.34) / 0.4)), g = f * f * (3 - 2 * f);
    const side = Math.min(1, i / W * 1.5) * (1 - 0.55 * j / H); // clear on the left, where the words start
    d.data[k] = 34 + 70 * q * g; d.data[k + 1] = 96 + 50 * g; d.data[k + 2] = 124 + 46 * g; d.data[k + 3] = 74 * g * side;
  }
  x.putImageData(d, 0, 0); css(c, "--cloud");
  const n = document.createElement("canvas"); n.width = n.height = 128; const y = n.getContext("2d")!, e = y.createImageData(128, 128);
  for (let k = 0; k < e.data.length; k += 4) { const s = Math.random(); e.data[k] = 190; e.data[k + 1] = 220; e.data[k + 2] = 235; e.data[k + 3] = s * s * 13; }
  y.putImageData(e, 0, 0); css(n, "--grain");
}
