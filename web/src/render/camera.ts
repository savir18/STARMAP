import { EQ_TO_GAL, IDENTITY, lookAt, mat3Mul, mat3MulVec, mat3Transpose, type Mat3 } from "../astro/galactic";
import { mollweide, mollweideInverse, stereographic, stereographicInverse } from "../astro/projections";
import { skyToHorizonMatrix } from "../astro/time";
import { DEG, radecToVec, vecToRadec, type Vec3 } from "../astro/vec";

export type ViewMode = "map" | "planetarium" | "horizon";
export type Frame = "equatorial" | "galactic";
export interface Observer { latDeg: number; lonDeg: number; date: Date }

export interface Pad { l: number; r: number; t: number; b: number }
const SQRT2 = Math.SQRT2;
/** How Tonight opens: degrees across the shorter side of the screen, and how high it looks. */
export const HORIZON_FOV = 92, HORIZON_ALT = 31;

/**
 * One camera for every layer. "Base" frames are right-handed with +z up:
 * equatorial, galactic, or horizon as (north, west, zenith). Screen x is mirrored
 * so that the sky reads as seen from inside: east on the left when facing south.
 */
export class Camera {
  mode: ViewMode = "map";
  frame: Frame = "equatorial";
  centre = { lon: 0, lat: 0 };
  fovDeg = 90;
  mapScale = 1;
  mapOffsetY = 0;
  /** Phone VR: a lens-like perspective projection (straight lines stay straight) instead of stereographic. */
  perspective = false;
  /** Phone VR: turn of the view about its centre, degrees (head tilt). */
  roll = 0;

  /** Pixels at each edge taken by panels and menus: the view sits in the middle of what is left. */
  pad: Pad = { l: 0, r: 0, t: 0, b: 0 };
  get cx(): number { return (this.width + this.pad.l - this.pad.r) / 2; }
  get cy(): number { return (this.height + this.pad.t - this.pad.b) / 2; }

  constructor(public width: number, public height: number, public observer: Observer) {}

  setMode(mode: ViewMode): void {
    this.mode = mode;
    if (mode === "map") { this.mapScale = 1; this.mapOffsetY = 0; }
    if (mode === "planetarium") { this.fovDeg = 90; }
    if (mode === "horizon") { this.fovDeg = HORIZON_FOV; this.centre = { lon: -180, lat: HORIZON_ALT }; }
  }

  resize(width: number, height: number): void { this.width = width; this.height = height; }

  /** Sky (ICRS) -> base frame. */
  base(): Mat3 {
    if (this.mode === "horizon") {
      const h = skyToHorizonMatrix(this.observer.latDeg, this.observer.lonDeg, this.observer.date);
      return [h[0], h[1], h[2], -h[3], -h[4], -h[5], h[6], h[7], h[8]];
    }
    return this.frame === "galactic" ? EQ_TO_GAL : IDENTITY;
  }

  /** Base -> view. In view space the centre is +x (map) or +z (stereographic). */
  view(): Mat3 {
    if (this.mode === "map") {
      const c = Math.cos(this.centre.lon * DEG), s = Math.sin(this.centre.lon * DEG);
      return [c, s, 0, -s, c, 0, 0, 0, 1];
    }
    const v = lookAt(radecToVec(this.centre.lon, this.centre.lat));
    if (!this.roll) return v;
    const c = Math.cos(this.roll * DEG), s = Math.sin(this.roll * DEG);
    return mat3Mul([c, -s, 0, s, c, 0, 0, 0, 1], v);
  }

  /** Sky -> view, as used by the star shader. */
  matrix(): Mat3 { return mat3Mul(this.view(), this.base()); }

  /** Pixels per projection unit. */
  scale(): number {
    if (this.mode === "map") {
      return this.mapScale * 0.96 * Math.min((this.width - this.pad.l - this.pad.r) / (4 * SQRT2), (this.height - this.pad.t - this.pad.b) / (2 * SQRT2));
    }
    if (this.perspective) return (Math.min(this.width, this.height) / 2) / Math.tan((Math.min(this.fovDeg, 150) * DEG) / 2);
    return (Math.min(this.width, this.height) / 2) / Math.tan((this.fovDeg * DEG) / 4);
  }

  projectView(w: Vec3): { x: number; y: number } | null {
    const k = this.scale();
    if (this.mode === "map") {
      const lon = Math.atan2(w[1], w[0]) / DEG;
      const lat = Math.asin(Math.max(-1, Math.min(1, w[2]))) / DEG;
      const m = mollweide(lon, lat);
      return { x: this.cx - m.x * k, y: this.cy - (m.y - this.mapOffsetY) * k };
    }
    if (this.perspective) {
      if (w[2] < 0.05) return null;
      return { x: this.cx - (w[0] / w[2]) * k, y: this.cy - (w[1] / w[2]) * k };
    }
    if (1 + w[2] < 0.02) return null;
    const p = stereographic(w);
    if (!p) return null;
    return { x: this.cx - p.x * k, y: this.cy - p.y * k };
  }

  project(v: Vec3, m: Mat3 = this.matrix()): { x: number; y: number } | null {
    return this.projectView(mat3MulVec(m, v));
  }

  unproject(px: number, py: number): Vec3 | null {
    const k = this.scale();
    const x = (this.cx - px) / k;
    let w: Vec3;
    if (this.mode === "map") {
      const inv = mollweideInverse(x, (this.cy - py) / k + this.mapOffsetY);
      if (!inv) return null;
      w = radecToVec(inv.lon, inv.lat);
    } else if (this.perspective) {
      const y = (this.cy - py) / k, n = Math.hypot(x, y, 1);
      w = [x / n, y / n, 1 / n];
    } else {
      w = stereographicInverse(x, (this.cy - py) / k);
    }
    return mat3MulVec(mat3Transpose(this.matrix()), w);
  }

  lookAtRaDec(raDeg: number, decDeg: number): void {
    const b = vecToRadec(mat3MulVec(this.base(), radecToVec(raDeg, decDeg)));
    this.centre = { lon: b.ra, lat: b.dec };
    if (this.mode === "map") this.mapOffsetY = this.mapScale > 1 ? mollweide(0, b.dec).y : 0;
  }

  lookAtAltAz(altDeg: number, azDeg: number): void {
    this.centre = { lon: -azDeg, lat: altDeg };
  }

  /** Direction the view is centred on, in sky coordinates. */
  centreVec(): Vec3 {
    return mat3MulVec(mat3Transpose(this.base()), radecToVec(this.centre.lon, this.centre.lat));
  }

  pan(dxPx: number, dyPx: number): void {
    const k = this.scale();
    if (this.mode === "map") {
      this.centre.lon += ((dxPx / k) * (Math.PI / (2 * SQRT2))) / DEG;
      this.mapOffsetY = Math.max(-SQRT2, Math.min(SQRT2, this.mapOffsetY + dyPx / k));
    } else {
      const degPerPx = 2 / k / DEG;
      const c = Math.max(Math.cos(this.centre.lat * DEG), 0.2);
      this.centre.lon += (dxPx * degPerPx) / c;
      const minLat = this.mode === "horizon" ? -30 : -90;
      this.centre.lat = Math.max(minLat, Math.min(90, this.centre.lat + dyPx * degPerPx));
    }
    this.centre.lon = ((this.centre.lon % 360) + 360) % 360;
    if (this.mode === "map" && this.mapScale <= 1) this.mapOffsetY = 0;
  }

  zoom(factor: number, aroundPx?: { x: number; y: number }): void {
    const before = aroundPx ? this.unproject(aroundPx.x, aroundPx.y) : null;
    if (this.mode === "map") {
      this.mapScale = Math.max(1, Math.min(30, this.mapScale * factor));
      if (this.mapScale <= 1) this.mapOffsetY = 0;
    } else {
      const max = this.mode === "horizon" ? 180 : 200;
      this.fovDeg = Math.max(0.5, Math.min(max, this.fovDeg / factor));
    }
    if (before && aroundPx) {
      const p = this.project(before);
      if (p) this.pan(aroundPx.x - p.x, aroundPx.y - p.y);
    }
  }

  /** Field used for how many stars and labels to show: small screens count as wider fields. */
  effectiveFieldDeg(): number {
    const shortSide = this.mode === "map" ? Math.min(this.width / 2, this.height) : Math.min(this.width, this.height);
    return this.fieldDeg() * Math.max(1, Math.min(3, 600 / Math.max(shortSide, 1)));
  }

  /** Degrees across the shorter screen side, roughly. */
  fieldDeg(): number {
    return this.mode === "map" ? 180 / this.mapScale : this.fovDeg;
  }
}
