import { Body, Equator, Horizon, Illumination, MoonPhase, Observer, SearchAltitude, SearchRiseSet } from "astronomy-engine";

export interface PlanetTonight { name: string; visible: boolean; bestAlt: number; bestTime: Date | null; mag: number; dir: string }
export interface Tonight {
  sunset: Date | null;
  sunrise: Date | null;
  darkStart: Date | null;  // astronomical twilight ends (Sun 18° below the horizon)
  darkEnd: Date | null;
  moon: { phaseName: string; illumination: number; rise: Date | null; set: Date | null };
  planets: PlanetTonight[];
  note: string;
}

const PLANETS: [string, Body][] = [["Mercury", Body.Mercury], ["Venus", Body.Venus], ["Mars", Body.Mars], ["Jupiter", Body.Jupiter], ["Saturn", Body.Saturn]];
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** The name of a phase angle (0 new, 180 full). The four main phases are moments, so each name covers about a day either side. */
export function phaseName(angle: number): string {
  const a = ((angle % 360) + 360) % 360, main = ["New Moon", "First Quarter", "Full Moon", "Last Quarter"], q = Math.round(a / 90);
  if (Math.abs(a - q * 90) <= 9) return main[q % 4];
  return ["Waxing Crescent", "Waxing Gibbous", "Waning Gibbous", "Waning Crescent"][Math.floor(a / 90)];
}

const t = (x: { date: Date } | null) => (x ? x.date : null);

function altAzOf(body: Body, date: Date, obs: Observer): { alt: number; az: number } {
  const eq = Equator(body, date, obs, true, true);
  const h = Horizon(date, obs, eq.ra, eq.dec, "normal");
  return { alt: h.altitude, az: h.azimuth };
}

/** The night after `from` (usually today's noon) for an observer. Times are absolute instants. */
export function tonight(latDeg: number, lonDeg: number, from: Date): Tonight {
  const obs = new Observer(latDeg, lonDeg, 0);
  const sunset = t(SearchRiseSet(Body.Sun, obs, -1, from, 1));
  const sunrise = sunset ? t(SearchRiseSet(Body.Sun, obs, +1, sunset, 1)) : null;
  const darkStart = sunset ? t(SearchAltitude(Body.Sun, obs, -1, sunset, 1, -18)) : null;
  const darkEnd = darkStart ? t(SearchAltitude(Body.Sun, obs, +1, darkStart, 1, -18)) : null;

  let note = "";
  if (!sunset) {
    note = altAzOf(Body.Sun, from, obs).alt > 0 ? "The Sun does not set here on this date." : "The Sun does not rise here on this date.";
  } else if (!darkStart) {
    note = "The sky never gets fully dark here tonight.";
  }

  const start = sunset ?? from;
  const end = sunrise ?? new Date(start.getTime() + 24 * 3600e3);
  const steps: Date[] = [];
  for (let ms = start.getTime(); ms <= end.getTime(); ms += 15 * 60e3) steps.push(new Date(ms));
  const darkish = steps.filter((d) => altAzOf(Body.Sun, d, obs).alt < -6);
  const sample = darkish.length ? darkish : steps;

  const planets = PLANETS.map(([name, body]) => {
    let bestAlt = -90, bestTime: Date | null = null, bestAz = 0;
    for (const d of sample) {
      const { alt, az } = altAzOf(body, d, obs);
      if (alt > bestAlt) { bestAlt = alt; bestTime = d; bestAz = az; }
    }
    return { name, visible: bestAlt > 10 && darkish.length > 0, bestAlt, bestTime, mag: Illumination(body, bestTime ?? start).mag,
      dir: COMPASS[Math.round(bestAz / 45) % 8] };
  });

  const ill = Illumination(Body.Moon, start);
  return {
    sunset, sunrise, darkStart, darkEnd, note, planets,
    moon: {
      phaseName: phaseName(MoonPhase(start)), illumination: ill.phase_fraction,
      rise: t(SearchRiseSet(Body.Moon, obs, +1, start, 1)), set: t(SearchRiseSet(Body.Moon, obs, -1, start, 1)),
    },
  };
}

/** With the Sun up (or barely down), the next moment it is properly dark, or as dark as it gets; null when it is dark already. */
export function firstDark(latDeg: number, lonDeg: number, from: Date): Date | null {
  const obs = new Observer(latDeg, lonDeg, 0);
  if (altAzOf(Body.Sun, from, obs).alt < -7) return null;
  for (const alt of [-14, -8]) { const d = t(SearchAltitude(Body.Sun, obs, -1, from, 1, alt)); if (d) return d; }
  return null;
}
