// Guided tours: short narrated paths through the sky and through 3D space.
export type TourView = "map" | "planetarium" | "horizon" | "space";
export type TourTarget =
  | { star: number }            // Hipparcos number, in the sky views
  | { dso: string }             // Messier id
  | { fly: number | "sun" }     // 3D: fly to a Hipparcos star, or home
  | { look: [number, number] }; // RA, Dec in degrees

export interface TourStep { view: TourView; target?: TourTarget; fov?: number; title: string; text: string }
export interface Check { prompt: string; choices: string[]; answer: number; explain: string }
export interface Tour { id: string; title: string; blurb: string; steps: TourStep[]; check?: Check }

export const TOURS: Tour[] = [
  {
    id: "highlights", title: "Highlights of the sky", blurb: "Seven sights every stargazer should know",
    steps: [
      { view: "planetarium", target: { look: [83.8, 0] }, fov: 60, title: "Orion, the hunter",
        text: "The easiest constellation to spot: three stars in a row make his belt. Look for the red shoulder and the blue-white foot." },
      { view: "planetarium", target: { star: 27989 }, fov: 40, title: "Betelgeuse",
        text: "A red supergiant near the end of its life. If it sat where the Sun is, it would swallow the orbits of Mars and perhaps Jupiter. One day it will explode as a supernova." },
      { view: "planetarium", target: { star: 24436 }, fov: 40, title: "Rigel",
        text: "A hot blue supergiant about 860 light-years away, tens of thousands of times more luminous than the Sun." },
      { view: "planetarium", target: { star: 32349 }, fov: 40, title: "Sirius",
        text: "The brightest star in the night sky, just 8.6 light-years away. Follow Orion's belt down and to the left to find it." },
      { view: "planetarium", target: { dso: "M45" }, fov: 20, title: "The Pleiades",
        text: "A young cluster of hot blue stars about 440 light-years away, born around 100 million years ago. Most eyes see six or seven; there are hundreds." },
      { view: "planetarium", target: { star: 11767 }, fov: 50, title: "Polaris, the North Star",
        text: "It sits almost exactly above Earth's north pole, so it barely moves while the rest of the sky turns around it. Sailors used it to find north." },
      { view: "planetarium", target: { dso: "M31" }, fov: 25, title: "The Andromeda Galaxy",
        text: "The most distant thing you can see without a telescope: a whole galaxy of about a trillion stars, 2.5 million light-years away. Its light left before humans existed." },
    ],
  },
  {
    id: "neighbours", title: "Our stellar neighbourhood", blurb: "Fly through space to the nearest stars",
    steps: [
      { view: "space", target: { fly: "sun" }, title: "Home",
        text: "Every dot here is a real star within 160 light-years, placed in 3D from Gaia's distances. We start at the Sun." },
      { view: "space", target: { fly: 71683 }, title: "Alpha Centauri",
        text: "The nearest star system, 4.4 light-years away: two Sun-like stars and a tiny red dwarf, Proxima, which has at least one planet." },
      { view: "space", target: { fly: 87937 }, title: "Barnard's Star",
        text: "A dim red dwarf six light-years away. It moves across our sky faster than any other star, because it is close and fast." },
      { view: "space", target: { fly: 32349 }, title: "Sirius",
        text: "Twice the Sun's mass and 25 times as luminous. It has a companion, Sirius B: a white dwarf, the leftover core of a star." },
      { view: "space", target: { fly: 91262 }, title: "Vega",
        text: "25 light-years away and spinning so fast it bulges at the equator. In about 12,000 years it will be Earth's pole star." },
      { view: "space", target: { fly: 69673 }, title: "Arcturus",
        text: "An orange giant 37 light-years away. It is older than the Sun and has already used up the hydrogen in its core." },
      { view: "space", target: { fly: "sun" }, title: "Back to the Sun",
        text: "Seen from out here, our Sun is an ordinary star. Try double-clicking any star to fly there yourself." },
    ],
  },
  {
    id: "lifecycle", title: "The life of a star", blurb: "From cloud, to star, to giant, to remnant",
    steps: [
      { view: "planetarium", target: { dso: "M42" }, fov: 15, title: "1. Birth: the Orion Nebula",
        text: "A cloud of gas and dust where new stars are forming right now. Gravity pulls clumps together until they get hot enough to start fusing hydrogen." },
      { view: "planetarium", target: { dso: "M45" }, fov: 18, title: "2. Young stars: the Pleiades",
        text: "Stars are born in groups. These are still together, about 100 million years old: young for a star." },
      { view: "planetarium", target: { star: 71683 }, fov: 40, title: "3. Middle age: Alpha Centauri A",
        text: "A star much like the Sun, steadily burning hydrogen for billions of years. Stars spend most of their lives like this, on the main sequence." },
      { view: "planetarium", target: { star: 69673 }, fov: 40, title: "4. Giant: Arcturus",
        text: "When the core runs out of hydrogen, the star swells into a giant and cools to orange or red. The Sun will do this in about 5 billion years." },
      { view: "planetarium", target: { dso: "M57" }, fov: 10, title: "5. Gentle end: the Ring Nebula",
        text: "A Sun-like star at the end puffs off its outer layers into a glowing shell, leaving a white dwarf at the centre." },
      { view: "planetarium", target: { star: 27989 }, fov: 40, title: "6. Heavyweight: Betelgeuse",
        text: "Stars over about eight times the Sun's mass live fast. Betelgeuse is already a red supergiant and will end in a supernova." },
      { view: "planetarium", target: { dso: "M1" }, fov: 10, title: "7. Explosion: the Crab Nebula",
        text: "What's left of a supernova seen from Earth in 1054. At its heart spins a neutron star 30 times a second. The elements blown out make new stars, planets and people." },
    ],
  },
];

/** Sky school: short lessons played like tours, each ending with one question. */
export const LESSONS: Tour[] = [
  {
    id: "lesson-brightness", title: "How bright is a star?", blurb: "The magnitude scale, which runs backwards",
    steps: [
      { view: "planetarium", target: { star: 32349 }, fov: 50, title: "Sirius: magnitude −1.5",
        text: "Astronomers measure brightness in magnitudes, and the scale runs backwards: the smaller the number, the brighter the star. Sirius, the brightest star at night, is below zero." },
      { view: "planetarium", target: { star: 11767 }, fov: 50, title: "Polaris: magnitude 2",
        text: "The North Star is magnitude 2. Each step of one magnitude is about 2.5 times fainter, so Polaris is about 25 times fainter than Sirius." },
      { view: "planetarium", target: { dso: "M45" }, fov: 15, title: "The faintest you can see",
        text: "From a dark place your eyes reach about magnitude 6, the faint members of the Pleiades. The stars on this map go down to magnitude 13, about 600 times fainter than that." },
    ],
    check: { prompt: "Which looks brighter: a magnitude 1 star or a magnitude 4 star?", choices: ["Magnitude 1", "Magnitude 4", "They look the same"], answer: 0,
      explain: "Smaller numbers are brighter. Three magnitudes is about 16 times brighter." },
  },
  {
    id: "lesson-colour", title: "Why stars have colours", blurb: "Red, yellow, blue: a star's colour is its temperature",
    steps: [
      { view: "planetarium", target: { star: 27989 }, fov: 40, title: "Betelgeuse: red, about 3,300 °C",
        text: "Hot things glow, and the hotter they are, the bluer the glow. Betelgeuse is one of the coolest bright stars, so it looks orange-red." },
      { view: "planetarium", target: { star: 24608 }, fov: 40, title: "Capella: yellow, like the Sun",
        text: "Capella is a pair of yellow giant stars with surfaces of about 4,700 and 5,500 °C, much like the Sun's 5,500 °C." },
      { view: "planetarium", target: { star: 24436 }, fov: 40, title: "Rigel: blue-white, nearly 12,000 °C",
        text: "Rigel is twice as hot as the Sun and glows blue-white. Look at Orion on a clear night and you can see Betelgeuse and Rigel are different colours." },
    ],
    check: { prompt: "Which star is hottest?", choices: ["A red star", "A yellow star", "A blue star"], answer: 2,
      explain: "Blue stars are the hottest and red ones the coolest, the same way a flame or a stove ring glows." },
  },
  {
    id: "lesson-distance", title: "How far is a light-year?", blurb: "Distances so big that light takes years",
    steps: [
      { view: "space", target: { fly: 71683 }, title: "Alpha Centauri: 4.4 light-years",
        text: "A light-year is how far light travels in a year: about 9.5 trillion kilometres. The nearest stars beyond the Sun are 4.4 light-years away." },
      { view: "space", target: { fly: 91262 }, title: "Vega: 25 light-years",
        text: "So the light you see from Vega tonight left it 25 years ago. Every star you see is a message from the past." },
      { view: "space", target: { fly: "sun" }, title: "How Gaia measures it",
        text: "Gaia measured these distances by parallax: watching each star shift slightly as Earth goes round the Sun. The nearer the star, the bigger the shift." },
    ],
    check: { prompt: "A star is 100 light-years away. The light you see from it left…", choices: ["100 years ago", "100 days ago", "Just now"], answer: 0,
      explain: "Light takes a year to cross each light-year, so you are seeing the star as it was 100 years ago." },
  },
  {
    id: "lesson-north", title: "Finding north by the stars", blurb: "Use the Plough to find the Pole Star",
    steps: [
      { view: "planetarium", target: { look: [165, 56] }, fov: 60, title: "The Plough",
        text: "Seven bright stars in Ursa Major make the Plough, also called the Big Dipper. In India it is the Saptarishi, the seven sages." },
      { view: "planetarium", target: { star: 54061 }, fov: 50, title: "The pointer stars",
        text: "The two stars at the end of the Plough's bowl, Merak and Dubhe, point the way. Follow the line from Merak through Dubhe about five times their distance apart." },
      { view: "planetarium", target: { star: 11767 }, fov: 50, title: "Polaris, the North Star",
        text: "You land on Polaris. It sits almost above Earth's North Pole, so it stays still while the sky turns, and the ground below it is north." },
    ],
    check: { prompt: "Which star barely moves as the sky turns during the night?", choices: ["Sirius", "Polaris", "Betelgeuse"], answer: 1,
      explain: "Polaris lies almost on the line of Earth's axis, so the whole sky seems to turn around it." },
  },
];

/** Steps through a tour; the app does the camera work in `onStep`. */
export class TourPlayer {
  tour: Tour | null = null;
  step = 0;
  playing = false;
  /** When narration sets the pace, the app moves on when the voice finishes instead of on a timer. */
  manual = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private onStep: (s: TourStep, i: number, t: Tour) => void, private onEnd: (finished: boolean, t: Tour) => void,
              public secondsPerStep = 9) {}

  start(id: string): boolean {
    const t = TOURS.find((x) => x.id === id) ?? LESSONS.find((x) => x.id === id);
    if (!t) return false;
    this.tour = t; this.step = 0; this.playing = true;
    this.show();
    return true;
  }

  next(): void { if (!this.tour) return; if (this.step >= this.tour.steps.length - 1) { this.stop(true); return; } this.step++; this.show(); }
  back(): void { if (!this.tour || this.step === 0) return; this.step--; this.show(); }
  toggle(): void { this.playing = !this.playing; this.schedule(); }
  /** Re-arm (or drop) the timer, e.g. after narration is switched on or off. */
  reschedule(): void { this.schedule(); }

  /** End the tour; `finished` when it ran to the last stop rather than being left early. */
  stop(finished = false): void {
    this.clear();
    const was = this.tour;
    this.tour = null; this.playing = false; this.step = 0;
    if (was) this.onEnd(finished, was);
  }

  private show(): void {
    this.onStep(this.tour!.steps[this.step], this.step, this.tour!);
    this.schedule();
  }
  private schedule(): void {
    this.clear();
    if (this.playing && this.tour && !this.manual) this.timer = setTimeout(() => this.next(), this.secondsPerStep * 1000);
  }
  private clear(): void { if (this.timer) clearTimeout(this.timer); this.timer = null; }
}
