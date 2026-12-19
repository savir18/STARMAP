export interface DeepSky {
  id: string; name: string; ngc: string; kind: string; mag: number | null; size: string; sizeArcmin: number; ra: number; dec: number;
  aliases?: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseDso(json: any): DeepSky[] {
  const list = Array.isArray(json?.objects) ? json.objects : [];
  return list
    .filter((o: DeepSky) => Number.isFinite(o?.ra) && Number.isFinite(o?.dec))
    .map((o: DeepSky) => ({
      id: String(o.id), name: String(o.name ?? o.id), ngc: String(o.ngc ?? ""), kind: String(o.kind ?? "deep-sky object"),
      mag: Number.isFinite(o.mag) ? Number(o.mag) : null, size: String(o.size ?? ""),
      sizeArcmin: Number.parseFloat(String(o.size ?? "")) || 5, ra: o.ra, dec: o.dec,
    }));
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

export function searchDso(q: string, list: DeepSky[]): DeepSky[] {
  const t = norm(q);
  if (!t) return [];
  if (/^m\d+$/.test(t) || /^ngc\d+$/.test(t)) return list.filter((d) => norm(d.id) === t || norm(d.ngc) === t);
  if (t.length < 3) return [];
  return list.filter((d) => d.name !== d.id && norm(d.name).includes(t));
}
