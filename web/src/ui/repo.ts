// How many people have starred the project on GitHub, shown on every "Star on GitHub" button.
const API = "https://api.github.com/repos/savir18/STARMAP", KEY = "starmap.stars", FRESH = 30 * 60e3; // GitHub answers 60 times an hour for each visitor
interface Kept { n: number; at: number }
const kept = (): Kept | null => { try { const j = JSON.parse(localStorage.getItem(KEY) ?? "null"); return j && Number.isFinite(j.n) && Number.isFinite(j.at) ? j : null; } catch { return null; } };
/** 1234 → "1.2k". */
export const shortCount = (n: number): string => (n < 1000 ? String(n) : n < 100_000 ? `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, "")}k` : `${Math.floor(n / 1000)}k`);
export async function repoStars(now = Date.now(), ask: typeof fetch = fetch): Promise<number | null> {
  const old = kept();
  if (old && now - old.at < FRESH && now >= old.at) return old.n;
  try {
    const r = await ask(API, { headers: { Accept: "application/vnd.github+json" } });
    const n = r.ok ? Number((await r.json()).stargazers_count) : NaN;
    if (!Number.isFinite(n) || n < 0) return old?.n ?? null;
    try { localStorage.setItem(KEY, JSON.stringify({ n, at: now })); } catch { /* private mode */ }
    return n;
  } catch { return old?.n ?? null; }
}
/** Fill every counter on the page. Without an answer they stay hidden, and the buttons still work. */
export async function showStars(root: ParentNode = document): Promise<void> {
  const n = await repoStars();
  if (n === null) return;
  root.querySelectorAll<HTMLElement>("[data-stars]").forEach((e) => { e.textContent = shortCount(n); e.hidden = false; e.title = n === 1 ? "1 star on GitHub" : `${n.toLocaleString("en-US")} stars on GitHub`; });
}
