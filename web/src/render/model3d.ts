// A small WebGL2 viewer for one object at a time: ray-traced star surfaces with boiling
// granulation, limb darkening, spots and glow; additive point clouds for clusters, nebulae and
// galaxies; rings for scale. Drag to turn, scroll or pinch to zoom; it turns slowly on its own.
import { pixelRatio } from "./quality";
import { sphereAt, teffToRgb, type Cloud, type Scene, type Sphere, type V3 } from "./scene";

const SPHERE_VS = `#version 300 es
in vec2 corner;
uniform vec3 uCentre, uRight, uUp;
uniform float uExtent;
uniform mat4 uViewProj;
out vec3 vWorld;
void main() {
  vec3 p = uCentre + (uRight * corner.x + uUp * corner.y) * uExtent;
  vWorld = p;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

/** How much fine detail the shaders work out: 0 for the live view, 1 for videos (and 4K quality), 2 for 4K pictures. */
export type Detail = 0 | 1 | 2;
const detail = (src: string, d: Detail): string => src.replace("precision highp float;", `precision highp float;\nconst int OCT = ${[5, 6, 8][d]};\nconst int STEPS = ${[72, 96, 170][d]};\nconst float FINE = ${d ? "1.0" : "0.0"};`);

const SPHERE_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform vec3 uEye, uCentre, uColor;
uniform float uR, uDrawR, uOblate, uSpin, uTime, uCell, uSpots, uFlare, uGlow, uHot, uContrast, uWarm, uKind, uDeep;
uniform vec3 uLight, uRight, uUp;
out vec4 frag;

float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < OCT - 1; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }

void main() {
  vec3 rd = normalize(vWorld - uEye);
  vec3 ro = uEye - uCentre;
  float sy = 1.0 - uOblate;                    // poles shorter than the equator
  vec3 ros = vec3(ro.x, ro.y / sy, ro.z), rds = normalize(vec3(rd.x, rd.y / sy, rd.z));
  float b = dot(ros, rds), c = dot(ros, ros) - uDrawR * uDrawR, h = b * b - c;
  vec3 glowCol = mix(pow(uColor, vec3(1.0 + 0.9 * uDeep)), vec3(1.0), 0.25 * (1.0 - uDeep));
  if (uKind > 1.5) {                           // black hole: light bends round it, so the far side of the disc shows above and below
    float k = 2.6 / uDrawR;                    // work in Schwarzschild radii; the shadow is 2.6 of them across
    vec3 p = (vWorld - uCentre) * k; p -= rd * (dot(p, rd) + 13.0); // start on this side of it
    vec3 v = rd, cr = cross(p, v), col = vec3(0.0); float h2 = dot(cr, cr), T = 1.0, near = 99.0; bool fell = false;
    for (int i = 0; i < 120; i++) {
      float r2 = dot(p, p), r = sqrt(r2); near = min(near, r);
      if (r < 1.0) { fell = true; break; }
      if (r > 14.0 && dot(p, v) > 0.0) break;
      float st = clamp(r * 0.12, 0.05, 0.6);
      vec3 q = p; v += -1.5 * h2 * p / (r2 * r2 * r) * st; p += v * st;
      if (uSpots > 0.0 && q.y * p.y < 0.0) {   // crossed the disc
        vec3 x = mix(q, p, q.y / (q.y - p.y)); float R = length(x.xz);
        if (R > 2.6 && R < 8.5) {
          float a = atan(x.z, x.x), w = uTime * 2.2 / pow(R, 1.5);
          float streaks = 0.35 + 1.1 * fbm(vec3(R * 2.4, cos(a - w) * 2.2, sin(a - w) * 2.2)) * fbm(vec3(R * 7.0, cos(a - w) * 1.3 + 9.0, sin(a - w) * 1.3));
          float heat = pow(2.6 / R, 1.1), side = dot(normalize(vec3(-x.z, 0.0, x.x)), -normalize(v));
          float beam = pow(1.0 / (1.0 - 0.42 * side * sqrt(2.6 / R)), 3.0); // the side turning towards you is brighter
          vec3 hot = mix(vec3(1.0, 0.32, 0.08), vec3(1.0, 0.86, 0.62), clamp(heat * beam * 0.75, 0.0, 1.0));
          float edge = smoothstep(2.6, 3.0, R) * smoothstep(8.5, 5.5, R), dens = edge * clamp(streaks * 1.5, 0.0, 1.0);
          col += T * hot * heat * beam * dens * 2.1 * uSpots; T *= 1.0 - 0.75 * dens;
        }
      }
    }
    col += T * vec3(1.0, 0.78, 0.5) * exp(-pow((near - 1.5) * (uSpots > 0.0 ? 5.0 : 2.4), 2.0)) * (fell ? 0.0 : 0.9) * uGlow; // light that nearly orbited
    col = 1.0 - exp(-col * 1.5);
    frag = vec4(col, fell ? 1.0 : 1.0 - T);
    return;
  }
  if (h > 0.0 && -b - sqrt(h) > 0.0) {
    vec3 p = ros + rds * (-b - sqrt(h));       // point on the (squashed) surface
    vec3 n = normalize(vec3(p.x, p.y * sy, p.z));
    if (uKind > 0.5) {                         // planet, lit by the star
      vec3 l = normalize(uLight - (uCentre + p));
      float bands = 0.85 + 0.15 * sin(n.y * 18.0 + fbm(n * 4.0) * 3.0);
      float lit = max(dot(n, l), 0.0);
      frag = vec4(uColor * bands * (0.16 + 0.96 * lit), 1.0);
      return;
    }
    float mu = clamp(dot(n, -rd), 0.0, 1.0);
    float a = uSpin * uTime * 6.2831853;
    vec3 q = vec3(cos(a) * n.x - sin(a) * n.z, n.y, sin(a) * n.x + cos(a) * n.z);
    vec3 bend = vec3(noise(q * 2.3 + 1.7), noise(q * 2.3 + 8.3), noise(q * 2.3 + 14.9)) - 0.5;   // breaks up the regular grid of the noise
    float g = fbm(q * uCell + bend * 2.6 + vec3(0.31, uTime * 0.04, uTime * 0.03));
    vec3 wq = q * uCell; float fine = fbm(wq * 2.7 + 2.5 * g + vec3(uTime * 0.05));    // smaller cells drifting between the big ones
    float cells = smoothstep(0.25, 0.75, g * 0.72 + fine * 0.28);
    float spot = uSpots * smoothstep(0.6, 0.74, fbm(q * 3.0 + 3.1)) * (1.0 - 0.6 * abs(q.y));
    float flare = uFlare * pow(max(0.0, fbm(q * 3.0 + vec3(uTime * 0.6)) - 0.55), 2.0) * 25.0 * (0.5 + 0.5 * sin(uTime * 1.7));
    float limb = 1.0 - 0.50 * (1.0 - mu) - 0.10 * (1.0 - mu * mu);
    vec3 deep = pow(uColor, vec3(1.0 + 1.5 * uDeep)), lite = pow(uColor, vec3(1.0 + 0.45 * uDeep));   // cool stars: dark red lanes, orange cells
    vec3 col = mix(deep * 0.82, lite, cells) * (1.0 - uContrast * 0.5 + uContrast * cells) * limb * (1.0 - 0.7 * spot) * 1.3;
    col = mix(col, vec3(1.0), uHot * (0.35 + 0.45 * mu)) + vec3(1.0, 0.85, 0.7) * flare;
    col *= mix(vec3(1.0), vec3(1.08, 0.93, 0.72), uWarm);
    col *= mix(vec3(1.0), vec3(1.10, 0.84, 0.56), uWarm * pow(1.0 - mu, 1.5));   // and its edge, seen through cooler gas   // how a yellow star looks to the eye
    // a thin bright rim of glow over the limb
    col += glowCol * mix(vec3(1.0), vec3(1.05, 0.80, 0.50), uWarm) * pow(1.0 - mu, 4.0) * 0.45 * uGlow;
    col = mix(col, glowCol * 1.15 + 0.25, clamp((uGlow - 1.5) * 0.7, 0.0, 1.0));   // an explosion outshines its own surface
    frag = vec4(col, 1.0);
    return;
  }
  if (uKind > 0.5) { frag = vec4(0.0); return; } // planets have no glow
  // halo and soft corona streaks around the disc
  vec3 cp = cross(ros, rds);
  float d = length(cp) / uDrawR;
  if (d < 1.0) d = 1.0;
  vec3 e = normalize(cp), at = vec3(dot(e, uUp), dot(e, uRight), 0.0);   // the direction round the disc, as you see it
  float rays = 0.55 + 0.45 * noise(at * 3.0 + vec3(5.2, 1.3, uTime * 0.15));
  float glow = uGlow * (exp(-(d - 1.0) * 3.2) * 0.75 + exp(-(d - 1.0) * 0.9) * 0.18 * rays);
  glow *= 1.0 - smoothstep(2.4, 4.1, d);        // gone before the edge of the square it is drawn on
  vec3 loops = vec3(0.0);
  if (uHot < 0.4 && d < 1.2) {                 // prominences: loops of gas standing off the edge
    float lift = smoothstep(0.62, 0.9, noise(at * 6.0 + vec3(3.7, 9.1, uTime * 0.05)));
    loops = vec3(1.0, 0.42, 0.22) * uGlow * lift * smoothstep(1.0 + 0.13 * lift, 1.0, d) * pow(fbm(vec3(at.xy * 20.0, d * 34.0 - uTime * 0.25)) * 1.5, 2.0) * 0.8;
  }
  frag = vec4(glowCol * mix(vec3(1.0), vec3(1.05, 0.88, 0.62), uWarm) * glow + loops, 0.0);
  frag.rgb = max(frag.rgb + (hash(vec3(gl_FragCoord.xy, 3.0)) - 0.5) / 255.0 * step(0.002, glow), 0.0);   // no steps in the fading light
}`;

const POINT_VS = `#version 300 es
in vec3 pos; in vec3 col; in float size;
uniform mat4 uViewProj;
uniform float uScale, uAngle;
out vec3 vCol;
void main() {
  float c = cos(uAngle), s = sin(uAngle);
  vec3 p = vec3(c * pos.x - s * pos.z, pos.y, s * pos.x + c * pos.z);
  vec4 clip = uViewProj * vec4(p, 1.0);
  gl_Position = clip;
  gl_PointSize = clamp(size * uScale / max(clip.w, 0.001), 1.0, 64.0 * max(1.0, uScale / 1500.0));
  float dim = clamp(size * uScale / max(clip.w, 0.001), 0.0, 1.0);
  vCol = col * max(dim, 0.25);
}`;
const POINT_FS = `#version 300 es
precision mediump float;
in vec3 vCol;
out vec4 frag;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.5);
  frag = vec4(vCol * a, 0.0);
}`;

const LINE_VS = `#version 300 es
in vec3 pos;
uniform mat4 uViewProj;
uniform vec2 uShift;   // lines are one pixel wide: a wider one is drawn as several, side by side
void main() { gl_Position = uViewProj * vec4(pos, 1.0); gl_Position.xy += uShift * gl_Position.w; }`;
const LINE_FS = `#version 300 es
precision mediump float;
uniform vec4 uColor;
out vec4 frag;
void main() { frag = uColor; }`;


const VOLUME_VS = `#version 300 es
in vec2 corner;
out vec2 vNdc;
void main() { vNdc = corner; gl_Position = vec4(corner, 0.0, 1.0); }`;

// Ray-marched gas and dust. Emission adds light; dust absorbs what is behind it.
const VOLUME_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec3 uEye;
uniform mat3 uRot;          // world -> object
uniform float uR, uTime, uKind, uGain, uRed, uSpin;
uniform vec4 uP, uQ;
out vec4 frag;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
float ridged(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { float n = 1.0 - abs(noise(p) * 2.0 - 1.0); s += a * n * n; p = p * 2.1 + 7.3; a *= 0.5; } return s; }

void field(vec3 p, out vec3 emit, out float dust) {
  emit = vec3(0.0); dust = 0.0;
  float r = length(p);
  // small eddies: the gas is stirred, so nothing keeps a straight edge up close
  vec3 st = FINE * (vec3(noise(p * 9.0), noise(p * 9.0 + 31.0), noise(p * 9.0 + 57.0)) - 0.5);
  if (uKind < 0.5) {                       // emission nebula, lit from inside (Orion)
    float n = fbm(p * 2.3 + vec3(0.0, 0.0, uTime * 0.01));
    float shape = smoothstep(1.0, 0.3, r * (0.8 + 0.5 * fbm(p * 1.1 + 4.0)));   // ragged outline
    float d = shape * pow(n, 2.0) * 3.0 * (1.0 + 2.5 * exp(-r * r * 6.0));      // brightest near the stars
    vec3 ha = vec3(1.0, 0.24, 0.34), o3 = vec3(0.35, 0.95, 0.85);
    emit = mix(mix(vec3(1.0, 0.95, 0.85), o3, smoothstep(0.03, 0.18, r)), ha, smoothstep(0.2, 0.65, r)) * d;
    emit *= mix(1.0, 0.35 + 2.1 * pow(ridged(p * 3.4 + st * 0.5 + 5.0), 1.5), FINE);
    float lanes = smoothstep(0.55, 0.72, fbm(p * 2.6 + st * 0.12 + 23.0)) * shape * smoothstep(0.22, 0.5, r);
    dust = lanes * 4.5 * smoothstep(-0.2, 0.3, p.z + p.x * 0.3);
  } else if (uKind < 1.5) {                // planetary nebula: barrel-shaped shell seen end-on
    // a short open tube along y: bright walls, an almost empty middle
    float rc = length(p.xz);
    float ends = smoothstep(0.55, 0.25, abs(p.y));
    float n = 0.5 + 0.8 * fbm(p * 7.0); n *= mix(1.0, 0.45 + 1.7 * pow(ridged(p * vec3(6.0, 2.5, 6.0) + st * 0.4), 1.4), FINE);
    float wall = exp(-pow((rc - 0.58) / 0.12, 2.0)) * ends * n;
    emit = mix(vec3(0.3, 0.9, 0.95), vec3(1.0, 0.3, 0.22), smoothstep(0.5, 0.7, rc)) * wall * 1.3;
    emit += vec3(0.3, 0.45, 0.9) * exp(-rc * rc * 9.0) * ends * 0.18;
    emit += vec3(0.6, 0.12, 0.18) * exp(-pow((length(p) - 0.9) / 0.07, 2.0)) * 0.35 * fbm(p * 11.0);
    dust = wall * 0.8 * smoothstep(0.6, 0.8, fbm(p * 12.0));
  } else if (uKind < 2.5) {                // supernova remnant: filaments round a blue synchrotron glow
    vec3 q = p * vec3(0.7, 1.0, 1.0);
    float rr = length(q);
    float body = smoothstep(1.0, 0.75, rr);
    float fil = pow(ridged(q * 3.2 + st * 0.25), 3.0) * body;
    fil = mix(fil, fil * 0.9 + 1.5 * pow(ridged(q * 6.5 + st * 0.3 + 3.0), 5.0) * body, FINE);
    emit = mix(vec3(1.0, 0.35, 0.15), vec3(1.0, 0.75, 0.35), noise(q * 5.0)) * fil * 2.2;
    emit += vec3(0.35, 0.5, 1.0) * exp(-rr * rr * 3.5) * 0.3 * body;
    dust = fil * 0.6;
  } else if (uKind < 3.5) {                // pillars of dark dust with glowing rims, in front of bright gas
    float col = 0.0;
    for (int k = 0; k < 3; k++) {
      float x0 = k == 0 ? -0.5 : k == 1 ? 0.05 : 0.48;
      float h = k == 0 ? 1.55 : k == 1 ? 1.05 : 0.7;
      float w = k == 0 ? 0.2 : k == 1 ? 0.15 : 0.12;
      float y = p.y + 0.85;
      if (y > 0.0 && y < h + 0.15) {
        float taper = w * (1.0 - 0.45 * y / h) * (y > h ? 1.0 - (y - h) / 0.15 : 1.0);
        float dxz = length(vec2(p.x - x0 + 0.05 * sin(y * 4.0 + float(k)), p.z)) + 0.07 * (fbm(p * 8.0) - 0.5) + FINE * 0.05 * (ridged(p * 7.0 + st * 0.3) - 0.5);
        col = max(col, smoothstep(taper, taper * 0.55, dxz));
      }
    }
    float edge = col * (1.0 - col) * 4.0;
    dust = col * 14.0;
    emit = vec3(1.0, 0.62, 0.32) * edge * 1.6;
    float bg = mix(1.0, 0.4 + 1.5 * ridged(p * 3.0 + st * 0.4), FINE) * fbm(p * 1.7 + 3.0) * smoothstep(1.1, 0.2, length(p.xy * vec2(0.8, 0.7))) * smoothstep(0.5, -0.6, p.z);
    emit += mix(vec3(0.2, 0.75, 0.65), vec3(0.95, 0.75, 0.45), fbm(p * 2.2 + 5.0)) * bg * 1.1 * (1.0 - col);
  } else if (uKind < 4.5) {                // galaxy: disc in the object's xz plane
    float R = length(p.xz), z = p.y, th = atan(p.z, p.x) - uTime * uSpin;
    // a bar straightens the inner arms
    float barR = uQ.x;
    float wind = uP.y * log(max(R, barR * 0.8 + 0.04) / 0.1);
    float ph = uP.x * (th - wind);
    float arm = pow(0.5 + 0.5 * cos(ph), 4.0);
    float lane = pow(0.5 + 0.5 * cos(ph + 0.75), 10.0);
    float clump = 0.55 + 0.9 * fbm(p * 9.0);
    clump = mix(clump, 0.18 + 2.0 * pow(ridged(vec3(p.x, p.y * 0.4, p.z) * 8.0 + st * 0.5), 1.6) + 0.5 * fbm(p * 22.0), FINE);
    float disk = exp(-R / 0.36) * exp(-abs(z) / 0.045) * 1.8;
    float bsz = max(uP.z, 0.01);
    float bulge = exp(-length(p * vec3(1.0, 1.0 + 0.5 * step(0.01, barR), 1.0)) / bsz) * pow(0.1 / bsz, 1.5);
    float bar = barR > 0.0 ? exp(-pow(p.x / barR, 2.0) - pow(p.z / (barR * 0.28), 2.0) - abs(z) / 0.05) : 0.0;
    vec3 young = mix(vec3(0.75, 0.82, 1.0), vec3(0.5, 0.68, 1.0), uQ.w), old = vec3(1.0, 0.84, 0.6);
    emit = old * (bulge * 2.6 + bar * 1.2) + mix(old * 0.55, young, arm) * disk * (0.25 + 1.8 * arm) * clump;
    emit += vec3(1.0, 0.3, 0.5) * arm * smoothstep(0.7, 0.85, fbm(p * 16.0)) * disk * 6.0;
    dust = uP.w * lane * smoothstep(0.06, 0.18, R) * exp(-R / 0.42) * exp(-abs(z) / 0.016) * (0.5 + fbm(p * 11.0)) * mix(1.0, 0.3 + 2.2 * ridged(vec3(p.x, 0.0, p.z) * 13.0 + st * 0.5), FINE);
    dust += FINE * uP.w * 0.35 * smoothstep(0.62, 0.8, ridged(vec3(p.x, 0.0, p.z) * 10.0 + st + 40.0)) * exp(-R / 0.42) * exp(-abs(z) / 0.016) * smoothstep(0.08, 0.2, R); // thin spurs between the arms
    if (uQ.y > 0.0) dust += uQ.z * exp(-pow((R - uQ.y) / 0.06, 2.0)) * exp(-abs(z) / 0.014) * (0.6 + 0.8 * fbm(p * 13.0)) * mix(1.0, 0.45 + 1.4 * ridged(vec3(p.x * 9.0, p.y * 20.0, p.z * 9.0) + st), FINE);
  } else {                                 // bipolar lobes of dust lit by the star between them
    vec3 q = p; q.y = abs(q.y) - 0.48;
    float rr = length(q * vec3(1.0, 0.85, 1.0));
    float m = fbm(p * 9.0); m = mix(m, m * 0.6 + 0.5 * ridged(q * 7.0 + st * 0.5), FINE);
    float shell = exp(-pow((rr - 0.4) / 0.06, 2.0)) * (0.3 + 1.4 * m * m);
    emit = mix(vec3(0.75, 0.38, 0.2), vec3(1.0, 0.85, 0.65), m) * shell * 2.2 * (1.2 - abs(p.y));
    float skirt = exp(-abs(p.y) / 0.03) * smoothstep(0.75, 0.1, length(p.xz)) * fbm(p * 9.0);
    emit += vec3(0.85, 0.5, 0.4) * skirt * 1.2;
    dust = shell * 1.6 + skirt * 1.5;
    emit += vec3(1.0, 0.85, 0.7) * exp(-dot(p, p) * 90.0) * 2.0;
  }
}

void main() {
  vec4 a = uInvViewProj * vec4(vNdc, -1.0, 1.0), b = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 ro = uEye, rd = normalize(b.xyz / b.w - a.xyz / a.w);
  vec3 o = uRot * ro / uR, d = normalize(uRot * rd);
  float bb = dot(o, d), c = dot(o, o) - 1.44, h = bb * bb - c;   // bounding sphere radius 1.2
  if (h <= 0.0) { frag = vec4(0.0); return; }
  float t0 = max(0.0, -bb - sqrt(h)), t1 = -bb + sqrt(h);
  const int N = STEPS;
  float dt = (t1 - t0) / float(N);
  float t = t0 + dt * hash(vec3(gl_FragCoord.xy, uTime));
  vec3 col = vec3(0.0); float T = 1.0;
  for (int i = 0; i < N; i++) {
    vec3 e; float du;
    field(o + d * t, e, du);
    col += T * e * dt * uGain;
    T *= exp(-du * dt * 2.2);
    if (T < 0.01) break;
    t += dt;
  }
  col = 1.0 - exp(-col * 1.4);   // soft highlights instead of white blow-outs
  if (uRed > 0.5) col = vec3(max(col.r, max(col.g, col.b)) * 0.9, 0.04, 0.04);
  frag = vec4(col, 1.0 - T);
}`;

// The real photograph as a relief: brighter parts are lifted towards the viewer, so it tilts with parallax.
const PHOTO_VS = `#version 300 es
in vec2 xy;
uniform mat4 uViewProj;
uniform sampler2D uTex;
uniform float uW, uDepth, uSize;
out vec2 vUv;
void main() {
  vUv = vec2(xy.x / uW + 0.5, 0.5 - xy.y);
  vec3 c = textureLod(uTex, vUv, 2.0).rgb;
  float lum = dot(c, vec3(0.3, 0.55, 0.15));
  float h = sqrt(smoothstep(0.02, 1.0, lum));   // gentle: faint gas sits just in front of the sky, bright knots further
  gl_Position = uViewProj * vec4(xy * uSize, h * uDepth, 1.0);
}`;
const PHOTO_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uRed;
out vec4 frag;
void main() {
  vec3 c = texture(uTex, vUv).rgb;
  float edge = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
  c *= edge;
  if (uRed > 0.5) c = vec3(max(c.r, max(c.g, c.b)), 0.03, 0.03);
  float a = clamp(max(c.r, max(c.g, c.b)) * 2.5, 0.0, 1.0) * edge;   // black sky stays see-through
  frag = vec4(c, a);
}`;

/** Pixel scale for the next frames: lower when frames take too long, higher when there is time to spare. */
export function nextRes(res: number, frameMs: number): number {
  const r = frameMs > 24 ? res - 0.1 : frameMs < 14 ? res + 0.1 : res;
  return Math.round(Math.min(1, Math.max(0.5, r)) * 10) / 10;
}

/** A grid over a picture of the given aspect (width/height): xy in [-aspect/2, aspect/2] × [-1/2, 1/2]. */
export function photoGrid(n: number, aspect: number): { pos: Float32Array; index: Uint32Array } {
  const pos = new Float32Array((n + 1) * (n + 1) * 2);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = (j * (n + 1) + i) * 2;
    pos[k] = (i / n - 0.5) * aspect; pos[k + 1] = 0.5 - j / n;
  }
  const index = new Uint32Array(n * n * 6);
  let q = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    index.set([a, c, b, b, c, d], q); q += 6;
  }
  return { pos, index };
}

const KINDS = ["emission", "planetary", "remnant", "pillars", "galaxy", "bipolar"];

type Mat4 = Float32Array;
/** Half the angle seen from top to bottom: 20°, and wider in a window taller than it is wide, so that a galaxy still fits across. */
export const halfView = (aspect: number): number => Math.atan(Math.tan(Math.PI / 9) * Math.max(1, 1.35 / aspect));
function perspective(fovy: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function mul4(a: Mat4, b: Mat4): Mat4 { return mul(a, b); }
/** Inverse of a 4×4 column-major matrix, or null if it has none. */
export function invert4(m: Mat4): Mat4 | null {
  const o = new Float32Array(16);
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return null;
  const k = 1 / det;
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * k; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * k;
  o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * k; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * k;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * k; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * k;
  o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * k; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * k;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * k; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * k;
  o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * k; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * k;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * k; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * k;
  o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * k; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * k;
  return o;
}
function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Start compiling a program without waiting for it: asking for the result straight away would stall the page
 * until the driver finishes, and the volume shader is slow to compile on some GPUs. `checkProgram` waits.
 */
function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  // fixed attribute slots, set before linking, so nothing has to ask the (maybe still compiling) program for them
  for (const [name, slot] of Object.entries(ATTR)) gl.bindAttribLocation(p, slot, name);
  gl.linkProgram(p);
  return p;
}

const ATTR = { corner: 0, pos: 1, col: 2, size: 3, xy: 4 } as const;

function checkProgram(gl: WebGL2RenderingContext, p: WebGLProgram): void {
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  const log = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join("\n");
  throw new Error(log || gl.getProgramInfoLog(p) || "shader");
}

export interface ViewerOptions { /** Fine detail in the shaders (see Detail). */ detail?: Detail; interactive?: boolean; labels?: HTMLCanvasElement | null; red?: boolean }

export class ModelViewer {
  private gl: WebGL2RenderingContext;
  private sphereProg: WebGLProgram;
  private pointProg: WebGLProgram;
  private lineProg: WebGLProgram;
  private volProg: WebGLProgram;
  private photoProg: WebGLProgram;
  private photo: { tex: WebGLTexture; vao: WebGLVertexArrayObject; n: number; aspect: number; bufs: WebGLBuffer[] } | null = null;
  /** Show the photograph instead of the model. */
  photoMode = false;
  private quad: WebGLVertexArrayObject;
  private clouds: { vao: WebGLVertexArrayObject; n: number; spin: number; bufs: WebGLBuffer[]; src: Cloud }[] = [];
  private rings: { vao: WebGLVertexArrayObject; n: number; rgb: V3; buf: WebGLBuffer }[] = [];
  private lineBuf: WebGLBuffer;
  private lineVao: WebGLVertexArrayObject;
  private raf = 0;
  private t0 = performance.now();
  private lastInput = -1e9;
  private scene: Scene | null = null;
  /** Draw a square of this many pixels, whatever size the canvas is on the page (hologram mode). */
  sized: number | null = null;
  /** Keep the distance as set, even in a simulation that moves the camera. */
  held = false;
  /** Draw exactly this many pixels, for pictures and videos (`shoot`). `scale` sizes the labels. */
  exact: { w: number; h: number; scale: number } | null = null;
  /** Turn by itself. */
  turns = true;
  /** Hold the view a little further off, for a window too narrow for the whole object. */
  fit = 1;
  private glideIn: { from: number; t0: number; ms: number } | null = null;
  /** Come in from `far` times the usual distance. */
  approach(far: number, ms: number): void { if (this.scene) { this.glideIn = { from: far, t0: performance.now(), ms }; this.dist = this.scene.dist * this.fit * far; } }
  /** Smoothed time between drawings, in milliseconds. */
  get speed(): number { return this.frameMs; }
  yaw = 0.6;
  pitch = 0.25;
  dist = 10;
  private ptr = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private cleanup: (() => void)[] = [];
  red: boolean;
  private reduce = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

  constructor(private canvas: HTMLCanvasElement, private opts: ViewerOptions = {}) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true, alpha: true });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.red = !!opts.red;
    this.sphereProg = compile(gl, SPHERE_VS, detail(SPHERE_FS, opts.detail ?? 0));
    this.pointProg = compile(gl, POINT_VS, POINT_FS);
    this.lineProg = compile(gl, LINE_VS, LINE_FS);
    this.volProg = compile(gl, VOLUME_VS, detail(VOLUME_FS, opts.detail ?? 0));
    this.photoProg = compile(gl, PHOTO_VS, PHOTO_FS);
    this.ready = this.whenCompiled();
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const qb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = 0; // bound to slot 0 before linking, so no need to wait for the link to ask
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.lineVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.lineVao);
    this.lineBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    const ll = ATTR.pos;
    gl.enableVertexAttribArray(ll);
    gl.vertexAttribPointer(ll, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    if (opts.interactive) this.bindInput();
  }

  /** Resolves once the shaders are compiled (in the background where the browser can), after a warm-up draw. */
  readonly ready: Promise<void>;
  private isReady = false;

  private whenCompiled(): Promise<void> {
    const gl = this.gl;
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    const progs = [this.sphereProg, this.pointProg, this.lineProg, this.volProg, this.photoProg];
    const done = () => !ext || progs.every((p) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));
    return new Promise<void>((resolve, reject) => {
      const poll = () => {
        if (!done()) { requestAnimationFrame(poll); return; }
        try {
          progs.forEach((p) => checkProgram(gl, p));
          this.warmUp();
          this.isReady = true;
          resolve();
        } catch (e) { reject(e); }
      };
      // without the extension the first status check blocks, so leave it until the page is idle
      if (ext) requestAnimationFrame(poll);
      else (globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 50)))(poll);
    });
  }

  /** One tiny draw with each full-screen program, so drivers that finish compiling on first use do it now. */
  private warmUp(): void {
    const gl = this.gl;
    gl.viewport(0, 0, 1, 1);
    gl.bindVertexArray(this.quad);
    for (const p of [this.sphereProg, this.volProg]) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindVertexArray(null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  setScene(s: Scene): void {
    const gl = this.gl;
    for (const c of this.clouds) { gl.deleteVertexArray(c.vao); c.bufs.forEach((b) => gl.deleteBuffer(b)); }
    for (const r of this.rings) { gl.deleteVertexArray(r.vao); gl.deleteBuffer(r.buf); }
    this.clouds = []; this.rings = [];
    this.scene = s;
    // ray-marched nebulae and galaxies start a little softer and sharpen within a second if the device keeps up
    this.res = s.volume ? 0.6 : 1;
    this.sinceRes = 0;
    this.dist = s.dist;
    this.pitch = ((s.pitch ?? 18) * Math.PI) / 180;
    this.yaw = 0.6;
    this.t0 = performance.now();
    for (const c of s.clouds) {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const bufs: WebGLBuffer[] = [];
      for (const [name, data, n] of [["pos", c.pos, 3], ["col", c.col, 3], ["size", c.size, 1]] as const) {
        const b = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, c.dirty !== undefined ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        const loc = ATTR[name];
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
        bufs.push(b);
      }
      c.dirty = c.dirty === undefined ? undefined : false;
      this.clouds.push({ vao, n: c.size.length, spin: c.spin ?? 0, bufs, src: c });
    }
    for (const r of s.rings) {
      const pts = new Float32Array(361 * 3);
      const tilt = ((r.tilt ?? 0) * Math.PI) / 180;
      for (let i = 0; i <= 360; i++) {
        const a = (i / 360) * Math.PI * 2, x = Math.cos(a) * r.radius, z = Math.sin(a) * r.radius;
        pts.set([x, z * Math.sin(tilt), z * Math.cos(tilt)], i * 3);
      }
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
      const loc = ATTR.pos;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      this.rings.push({ vao, n: 361, rgb: r.rgb, buf: b });
    }
    gl.bindVertexArray(null);
  }

  /** Load a photograph (it must allow cross-origin use). Resolves false if it can't be shown. */
  setPhoto(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const gl = this.gl;
          this.clearPhoto();
          const tex = gl.createTexture()!;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          const g = photoGrid(180, aspect);
          const vao = gl.createVertexArray()!;
          gl.bindVertexArray(vao);
          const pb = gl.createBuffer()!, ib = gl.createBuffer()!;
          gl.bindBuffer(gl.ARRAY_BUFFER, pb);
          gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.STATIC_DRAW);
          const loc = ATTR.xy;
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.index, gl.STATIC_DRAW);
          gl.bindVertexArray(null);
          this.photo = { tex, vao, n: g.index.length, aspect, bufs: [pb, ib] };
          resolve(true);
        } catch { resolve(false); } // e.g. the image did not allow cross-origin use
      };
      img.onerror = () => resolve(false);
      img.src = url;
    });
  }

  clearPhoto(): void {
    if (!this.photo) return;
    const gl = this.gl;
    gl.deleteTexture(this.photo.tex); gl.deleteVertexArray(this.photo.vao); this.photo.bufs.forEach((b) => gl.deleteBuffer(b));
    this.photo = null;
  }

  /** The browser took this viewer's WebGL context away: it can't draw any more and must be made again. */
  get lost(): boolean { return this.gl.isContextLost(); }

  start(): void {
    if (this.raf) return;
    const loop = () => { this.raf = requestAnimationFrame(loop); this.draw(); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose(): void {
    this.stop();
    this.cleanup.forEach((f) => f());
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  /** Back to the starting view (face-on for the photo). */
  resetView(): void {
    if (!this.scene) return;
    this.dist = this.scene.dist;
    this.pitch = this.photoMode ? 0 : ((this.scene.pitch ?? 18) * Math.PI) / 180;
    this.yaw = this.photoMode ? 0 : 0.6;
  }

  private eye(): V3 {
    const cp = Math.cos(this.pitch);
    return [this.dist * cp * Math.sin(this.yaw), this.dist * Math.sin(this.pitch), this.dist * cp * Math.cos(this.yaw)];
  }

  private res = 1;
  private frameMs = 16.7;
  private lastDraw = 0;
  private sinceRes = 0;

  /** Seconds since the scene began. */
  get age(): number { return (performance.now() - this.t0) / 1000; }
  /** Draws one exact moment, `t` seconds after the scene began, from the side `yaw`. */
  shoot(t: number, yaw: number): void { this.yaw = yaw; this.draw(this.t0 + t * 1000); }

  draw(now = performance.now()): void {
    const s = this.scene, gl = this.gl, cv = this.canvas;
    if (!s || !this.isReady) return;
    // keep the frame rate up on slower devices by drawing fewer pixels (the picture keeps all its detail, just softer)
    const gap = now - this.lastDraw;
    this.lastDraw = now;
    if (gap > 0 && gap < 250) this.frameMs = this.frameMs * 0.9 + gap * 0.1;
    if (++this.sinceRes > 12) { this.sinceRes = 0; this.res = nextRes(this.res, this.frameMs); }
    // ray-marched volumes are costly per pixel: draw those scenes at most at 1.25× pixel density
    const ex = this.exact, dpr = ex ? ex.scale : pixelRatio(s.volume ? 1.25 : 2) * this.res;
    const full = this.sized && Math.max(64, Math.round(this.sized * Math.min(1, this.res)));
    const w = ex?.w || full || Math.max(1, Math.round(cv.clientWidth * dpr)), h = ex?.h || full || Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const reduce = !ex && (this.reduce?.matches ?? false);
    const dt = (now - this.t0) / 1000;
    const t = reduce ? 0 : dt * (s.timeScale ?? 1);
    if (this.photoMode && this.photo) {
      if (!reduce && now - this.lastInput > 2500) this.yaw += (Math.sin(dt * 0.35) * 0.18 - this.yaw) * 0.02;
      this.yaw = Math.max(-0.7, Math.min(0.7, this.yaw));
      this.pitch = Math.max(-0.5, Math.min(0.5, this.pitch));
    } else if (this.turns && !reduce && now - this.lastInput > 2500) this.yaw += ((s.autoSpin ?? 1.2) / 60) * 2 * Math.PI / 60;
    // a simulation can ask the camera to pull back or close in; the viewer's own zoom wins for a few seconds
    if (s.camDist && now - this.lastInput > 3000 && !(ex && this.held)) this.dist += (s.camDist - this.dist) * Math.min(1, gap * 0.0025);

    if (this.glideIn) {
      const g = this.glideIn, k = Math.min(1, (now - g.t0) / g.ms), e = 1 - (1 - k) ** 4;
      if (this.lastInput > g.t0) this.glideIn = null; // taken over by hand
      else { this.dist = s.dist * this.fit * Math.exp(Math.log(g.from) * (1 - e)); if (k >= 1) this.glideIn = null; }
    }
    const eye = this.eye();
    const fwd = norm(sub([0, 0, 0], eye));
    const right = norm(cross(fwd, [0, 1, 0]));
    const up = cross(right, fwd);
    const view = new Float32Array([right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0,
      -dot(right, eye), -dot(up, eye), dot(fwd, eye), 1]);
    const fovy = 2 * halfView(w / h);
    const proj = perspective(fovy, w / h, this.dist * 0.002, this.dist * 50);
    const vp = mul(proj, view);
    const pxPerUnitAt1 = h / 2 / Math.tan(fovy / 2);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    const tint = (c: V3): V3 => (this.red ? [Math.max(c[0], c[1], c[2]) * 0.9, 0.05, 0.05] : c);
    if (this.photoMode && this.photo) {
      // the photo faces the camera's start position; keep the view within a gentle tilt of it
      gl.useProgram(this.photoProg);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const P = (n: string) => gl.getUniformLocation(this.photoProg, n);
      const size = this.dist * Math.tan(fovy / 2) * 1.7 / Math.max(1, this.photo.aspect / (w / h));
      gl.uniformMatrix4fv(P("uViewProj"), false, vp);
      gl.uniform1f(P("uW"), this.photo.aspect);
      gl.uniform1f(P("uSize"), size);
      gl.uniform1f(P("uDepth"), size * 0.1);
      gl.uniform1f(P("uRed"), this.red ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.photo.tex);
      gl.uniform1i(P("uTex"), 0);
      gl.bindVertexArray(this.photo.vao);
      gl.drawElements(gl.TRIANGLES, this.photo.n, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      this.drawLabels(vp, w, h, dpr, t);
      return;
    }

    // pulsar beams
    if (s.beams?.length) {
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
      for (const b of s.beams) {
        const a = t * b.turns * Math.PI * 2, tl = (b.tilt * Math.PI) / 180;
        const dir: V3 = [Math.sin(tl) * Math.cos(a), Math.cos(tl), Math.sin(tl) * Math.sin(a)];
        const pts: number[] = [];
        const lines = Math.max(18, Math.ceil(h / 45));
        for (const sg of [1, -1]) for (let k = 0; k < lines; k++) {
          const off = (k / (lines - 1) - 0.5) * 0.068 * b.length;
          pts.push(b.at[0], b.at[1], b.at[2], b.at[0] + sg * dir[0] * b.length + off, b.at[1] + sg * dir[1] * b.length, b.at[2] + sg * dir[2] * b.length - off);
        }
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
        const c = tint([0.55, 0.75, 1]);
        gl.blendFunc(gl.ONE, gl.ONE);
        const f = 0.12 * 18 / lines * Math.max(1, h / 1400);
        gl.uniform4f(gl.getUniformLocation(this.lineProg, "uColor"), c[0] * f, c[1] * f, c[2] * f, 0);
        gl.drawArrays(gl.LINES, 0, pts.length / 3);
      }
    }
    // clouds of points
    gl.useProgram(this.pointProg);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.pointProg, "uViewProj"), false, vp);
    gl.uniform1f(gl.getUniformLocation(this.pointProg, "uScale"), pxPerUnitAt1);
    for (const c of this.clouds) {
      if (c.src.dirty) { // a simulation moved its points: send the new positions and colours
        gl.bindBuffer(gl.ARRAY_BUFFER, c.bufs[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, c.src.pos);
        gl.bindBuffer(gl.ARRAY_BUFFER, c.bufs[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, c.src.col);
        c.src.dirty = false;
      }
      gl.uniform1f(gl.getUniformLocation(this.pointProg, "uAngle"), reduce ? 0 : dt * c.spin * Math.PI * 2);
      gl.bindVertexArray(c.vao);
      gl.drawArrays(gl.POINTS, 0, c.n);
    }
    if (s.volume) this.drawVolume(s.volume, vp, eye, reduce ? 0 : dt);
    // stars, far to near
    gl.useProgram(this.sphereProg);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.quad);
    const U = (n: string) => gl.getUniformLocation(this.sphereProg, n);
    gl.uniformMatrix4fv(U("uViewProj"), false, vp);
    gl.uniform3fv(U("uEye"), eye);
    gl.uniform3fv(U("uRight"), right);
    gl.uniform3fv(U("uUp"), up);
    gl.uniform1f(U("uTime"), reduce ? 0 : dt);
    const placed = s.spheres.map((sp) => ({ sp, at: sphereAt(sp, t) }))
      .sort((a, b) => Math.hypot(...sub(b.at, eye)) - Math.hypot(...sub(a.at, eye)));
    const lightAt = placed.find((x) => !x.sp.planet && !x.sp.blackHole)?.at ?? [0, 0, 0];
    for (const { sp, at } of placed) {
      const range = Math.hypot(...sub(at, eye));
      const minR = ((sp.minPx ?? 0) * dpr * range) / pxPerUnitAt1;
      const swell = sp.pulse && !reduce ? 1 + sp.pulse.amp * Math.sin((2 * Math.PI * dt) / sp.pulse.period) : 1;
      const r = Math.max(sp.r * swell, minR);
      gl.uniform1f(U("uKind"), sp.blackHole ? 2 : sp.planet ? 1 : 0);
      gl.uniform3fv(U("uLight"), lightAt);
      gl.uniform3fv(U("uCentre"), at);
      gl.uniform3fv(U("uColor"), tint(sp.planet ?? teffToRgb(sp.teff)));
      gl.uniform1f(U("uR"), sp.r);
      gl.uniform1f(U("uDrawR"), r);
      gl.uniform1f(U("uExtent"), r * (sp.planet ? 1.1 : (sp.glow ?? 1) > 0 ? 4.2 : 1.3));
      gl.uniform1f(U("uOblate"), sp.oblate ?? 0);
      gl.uniform1f(U("uSpin"), sp.spin ?? 0.02);
      gl.uniform1f(U("uCell"), sp.r > 100 ? 3.0 : sp.r > 8 ? 5.0 : 16.0);
      gl.uniform1f(U("uSpots"), sp.blackHole ? sp.disc ?? 0 : sp.spots ?? 0);
      gl.uniform1f(U("uDeep"), Math.max(0, Math.min(1, (5600 - sp.teff) / 1900)));
      gl.uniform1f(U("uFlare"), sp.flare ?? 0);
      gl.uniform1f(U("uGlow"), sp.glow ?? 1);
      gl.uniform1f(U("uHot"), sp.teff > 9000 ? 1 : sp.teff > 6500 ? 0.5 : 0);
      gl.uniform1f(U("uContrast"), sp.teff > 7500 ? 0.12 : sp.teff > 4800 ? 0.3 : 0.55);
      gl.uniform1f(U("uWarm"), sp.teff > 4800 && sp.teff < 7000 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // rings for scale, on top so orbits inside a giant still show
    gl.useProgram(this.lineProg);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, "uViewProj"), false, vp);
    const wide = Math.max(1, Math.min(5, Math.round(dpr))), shift = gl.getUniformLocation(this.lineProg, "uShift");
    for (const r of this.rings) {
      const c = tint(r.rgb);
      gl.uniform4f(gl.getUniformLocation(this.lineProg, "uColor"), c[0] * 0.45, c[1] * 0.45, c[2] * 0.45, 0.45);
      gl.bindVertexArray(r.vao);
      for (let k = 0; k < wide; k++) {
        const a = (2 * Math.PI * k) / wide, off = wide > 1 ? (wide - 1) / 3.5 : 0;
        gl.uniform2f(shift, (2 * off * Math.cos(a)) / w, (2 * off * Math.sin(a)) / h);
        gl.drawArrays(gl.LINE_STRIP, 0, r.n);
      }
    }
    gl.uniform2f(shift, 0, 0);
    gl.bindVertexArray(null);
    this.drawLabels(vp, w, h, dpr, t);
  }

  private drawVolume(v: NonNullable<Scene["volume"]>, vp: Mat4, eye: V3, t: number): void {
    const gl = this.gl, inv = invert4(vp);
    if (!inv) return;
    gl.useProgram(this.volProg);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.quad);
    const U = (n: string) => gl.getUniformLocation(this.volProg, n);
    const tx = ((v.tilt ?? 0) * Math.PI) / 180, ty = ((v.turn ?? 0) * Math.PI) / 180;
    const cx = Math.cos(tx), sx = Math.sin(tx), cy = Math.cos(ty), sy = Math.sin(ty);
    // world -> object: undo the turn about y, then the tilt about x (column-major mat3)
    const ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
    const m = new Float32Array(9);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) { let acc = 0; for (let k = 0; k < 3; k++) acc += rx[k * 3 + r] * ry[c * 3 + k]; m[c * 3 + r] = acc; }
    gl.uniformMatrix4fv(U("uInvViewProj"), false, inv);
    gl.uniformMatrix3fv(U("uRot"), false, m);
    gl.uniform3fv(U("uEye"), eye);
    gl.uniform1f(U("uR"), v.radius);
    gl.uniform1f(U("uTime"), t);
    gl.uniform1f(U("uKind"), KINDS.indexOf(v.kind));
    gl.uniform1f(U("uGain"), 1.6 * (v.brightness ?? 1));
    gl.uniform1f(U("uRed"), this.red ? 1 : 0);
    gl.uniform1f(U("uSpin"), ((v.spin ?? 0) / 60) * 2 * Math.PI);
    gl.uniform4fv(U("uP"), v.p ?? [2, 1.6, 0.12, 1]);
    gl.uniform4fv(U("uQ"), v.q ?? [0, 0, 0, 0.5]);
    if (!this.exact) { gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return; }
    // a 4K picture of thick gas can take a graphics card longer than the system lets one job run: do it in tiles
    const { w, h } = this.exact, nx = 8, ny = 6;
    gl.enable(gl.SCISSOR_TEST);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = Math.floor(i * w / nx), y = Math.floor(j * h / ny);
      gl.scissor(x, y, Math.ceil((i + 1) * w / nx) - x, Math.ceil((j + 1) * h / ny) - y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.flush();
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  private drawLabels(vp: Mat4, w: number, h: number, dpr: number, t: number): void {
    const cv = this.opts.labels;
    if (!cv || !this.scene) return;
    // text is always drawn at the screen's full sharpness, even while the model itself is drawn softer to keep up
    if (!this.exact) { dpr = pixelRatio(); w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)); h = Math.max(1, Math.round(this.canvas.clientHeight * dpr)); }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    if (this.photoMode && this.photo) return;   // the model's labels don't belong on the photo
    const s = this.scene;
    const items: { at: V3; text: string; r?: number; least?: number }[] = [...(s.labels ?? [])];
    const eye = this.eye(), seen = (at: V3, self: Sphere) => !s.spheres.some((o) => { // is another body in front of it?
      if (o === self) return false;
      const to = sub(at, eye), far = Math.hypot(...to), way = norm(to), c = sub(sphereAt(o, t), eye), along = dot(c, way);
      return along > 0 && along < far && Math.hypot(...sub(c, [way[0] * along, way[1] * along, way[2] * along])) < o.r;
    });
    for (const sp of s.spheres) if (sp.label) { const at = sphereAt(sp, t); if (seen(at, sp)) items.push({ at, text: sp.label, r: sp.r * (sp.disc ? 2 : 1), least: sp.minPx }); }
    for (const r of s.rings) if (r.label) items.push({ at: [r.radius * 0.71, 0, r.radius * 0.71], text: r.label });
    ctx.font = `${11.5 * dpr}px 'Geist Variable', system-ui, sans-serif`;
    ctx.fillStyle = this.red ? "rgba(255,110,110,.85)" : "rgba(225,232,250,.85)";
    ctx.textAlign = "left"; ctx.shadowColor = "rgba(2,4,10,.95)"; ctx.shadowBlur = 4 * dpr;
    const placed: [number, number, number][] = []; // x, y and width of the names already written: two stars close together must not share a line
    for (const it of items) {
      const p = it.at;
      const cx = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
      const cy = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
      const cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      if (cw <= 0) continue;
      const x = (cx / cw * 0.5 + 0.5) * w, y = (1 - (cy / cw * 0.5 + 0.5)) * h;
      // beside the thing it names, not on top of it
      const size = Math.min(h * 0.4, Math.max((it.r ?? 0) * h / 2 / Math.tan(halfView(this.canvas.width / Math.max(1, this.canvas.height))) / cw, (it.least ?? 0) * dpr)) * 0.74;
      const tw = ctx.measureText(it.text).width, line = 14 * dpr;
      if (x < 0 || x > w) continue;
      const tx = Math.max(4 * dpr, Math.min(x + size + 6 * dpr, w - tw - 6 * dpr)); // never cut off by the edge
      let ty = y - size - 4 * dpr;
      for (let k = 0; k < 4 && placed.some(([a, b, c]) => Math.abs(b - ty) < line && a < tx + tw && tx < a + c); k++) ty += line;
      placed.push([tx, ty, tw]);
      ctx.fillText(it.text, tx, ty);
    }
  }

  private bindInput(): void {
    const cv = this.canvas;
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      cv.addEventListener(k, f as EventListener, o);
      this.cleanup.push(() => cv.removeEventListener(k, f as EventListener));
    };
    on("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.lastInput = performance.now(); });
    on("pointermove", (e) => {
      const p = this.ptr.get(e.pointerId);
      if (!p) return;
      const cur = { x: e.clientX, y: e.clientY };
      this.ptr.set(e.pointerId, cur);
      this.lastInput = performance.now();
      if (this.ptr.size === 1) {
        this.yaw -= (cur.x - p.x) * 0.008;
        this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + (cur.y - p.y) * 0.008));
      } else if (this.ptr.size === 2) {
        const [a, b] = [...this.ptr.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch > 0) this.zoom(this.pinch / d);
        this.pinch = d;
      }
    });
    const end = (e: PointerEvent) => { this.ptr.delete(e.pointerId); if (this.ptr.size < 2) this.pinch = 0; };
    on("pointerup", end); on("pointercancel", end);
    on("wheel", (e) => { e.preventDefault(); this.lastInput = performance.now(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    on("dblclick", () => this.resetView());
  }

  private zoom(f: number): void {
    const base = this.scene?.dist ?? 10;
    this.dist = Math.max(base * 0.08, Math.min(base * 6, this.dist * f));
  }
}

export const webgl2Available = (): boolean => typeof WebGL2RenderingContext !== "undefined";
