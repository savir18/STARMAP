// How old you would be, and how things would feel, on the other planets.
export interface World { name: string; colour: string; /** m/s² where you would stand (cloud tops on the giants) */ gravity: number; /** Earth days */ year: number; ground: boolean; note: string }
export const EARTH_GRAVITY = 9.81;
export const WORLDS: World[] = [
  { name: "Mercury", colour: "#a79b8e", gravity: 3.7, year: 87.969, ground: true, note: "The shortest year of all" },
  { name: "Venus", colour: "#e8c58a", gravity: 8.87, year: 224.701, ground: true, note: "Hot enough to melt lead" },
  { name: "Moon", colour: "#c9ccd0", gravity: 1.62, year: 365.256, ground: true, note: "It shares Earth's year" },
  { name: "Mars", colour: "#d1683f", gravity: 3.72, year: 686.98, ground: true, note: "A day here is 24 hours 37 minutes" },
  { name: "Jupiter", colour: "#d8b58e", gravity: 24.79, year: 4332.59, ground: false, note: "No ground: this is at the cloud tops" },
  { name: "Saturn", colour: "#e3cf9b", gravity: 10.44, year: 10759.2, ground: false, note: "No ground: this is at the cloud tops" },
  { name: "Uranus", colour: "#9fdbe0", gravity: 8.69, year: 30688.5, ground: false, note: "It rolls round the Sun on its side" },
  { name: "Neptune", colour: "#5b82e8", gravity: 11.15, year: 60182, ground: false, note: "The fastest winds in the Solar System" },
];
const DAY = 86400e3;
/** Your age in that world's years, and the date you turn the next whole number. */
export function ageOn(w: World, born: Date, now: Date): { years: number; next: Date; turning: number } {
  const years = Math.max(0, (now.getTime() - born.getTime()) / DAY / w.year), turning = Math.floor(years) + 1;
  return { years, turning, next: new Date(born.getTime() + turning * w.year * DAY) };
}
/** What something that weighs `kg` here would feel like there, and how high a 40 cm jump would carry you. */
export const weightOn = (w: World, kg: number): number => (kg * w.gravity) / EARTH_GRAVITY;
export const jumpOn = (w: World, cm = 40): number => (cm * EARTH_GRAVITY) / w.gravity;
