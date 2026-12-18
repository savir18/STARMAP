// "Star hunt": find named stars on the sky. Pure game logic; the app draws it.
export interface QuizStar { hip: number; name: string; con: string }

const CON: Record<string, string> = {
  And: "Andromeda", Aql: "Aquila", Aqr: "Aquarius", Ari: "Aries", Aur: "Auriga", Boo: "Boötes", Car: "Carina",
  Cas: "Cassiopeia", Cen: "Centaurus", Cep: "Cepheus", Cet: "Cetus", CMa: "Canis Major", CMi: "Canis Minor",
  Cru: "the Southern Cross", Cyg: "Cygnus", Dra: "Draco", Eri: "Eridanus", Gem: "Gemini", Gru: "Grus", Leo: "Leo",
  Lyr: "Lyra", Oph: "Ophiuchus", Ori: "Orion", Peg: "Pegasus", Per: "Perseus", PsA: "Piscis Austrinus",
  Sco: "Scorpius", Sgr: "Sagittarius", Tau: "Taurus", TrA: "Triangulum Australe", UMa: "Ursa Major (the Plough)",
  UMi: "Ursa Minor", Vel: "Vela", Vir: "Virgo", Pav: "Pavo", Col: "Columba", Hya: "Hydra", Crv: "Corvus", Lep: "Lepus",
};

export const conName = (bayer: string): string => {
  const abbr = bayer.trim().split(/\s+/).pop() ?? "";
  return CON[abbr] ?? abbr;
};

export type Guess = { result: "right"; points: number } | { result: "wrong"; tries: number; reveal: boolean } | { result: "idle" };

export class StarHunt {
  readonly rounds: number;
  round = 0;
  score = 0;
  streak = 0;
  tries = 0;
  hints = 0;
  target: QuizStar | null = null;
  /** True once this round is answered or revealed; taps are ignored until nextRound(). */
  settled = false;
  private order: QuizStar[];

  constructor(pool: QuizStar[], rounds = 8, rand: () => number = Math.random) {
    const p = [...pool];
    for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    this.order = p;
    this.rounds = Math.min(rounds, p.length);
    this.nextRound();
  }

  get done(): boolean { return this.target === null; }

  nextRound(): void {
    if (this.round >= this.rounds) { this.target = null; return; }
    this.target = this.order[this.round++];
    this.tries = 0;
    this.hints = 0;
    this.settled = false;
  }

  /** Hint 1 names the constellation; hint 2 means the app should zoom close to it. */
  hint(): string {
    if (!this.target) return "";
    this.hints = Math.min(2, this.hints + 1);
    return this.hints === 1 ? `It's in ${this.target.con}.` : "Look near the middle of the screen.";
  }

  /** Give up on this round (Skip). False if it was already settled. */
  reveal(): boolean {
    if (!this.target || this.settled) return false;
    this.settled = true;
    this.streak = 0;
    return true;
  }

  guess(hip: number): Guess {
    if (!this.target || this.settled) return { result: "idle" };
    if (hip === this.target.hip) {
      this.settled = true;
      const points = Math.max(20, 100 - 25 * this.tries - 20 * this.hints) + 10 * this.streak;
      this.score += points;
      this.streak++;
      return { result: "right", points };
    }
    this.tries++;
    this.streak = 0;
    if (this.tries >= 3) this.settled = true;
    return { result: "wrong", tries: this.tries, reveal: this.tries >= 3 };
  }
}

/** Bright named stars that make fair targets. */
export function quizPool(names: { hip: number; name: string; bayer: string; index: number }[], mag: (i: number) => number,
                         maxMag = 2.6): QuizStar[] {
  const seen = new Set<number>();
  const out: QuizStar[] = [];
  for (const n of names) {
    if (!n.name || !n.bayer || seen.has(n.hip) || !(mag(n.index) <= maxMag)) continue;
    seen.add(n.hip);
    out.push({ hip: n.hip, name: n.name, con: conName(n.bayer) });
  }
  return out;
}
