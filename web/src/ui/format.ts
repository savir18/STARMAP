const pad = (n: number, w: number, d = 0) => n.toFixed(d).padStart(w + (d ? d + 1 : 0), "0");

export function formatRa(raDeg: number): string {
  let s = (((raDeg % 360) + 360) % 360) / 15 * 3600;
  s = Math.round(s * 10) / 10;
  if (s >= 86400) s -= 86400;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${pad(h, 2)}h ${pad(m, 2)}m ${pad(sec, 2, 1)}s`;
}

export function formatDec(decDeg: number): string {
  const sign = decDeg < 0 ? "−" : "+";
  let s = Math.round(Math.abs(decDeg) * 3600);
  const d = Math.floor(s / 3600); s -= d * 3600;
  const m = Math.floor(s / 60), sec = s % 60;
  return `${sign}${pad(d, 2)}° ${pad(m, 2)}′ ${pad(sec, 2)}″`;
}

/** Distance from parallax, only when the measurement supports it. */
export function formatDistance(plxMas: number, plxOverErr: number, fromHipparcos: boolean): string {
  if (!(plxMas > 0)) return "unknown";
  const trusted = fromHipparcos ? true : plxOverErr > 10;
  if (!trusted) return Number.isFinite(plxOverErr) ? "unknown (parallax too uncertain)" : "unknown";
  const pc = 1000 / plxMas, ly = pc * 3.26156;
  const lyText = ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString("en");
  const pcText = pc < 10 ? pc.toFixed(2) : pc < 100 ? pc.toFixed(1) : Math.round(pc).toLocaleString("en");
  return `${lyText} light-years (${pcText} pc)`;
}

/** Same dwarf relation as the pipeline (Mucciarelli & Bellazzini 2020). */
export function temperatureFromBpRp(bpRp: number): number | null {
  if (!Number.isFinite(bpRp)) return null;
  const c = Math.max(-0.5, Math.min(4, bpRp));
  const theta = 0.4929 + 0.5092 * c - 0.0353 * c * c;
  return Math.max(2500, Math.min(40000, 5040 / theta));
}
