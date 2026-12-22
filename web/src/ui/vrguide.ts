// Runs a guided tour for someone whose head is the camera: point the way to a stop, tell its story once they are
// looking at it, wait a moment, go on. Shared by phone VR and headset VR.
export interface GuideStop { title: string; text: string }
export type GuidePhase = "find" | "talk" | "after" | "done";
export class VrGuide<S extends GuideStop> {
  i = 0;
  phase: GuidePhase = "find";
  private since: number;
  constructor(readonly title: string, readonly stops: S[], private say: (text: string, onEnd?: () => void) => void, now: number) {
    this.since = now;
    say(`${title}. Turn your head to find each stop. The arrow shows the way.`);
  }
  get stop(): S | null { return this.phase === "done" ? null : this.stops[this.i] ?? null; }
  get telling(): boolean { return this.phase === "talk" || this.phase === "after"; }
  /** `off`: how many degrees the stop is from the middle of the view; `below`: it is under the horizon. */
  tick(now: number, off: number, below: boolean): void {
    const s = this.stop;
    if (!s) { this.finish(); return; }
    if (this.phase === "find") {
      if (off >= 12) { this.since = now; return; }
      if (now - this.since <= 500) return;
      this.phase = "talk"; this.since = now;
      const at = this.i;
      this.say(`${s.title}. ${s.text}${below ? " Right now it's below your horizon: you're looking through the Earth." : ""}`, () => { if (this.i === at && this.phase === "talk") { this.phase = "after"; this.since = -1; } });
    } else if (this.phase === "after") {
      if (this.since < 0) this.since = now;
      if (now - this.since > 2500) this.next(now);
    }
  }
  next(now: number): void {
    if (this.phase === "done") return;
    this.i++; this.phase = "find"; this.since = now;
    if (this.stops[this.i]) this.say(`Next: ${this.stops[this.i].title}.`); else this.finish();
  }
  private finish(): void { if (this.phase !== "done") { this.phase = "done"; this.say("That's the end of the tour. Keep looking around, or take off the headset."); } }
}
