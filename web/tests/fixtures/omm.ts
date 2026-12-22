// Orbital elements in CelesTrak's OMM JSON layout, for tests. The ISS, GPS and GEO entries use
// typical real values for those orbits (not a live snapshot); `synthetic` makes many made-up ones.
export const ISS = { OBJECT_NAME: "ISS (ZARYA)", OBJECT_ID: "1998-067A", EPOCH: "2026-12-20T12:00:00.000000", MEAN_MOTION: 15.50103472, ECCENTRICITY: 0.0005, INCLINATION: 51.6416, RA_OF_ASC_NODE: 247.4627, ARG_OF_PERICENTER: 130.536, MEAN_ANOMALY: 325.0288, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: "U", NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 50000, BSTAR: 0.00025, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0 };
export const GPS = { ...ISS, OBJECT_NAME: "GPS BIIF-2 (PRN 01)", OBJECT_ID: "2011-036A", NORAD_CAT_ID: 37753, MEAN_MOTION: 2.00563, ECCENTRICITY: 0.009, INCLINATION: 55.2, BSTAR: 0, MEAN_MOTION_DOT: 0 };
export const GEO = { ...ISS, OBJECT_NAME: "INTELSAT 901", OBJECT_ID: "2001-024A", NORAD_CAT_ID: 26824, MEAN_MOTION: 1.00272, ECCENTRICITY: 0.0002, INCLINATION: 0.05, BSTAR: 0, MEAN_MOTION_DOT: 0 };
export const MOLNIYA = { ...ISS, OBJECT_NAME: "MOLNIYA 1-93", OBJECT_ID: "2004-005A", NORAD_CAT_ID: 28163, MEAN_MOTION: 2.0064, ECCENTRICITY: 0.72, INCLINATION: 63.4, ARG_OF_PERICENTER: 270, BSTAR: 0, MEAN_MOTION_DOT: 0 };

export function synthetic(n: number, seed = 1): (typeof ISS)[] {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, (_, i) => {
    const kind = r();
    const mm = kind < 0.8 ? 14.8 + r() * 1.0 : kind < 0.9 ? 2.0056 : 1.0027;
    return { ...ISS, OBJECT_NAME: kind < 0.6 ? `STARLINK-${1000 + i}` : `TESTSAT ${i}`, OBJECT_ID: `2020-${String(i % 999).padStart(3, "0")}A`, NORAD_CAT_ID: 40000 + i,
      MEAN_MOTION: mm, INCLINATION: kind < 0.8 ? 53 + r() * 45 : kind < 0.9 ? 55 : r() * 2, RA_OF_ASC_NODE: r() * 360, MEAN_ANOMALY: r() * 360, ECCENTRICITY: 0.0001 + r() * 0.001, BSTAR: kind < 0.8 ? 0.0002 : 0, MEAN_MOTION_DOT: 0 };
  });
}
