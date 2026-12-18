export const MAX_YEARS = 100000;

const toYears = (p: number) => Math.sign(p) * Math.pow(Math.abs(p) / 100, 3) * MAX_YEARS;
const toPos = (y: number) => Math.sign(y) * Math.cbrt(Math.abs(y) / MAX_YEARS) * 100;

/**
 * Time-travel state. The slider runs from -100 to 100 on a cube-root scale, so the
 * middle gives fine control over centuries and the ends reach ±100,000 years.
 * Playback moves the slider position at a steady speed (per second, not per frame)
 * and stops at either end. The position is kept exactly; years are derived from it.
 */
export class TimeTravel {
  private pos = 0;
  playing = false;
  direction: 1 | -1 = 1;
  /** Slider units per second while playing (100 units = today to 100,000 years). */
  speed = 12;

  get years(): number { return toYears(this.pos); }
  sliderPosition(): number { return this.pos; }
  sliderValue(): number { return Math.round(this.pos); }

  setYears(y: number): void { this.pos = toPos(Math.max(-MAX_YEARS, Math.min(MAX_YEARS, y))); }

  setFromSlider(v: number): void {
    this.playing = false;
    this.pos = Math.max(-100, Math.min(100, v));
  }

  play(direction: 1 | -1 = this.direction): void {
    this.direction = direction;
    if (Math.abs(this.pos) >= 100 && Math.sign(this.pos) === direction) this.pos = 0;
    this.playing = true;
  }

  pause(): void { this.playing = false; }
  toggle(): void { if (this.playing) this.pause(); else this.play(); }
  reset(): void { this.pos = 0; this.playing = false; }

  /** Advance by dt seconds. Returns true if the time shown changed. */
  tick(dt: number): boolean {
    if (!this.playing || dt <= 0) return false;
    this.pos = Math.max(-100, Math.min(100, this.pos + this.direction * this.speed * Math.min(dt, 0.25)));
    if (Math.abs(this.pos) >= 100) this.playing = false;
    return true;
  }
}
