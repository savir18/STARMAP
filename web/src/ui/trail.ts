// Where the visitor is, kept in step with the browser's history, so that Back (or a swipe on a phone) goes up one
// level: from a tool to the page it was opened on, to the tab, to the sky, to the title page. Places side by side,
// such as two views of the sky, share a level, so going between them does not pile up steps.
export interface Step {
  /** 0 title page, 1 a view of the sky, 2 a tab or an object, 3 a full-screen page, 5 a tool or panel on top. */
  d: number;
  hash: string;
  /** What is open on top, when that has no address of its own. */
  key: string;
}
export interface Host { state(): unknown; push(state: unknown, url: string): void; replace(state: unknown, url: string): void; go(n: number): void }
interface Saved { trail: Step[] }
const saved = (s: unknown): Step[] | null => { const t = (s as Saved | null)?.trail; return Array.isArray(t) && t.length ? t : null; };
const same = (a: Step, b: Step): boolean => a.d === b.d && a.hash === b.hash && a.key === b.key;

export class Trail {
  private steps: Step[] = [];
  private going = 0;   // which request to go back is waiting for its answer (0: none)
  private asked = 0;
  private late = 0;    // until when an answer that was given up on may still turn up
  private jumping = false;
  constructor(private host: Host, private where: () => Step, private restore: (s: Step) => void) { this.steps = saved(host.state()) ?? []; }
  get depth(): number { return this.steps.length; }
  /** The number of the request to go back that the browser has not answered yet, or 0. */
  get away(): number { return this.going; }

  /** The next move follows a link to somewhere else ("Show it in the sky"): Back should return to where the link was. */
  jump(): void { this.jumping = true; }

  /** Bring the history in line with where the visitor is now. Safe to call at any time, any number of times. */
  settle(): void {
    if (this.going) return; // done again as soon as the browser gets there
    const now = this.where(), top = this.steps.at(-1), jump = this.jumping;
    this.jumping = false;
    if (top && same(top, now)) return;
    if (!top) { this.steps = [now]; this.host.replace({ trail: this.steps }, now.hash); return; }
    if (now.d > top.d || jump) { this.steps = [...this.steps, now]; this.host.push({ trail: this.steps }, now.hash); return; }
    let keep = this.steps.length - 1;
    while (keep > 0 && this.steps[keep].d > now.d) keep--;
    if (keep < this.steps.length - 1) { this.going = ++this.asked; this.host.go(keep - this.steps.length + 1); return; }
    this.steps = [...this.steps.slice(0, -1), now];
    this.host.replace({ trail: this.steps }, now.hash);
  }

  /** The browser moved to another entry: by our own doing, or because someone pressed Back or Forward. */
  popped(state: unknown): boolean {
    const there = saved(state), ours = this.going > 0 || Date.now() < this.late;
    this.going = 0; this.late = 0;
    if (!there) return false; // someone typed a new address
    this.steps = there;
    if (!ours && !same(there.at(-1)!, this.where())) this.restore(there.at(-1)!);
    this.settle();
    return true;
  }
  /** A new address was typed or followed: start again from here. */
  restart(): void { this.steps = []; this.going = 0; this.late = 0; this.settle(); }
  /** That request was not answered in time: carry on from here. It is never sent twice, as both could be carried out, and two steps back may lead off the site. */
  unstick(request: number): void {
    if (!this.going || this.going !== request) return;
    this.going = 0; this.late = Date.now() + 10000;
    const now = this.where(), steps = saved(this.host.state()) ?? this.steps;
    let keep = steps.length - 1;
    while (keep > 0 && steps[keep].d > now.d) keep--;
    this.steps = [...steps.slice(0, now.d > steps[keep].d ? keep + 1 : keep), now];
    this.host.replace({ trail: this.steps }, now.hash);
  }
}

/** The browser's own history. Some hosts, such as a sandboxed preview, do not allow it: then nothing happens. */
export function browserHost(): Host {
  const url = (h: string) => h || location.pathname + location.search;
  return {
    state: () => { try { return history.state; } catch { return null; } },
    push: (s, h) => { try { history.pushState(s, "", url(h)); } catch { /* not allowed here */ } },
    replace: (s, h) => { try { history.replaceState(s, "", url(h)); } catch { /* not allowed here */ } },
    go: (n) => { try { history.go(n); } catch { /* not allowed here */ } },
  };
}
