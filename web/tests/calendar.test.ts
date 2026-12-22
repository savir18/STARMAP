import { describe, expect, it } from "vitest";
import { icsFor, skyEvents } from "../src/astro/calendar";

// Vellore, from the night of 22 December 2026, for a year
const from = new Date("2026-12-22T12:00:00Z");
const t0 = performance.now();
const year = skyEvents(from, 400, 12.92, 79.13);
const ms = performance.now() - t0;
const find = (re: RegExp) => year.filter((e) => re.test(e.title));
const day = (e: { date: Date }) => e.date.toISOString().slice(0, 10);

describe("space calendar", () => {
  it("is in date order and quick enough to build on page load", () => {
    for (let i = 1; i < year.length; i++) expect(year[i].date.getTime()).toBeGreaterThanOrEqual(year[i - 1].date.getTime());
    expect(ms).toBeLessThan(3000);
    expect(new Set(year.map((e) => e.id)).size).toBe(year.length);
  });

  it("has the 2 August 2027 total solar eclipse", () => {
    expect(find(/total solar eclipse/i).map(day)).toContain("2027-08-02");
  });

  it("has the annular solar eclipse of 6 February 2027", () => {
    expect(find(/annular solar eclipse/i).map(day)).toContain("2027-02-06");
  });

  it("has Mars at opposition in February 2027", () => {
    const mars = find(/^Mars at opposition/);
    expect(mars.length).toBe(1);
    expect(day(mars[0]).slice(0, 7)).toBe("2027-02");
  });

  it("has the seasons and about 13 full Moons", () => {
    expect(find(/solstice|equinox/).length).toBeGreaterThanOrEqual(4);
    expect(find(/^Full Moon$/).length).toBeGreaterThanOrEqual(12);
    expect(find(/^Full Moon$/).length).toBeLessThanOrEqual(15);
  });

  it("has Mercury and Venus at their best, and the meteor showers", () => {
    expect(find(/^Mercury at its best/).length).toBeGreaterThanOrEqual(5);
    expect(find(/meteor shower peaks/).length).toBeGreaterThanOrEqual(10);
    expect(find(/Geminids/).map(day)).toContain("2027-12-14");
  });

  it("finds the Moon passing bright planets each month", () => {
    expect(find(/^Moon and (Venus|Jupiter|Saturn|Mars) meet$/).length).toBeGreaterThanOrEqual(3);
    for (const e of find(/meet$/)) expect(e.detail).toMatch(/apart/);
  });

  it("makes an .ics file a calendar app can read", () => {
    const ics = icsFor(year[0]);
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
    expect(ics).toMatch(/END:VEVENT\r\nEND:VCALENDAR$/);
  });
});

import { lineUps } from "../src/astro/calendar";
describe("planet line-ups", () => {
  it("finds the evening parade of early 2025 (Venus, Saturn, Jupiter and Mars)", () => {
    const l = lineUps(new Date("2025-01-01T00:00:00Z"), 60, 28.6, 77.2);
    const eve = l.find((e) => /evening/.test(e.title));
    expect(eve).toBeTruthy();
    for (const p of ["Venus", "Saturn", "Jupiter", "Mars"]) expect(eve!.detail).toContain(p);
    expect(eve!.kind).toBe("meeting");
  });
  it("finds the morning line-up of August 2025 with Mercury", () => {
    const l = lineUps(new Date("2025-08-05T00:00:00Z"), 30, 28.6, 77.2);
    const m = l.find((e) => /morning/.test(e.title));
    expect(m).toBeTruthy();
    for (const p of ["Mercury", "Venus", "Jupiter", "Saturn"]) expect(m!.detail).toContain(p);
  });
  it("finds none when the planets are scattered, and copes near the poles", () => {
    expect(lineUps(new Date("2025-05-10T00:00:00Z"), 20, 28.6, 77.2)).toEqual([]);
    expect(() => lineUps(new Date("2025-06-10T00:00:00Z"), 30, 78, 15)).not.toThrow();
  });
});
