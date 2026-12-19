/**
 * Betelgeuse going supernova, as a timeline from today's red supergiant to the remnant a few thousand
 * years later. Brightness from Earth follows Goldberg & Bauer's models (UCSB, 2023): about as bright as
 * the half Moon for over three months, visible in daylight for about a year, by eye at night for years.
 */

export interface SupernovaState {
  time: string;          // "Today", "+2 days", "+3 months", "+1,000 years"…
  caption: string;
  starRadius: number;    // the supergiant (scene units); 0 once it is gone
  starTeff: number;
  flash: number;         // 0..1 glow of the explosion
  /** the glowing surface of the expanding debris in the first months (0 = none) and its temperature */
  photoRadius: number;
  photoTeff: number;
  shellRadius: number;   // the expanding debris (scene units)
  shellBrightness: number;
  neutronStar: boolean;
  camDist: number;       // a camera distance that keeps it all in view
}

const STAR_R = 4;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The state at fraction t (0..1) of the way through. */
export function supernovaAt(t: number): SupernovaState {
  t = Math.max(0, Math.min(1, t));
  // 0–0.22 today · 0.22–0.3 collapse and shock breakout · 0.3–0.55 the bright months · 0.55–1 the remnant over millennia
  const boom = smooth(0.24, 0.3, t);
  const flash = t < 0.3 ? boom : Math.exp(-(t - 0.3) / 0.12) * (t < 0.55 ? 1 : 0.6);
  const shell = t < 0.28 ? 0 : t < 0.55 ? STAR_R + (t - 0.28) / 0.27 * 18 : 22 + (t - 0.55) / 0.45 * 48;
  const time = t < 0.22 ? "Today"
    : t < 0.27 ? "+1 second"
    : t < 0.3 ? "+1 day"
    : t < 0.55 ? months(1 + Math.round(((t - 0.3) / 0.25) * 11))
    : years(Math.round(10 ** (1 + ((t - 0.55) / 0.45) * 2.7)));
  const caption = t < 0.22
    ? "Today Betelgeuse is a red supergiant near the end of its life. It will explode some time in the next 100,000 years."
    : t < 0.27
      ? "Its iron core collapses in under a second. A burst of neutrinos reaches Earth first, as much as a day before the light."
      : t < 0.3
        ? "About a day later the shock wave bursts through the surface and the star lights up."
        : t < 0.42
          ? "For over three months it shines about as bright as a half Moon, easy to see in daylight. At 550 light-years it is far too far away to harm us."
          : t < 0.55
            ? "It fades over the following year, but stays visible to the eye at night for several years."
            : t < 0.85
              ? "Its debris spreads at thousands of kilometres a second, a glowing shell like the Crab Nebula."
              : "At the centre spins a neutron star: the core of Betelgeuse crushed to the size of a city.";
  // in the first months the debris has a hot, glowing surface that grows with it, then cools and thins out
  const grown = STAR_R * 1.15 + (shell - STAR_R) * 0.22;
  const photoRadius = t < 0.28 ? 0 : t < 0.5 ? grown : t < 0.56 ? grown * (1 - smooth(0.5, 0.56, t)) : 0;
  const photoTeff = 20000 - 13500 * smooth(0.29, 0.48, t);
  return {
    time, caption, photoRadius, photoTeff,
    starRadius: t < 0.3 ? STAR_R * (1 + 0.15 * boom) : 0,
    starTeff: 3600 + boom * 16000,
    flash: Math.max(0, Math.min(1, flash)),
    shellRadius: shell,
    shellBrightness: t < 0.28 ? 0 : 1.4 - 0.8 * smooth(0.55, 1, t),
    neutronStar: t >= 0.6,
    camDist: Math.max(18, shell * 2.4),
  };
}

function months(n: number): string { return n === 1 ? "+1 month" : n >= 12 ? "+1 year" : `+${n} months`; }
function years(n: number): string {
  const r = n < 100 ? Math.round(n / 10) * 10 : n < 1000 ? Math.round(n / 100) * 100 : Math.round(n / 1000) * 1000;
  return `+${r.toLocaleString("en-US")} years`;
}
