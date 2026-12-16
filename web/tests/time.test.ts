import { describe, expect, it } from "vitest";
import { altAz, eqToHorizonMatrix, gmstDeg, julianDate, lstDeg } from "../src/astro/time";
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
    const { alt, az } = altAz(radecToVec(ra, dec), lat, lon, d, true);
    expect(Math.abs(alt - 15.1249)).toBeLessThan(0.01);
    expect(Math.abs(az - (68.0337 + 180))).toBeLessThan(0.01);
  });
  it("puts a star at RA=LST, Dec=latitude at the zenith", () => {
    const d = new Date(Date.UTC(2026, 11, 16, 15, 0));
    const lat = 12.97, lon = 79.16;
    const v = radecToVec(lstDeg(d, lon), lat);
    expect(altAz(v, lat, lon, d, true).alt).toBeCloseTo(90, 6);
  });
  it("puts the celestial pole at altitude = latitude, due north", () => {
    const d = new Date(Date.UTC(2026, 11, 16));
    const { alt, az } = altAz([0, 0, 1], 28.61, 77.21, d, true);
    expect(alt).toBeCloseTo(28.61, 6);
    expect(Math.min(az, 360 - az)).toBeLessThan(1e-6);
  });
  it("has east on the eastern side: a star rising has azimuth near 90", () => {
    const d = new Date(Date.UTC(2026, 2, 20, 0));
    const lat = 0, lon = 0;
    const v = radecToVec(lstDeg(d, lon) + 90, 0); // hour angle -6h => rising in the east
    expect(altAz(v, lat, lon, d, true).az).toBeCloseTo(90, 4);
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


describe("precession", () => {
  it("matches astronomy-engine for a J2000 star seen in 2026 (within 0.02 degrees)", async () => {
    const A = await import("astronomy-engine");
    const d = new Date(Date.UTC(2026, 11, 16, 15, 30));
    const lat = 12.9165, lon = 79.1325;
    for (const [ra, dec] of [[101.287155, -16.716116], [279.234735, 38.783689], [37.95, 89.26]]) {
      const v = radecToVec(ra, dec);
      const w = A.RotateVector(A.Rotation_EQJ_EQD(d), new A.Vector(v[0], v[1], v[2], A.MakeTime(d)));
      const sph = A.SphereFromVector(w);
      const h = A.Horizon(d, new A.Observer(lat, lon, 0), sph.lon / 15, sph.lat, undefined);
      const ours = altAz(v, lat, lon, d);
      expect(Math.abs(ours.alt - h.altitude)).toBeLessThan(0.02);
      expect(Math.abs(((ours.az - h.azimuth + 540) % 360) - 180) * Math.cos(ours.alt * Math.PI / 180)).toBeLessThan(0.02);
    }
  });
});
