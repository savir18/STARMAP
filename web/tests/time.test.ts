import { describe, expect, it } from "vitest";
import { altAz, eqToHorizonMatrix, gmstDeg, julianDate, lstDeg } from "../src/astro/time";
import { sunRaDec } from "../src/astro/sun";
import { radecToVec } from "../src/astro/vec";

describe("time", () => {
  it("J2000.0 has JD 2451545 and GMST 280.46061837", () => {
    const d = new Date(Date.UTC(2000, 0, 1, 12));
    expect(julianDate(d)).toBeCloseTo(2451545, 9);
    expect(gmstDeg(d)).toBeCloseTo(280.46061837, 6);
  });
  it("matches Meeus example 13.b (Venus from Washington)", () => {
    const d = new Date(Date.UTC(1987, 3, 10, 19, 21, 0));
    const lat = 38 + 55 / 60 + 17 / 3600, lon = -(77 + 3 / 60 + 56 / 3600);
    const ra = (23 + 9 / 60 + 16.641 / 3600) * 15, dec = -(6 + 43 / 60 + 11.61 / 3600);
    const { alt, az } = altAz(radecToVec(ra, dec), lat, lon, d);
    expect(Math.abs(alt - 15.1249)).toBeLessThan(0.01);
    expect(Math.abs(az - (68.0337 + 180))).toBeLessThan(0.01);
  });
  it("puts a star at RA=LST, Dec=latitude at the zenith", () => {
    const d = new Date(Date.UTC(2026, 11, 16, 15, 0));
    const lat = 12.97, lon = 79.16;
    const v = radecToVec(lstDeg(d, lon), lat);
    expect(altAz(v, lat, lon, d).alt).toBeCloseTo(90, 6);
  });
  it("puts the celestial pole at altitude = latitude, due north", () => {
    const d = new Date(Date.UTC(2026, 11, 16));
    const { alt, az } = altAz([0, 0, 1], 28.61, 77.21, d);
    expect(alt).toBeCloseTo(28.61, 6);
    expect(Math.min(az, 360 - az)).toBeLessThan(1e-6);
  });
  it("has east on the eastern side: a star rising has azimuth near 90", () => {
    const d = new Date(Date.UTC(2026, 2, 20, 0));
    const lat = 0, lon = 0;
    const v = radecToVec(lstDeg(d, lon) + 90, 0); // hour angle -6h => rising in the east
    expect(altAz(v, lat, lon, d).az).toBeCloseTo(90, 4);
  });
  it("stays finite near a pole and the date line", () => {
    for (const [lat, lon] of [[78.2, -179.9], [78.2, 179.9], [-89.9, 0], [89.9, 180]]) {
      const r = altAz(radecToVec(10, 20), lat, lon, new Date());
      expect(Number.isFinite(r.alt) && Number.isFinite(r.az)).toBe(true);
    }
  });
  it("treats an IST evening as the same UTC instant", () => {
    const ist = new Date("2026-12-16T23:30:00+05:30");
    const utc = new Date(Date.UTC(2026, 11, 16, 18, 0));
    expect(gmstDeg(ist)).toBe(gmstDeg(utc));
  });
  it("builds an orthonormal horizon matrix", () => {
    const m = eqToHorizonMatrix(40, 123);
    const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    expect(Math.abs(det)).toBeCloseTo(1, 9);
  });
});

describe("sun", () => {
  it("reaches dec +23.44 at the June 2026 solstice", () => {
    const { dec } = sunRaDec(new Date(Date.UTC(2026, 5, 21, 8, 24)));
    expect(Math.abs(dec - 23.44)).toBeLessThan(0.05);
  });
  it("is near RA 0 at the March 2026 equinox", () => {
    const { ra, dec } = sunRaDec(new Date(Date.UTC(2026, 2, 20, 14, 46)));
    expect(Math.min(ra, 360 - ra)).toBeLessThan(0.1);
    expect(Math.abs(dec)).toBeLessThan(0.05);
  });
});
