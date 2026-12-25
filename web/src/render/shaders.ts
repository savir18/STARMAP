import { LAND_GLSL } from "./land";

export const STAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;   // unit vector, sky frame, at the catalogue epoch
layout(location=1) in vec3 a_mu;    // proper motion as a tangent vector, rad/yr
layout(location=2) in float a_mag;
layout(location=3) in vec3 a_col;

uniform mat3 u_m;        // sky -> view
uniform int u_mode;      // 0 = Mollweide map, 1 = stereographic, 2 = perspective (phone VR)
uniform float u_k;       // pixels per projection unit
uniform vec2 u_res;      // canvas size in pixels
uniform float u_offY;    // map vertical offset (projection units)
uniform vec2 u_shift;    // middle of the view, pixels right of and above the middle of the screen
uniform float u_years;   // time offset from the catalogue epoch
uniform float u_limit;   // faintest magnitude drawn
uniform float u_dpr;
uniform vec3 u_zenith;   // horizon mode: zenith direction in the sky frame
uniform int u_clipHorizon;
uniform float u_sizeScale;
uniform float u_air;     // 1 in Tonight: stars dim, redden and twinkle towards the horizon
uniform float u_time;    // seconds, for the twinkling (0 = still)

out vec3 v_col;
out float v_alpha;
out float v_spike;
out float v_glow;

const float SQRT2 = 1.4142135623730951;
const float PI = 3.141592653589793;

vec2 mollweide(vec3 w) {
  float lon = atan(w.y, w.x);
  float lat = asin(clamp(w.z, -1.0, 1.0));
  float t = lat;
  float target = PI * sin(lat);
  for (int i = 0; i < 8; i++) {
    float d = 2.0 + 2.0 * cos(2.0 * t);
    if (d < 1e-6) break;
    t -= (2.0 * t + sin(2.0 * t) - target) / d;
  }
  return vec2((2.0 * SQRT2 / PI) * lon * cos(t), SQRT2 * sin(t) - u_offY);
}

void main() {
  vec3 p = normalize(a_pos + u_years * a_mu);
  float rel = u_limit - a_mag;
  if (rel < -0.5 || (u_clipHorizon == 1 && dot(p, u_zenith) < 0.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  vec3 w = u_m * p;
  vec2 q;
  if (u_mode == 0) {
    q = mollweide(w);
  } else if (u_mode == 2) {
    if (w.z < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    q = w.xy / w.z;
  } else {
    float d = 1.0 + w.z;
    if (d < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    q = w.xy / d;
  }
  vec2 px = vec2(-q.x, q.y) * u_k;           // mirror x: sky seen from inside
  gl_Position = vec4((px + u_shift) / (0.5 * u_res), 0.0, 1.0);
  // the brightest stars get diffraction spikes, like in photographs, and a wide soft glow
  v_spike = clamp((1.3 - a_mag) / 2.6, 0.0, 1.0);
  v_glow = clamp((3.4 - a_mag) / 4.6, 0.0, 1.0);
  float size = clamp(1.5 + 0.95 * rel + 0.75 * max(rel - 6.0, 0.0), 1.3, 20.0) * (1.0 + 2.6 * v_glow * v_glow + 1.2 * v_spike);
  gl_PointSize = size * u_sizeScale * u_dpr;
  v_alpha = clamp(0.24 + 0.21 * rel, 0.0, 1.0);
  v_col = a_col;
  if (u_air > 0.0) {
    float up = max(dot(p, u_zenith), 0.0);
    float thick = 1.0 / (up + 0.045) - 0.957;                 // how much more air than straight up
    float ext = exp(-0.085 * thick * u_air);
    v_alpha *= ext;
    v_col *= vec3(1.0, pow(ext, 0.22), pow(ext, 0.55));
    if (u_time > 0.0) {
      float ph = fract(sin(dot(a_pos.xy, vec2(127.1, 311.7))) * 43758.5453) * 6.2831853;
      float amp = min(0.05 + 0.028 * thick, 0.4);
      float w1 = sin(u_time * 7.3 + ph), w2 = sin(u_time * 11.9 + ph * 3.1);
      v_alpha *= 1.0 + amp * (0.6 * w1 + 0.4 * w2);
      v_col *= 1.0 + amp * 0.7 * vec3(w2, 0.0, w1);            // bright stars flash colours when they are low
    }
  }
}
`;

export const STAR_FS = `#version 300 es
precision mediump float;
in vec3 v_col;
in float v_alpha;
in float v_spike;
in float v_glow;
uniform float u_dim;
uniform int u_red;
out vec4 o;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float grow = 1.0 + 2.6 * v_glow * v_glow + 1.2 * v_spike;   // the sprite is this much wider than the star
  float core = exp(-r2 * 5.2 * grow * grow);
  float r = sqrt(r2), edge = 1.0 - r;
  float halo = exp(-r2 * 1.7 * grow) * 0.32 + v_glow * 0.16 * edge * edge * edge;
  float spikes = v_spike > 0.0
    ? (exp(-abs(c.y) * 46.0) * pow(1.0 - abs(c.x), 2.0) + exp(-abs(c.x) * 46.0) * pow(1.0 - abs(c.y), 2.0)) * 0.42 * v_spike
    : 0.0;
  float lum = dot(v_col, vec3(0.3, 0.55, 0.15));
  vec3 tint = max(mix(vec3(lum), v_col, 1.35), 0.0);          // colours a little stronger than the eye sees them
  vec3 col = tint * (halo + spikes) + mix(tint, vec3(1.0), 0.55) * core;
  if (u_red == 1) col = vec3(dot(col, vec3(0.5, 0.35, 0.15)), 0.0, 0.0);
  o = vec4(col, v_alpha * u_dim);
}
`;

export const SKY_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

// The direction in the sky under each pixel, shared by the passes that paint the whole screen.
const PIXEL_GLSL = `
uniform mat3 u_minv;     // view -> sky
uniform int u_mode;
uniform float u_k;
uniform vec2 u_res;
uniform float u_dpr;
uniform float u_offY;
uniform vec2 u_shift;
const float SQRT2 = 1.4142135623730951;
const float PI = 3.141592653589793;
bool lookAlong(out vec3 s, out float rim) {
  vec2 css = gl_FragCoord.xy / u_dpr - u_shift;
  vec2 q = vec2((0.5 * u_res.x - css.x) / u_k, (css.y - 0.5 * u_res.y) / u_k);
  vec3 w; rim = 1.0;
  if (u_mode == 0) {
    float y = q.y + u_offY, e = q.x * q.x / 8.0 + y * y / 2.0;
    rim = 1.0 - e;
    if (e > 1.0) { s = vec3(0.0); return false; }
    float t = asin(clamp(y / SQRT2, -1.0, 1.0));
    float lat = asin(clamp((2.0 * t + sin(2.0 * t)) / PI, -1.0, 1.0));
    float c = cos(t);
    float lon = c < 1e-6 ? 0.0 : PI * q.x / (2.0 * SQRT2 * c);
    w = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  } else if (u_mode == 2) {
    w = normalize(vec3(q, 1.0));
  } else {
    float r2 = dot(q, q);
    w = vec3(2.0 * q, 1.0 - r2) / (1.0 + r2);
  }
  s = u_minv * w;
  return true;
}
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

export const SKY_FS = `#version 300 es
precision highp float;
${PIXEL_GLSL}
uniform float u_dim;
uniform int u_red;
uniform sampler2D u_tex;    // the first, coarse map of star density
uniform sampler2D u_gaia;   // the light of every Gaia star, in colour
uniform int u_colour;       // 1 once u_gaia is there
uniform float u_close;      // 0 zoomed out .. 1 zoomed in, where the stars themselves take over
uniform float u_air;
uniform vec3 u_zenith;
out vec4 o;
void main() {
  vec3 s; float rim;
  if (!lookAlong(s, rim)) discard;
  float ra = atan(s.y, s.x);
  float u = fract(ra / (2.0 * PI) + 1.0);
  float v = (0.5 * PI - asin(clamp(s.z, -1.0, 1.0))) / PI;
  vec3 col;
  if (u_colour == 1) {
    // the seam at RA 0 would otherwise pick a tiny mipmap
    vec2 dx = vec2(dFdx(u), dFdx(v)), dy = vec2(dFdy(u), dFdy(v));
    if (abs(dx.x) > 0.5) dx.x -= sign(dx.x); if (abs(dy.x) > 0.5) dy.x -= sign(dy.x);
    vec3 t = textureGrad(u_gaia, vec2(u, v), dx, dy).rgb;
    col = pow(t, vec3(1.6)) * mix(0.78, 0.36, u_close);
    col = col / (1.0 + 0.45 * max(col.r, max(col.g, col.b)));   // the bulge glows without burning out
  } else {
    float g = texture(u_tex, vec2(u, v)).r;
    col = vec3(0.72, 0.8, 1.0) * pow(g, 1.8) * 0.26;
  }
  col *= u_dim;
  if (u_air > 0.0) { float up = dot(s, u_zenith); col *= smoothstep(-0.02, 0.42, up); }
  if (u_red == 1) col = vec3(dot(col, vec3(0.4, 0.4, 0.2)), 0.0, 0.0);
  o = vec4(col, 1.0);
}
`;

// What is behind the stars: a deep blue for the maps, and in Tonight the air itself, from night through twilight to day.
export const AIR_FS = `#version 300 es
precision highp float;
${PIXEL_GLSL}
uniform mat3 u_base;        // sky -> (north, west, up)
uniform float u_air;
uniform vec3 u_sun, u_moon; // in (north, west, up)
uniform float u_moonLit;    // how much of the Moon is lit, 0 with no Moon
uniform int u_red;
out vec4 o;
void main() {
  vec3 s; float rim;
  vec3 col;
  if (!lookAlong(s, rim)) { o = vec4(u_red == 1 ? vec3(0.012, 0.0, 0.0) : vec3(0.006, 0.009, 0.016), 1.0); return; }
  if (u_air < 0.5) {
    vec2 n = (gl_FragCoord.xy / u_dpr / u_res) * 2.0 - 1.0;
    col = mix(vec3(0.013, 0.020, 0.042), vec3(0.005, 0.008, 0.017), clamp(dot(n, n) * 0.6, 0.0, 1.0));
    if (u_mode == 0) col = mix(vec3(0.020, 0.032, 0.062), vec3(0.008, 0.012, 0.026), smoothstep(0.0, 0.35, rim));
  } else {
    vec3 h = u_base * s;
    float alt = degrees(asin(clamp(h.z, -1.0, 1.0))), up = max(h.z, 0.0);
    float sunAlt = degrees(asin(clamp(u_sun.z, -1.0, 1.0)));
    float tw = smoothstep(-18.0, -3.0, sunAlt), day = smoothstep(-5.0, 7.0, sunAlt);
    vec2 hd = normalize(h.xy + 1e-5), sd = normalize(u_sun.xy + 1e-5);
    float side = 0.5 + 0.5 * dot(hd, sd);                      // 1 on the Sun's side of the sky
    float low = exp(-max(alt, 0.0) / 9.0), lower = exp(-max(alt, 0.0) / 4.0);
    vec3 night = mix(vec3(0.010, 0.016, 0.036), vec3(0.046, 0.064, 0.100), low);
    night += vec3(0.014, 0.020, 0.012) * exp(-pow((alt - 11.0) / 9.0, 2.0));   // airglow
    vec3 dusk = mix(vec3(0.030, 0.062, 0.170), vec3(0.150, 0.235, 0.390), exp(-max(alt, 0.0) / 26.0));
    float fire = smoothstep(-16.0, -4.0, sunAlt) * (1.0 - smoothstep(6.0, 16.0, sunAlt));
    dusk += fire * pow(side, 3.0) * (vec3(0.95, 0.40, 0.12) * lower + vec3(0.62, 0.30, 0.22) * low * 0.8);
    dusk += fire * pow(1.0 - side, 4.0) * vec3(0.16, 0.07, 0.10) * exp(-pow((alt - 10.0) / 7.0, 2.0));   // the pink belt opposite
    vec3 noon = mix(vec3(0.105, 0.260, 0.560), vec3(0.480, 0.660, 0.830), exp(-max(alt, 0.0) / 22.0));
    col = mix(mix(night, dusk, tw), noon, day);
    float toSun = acos(clamp(dot(h, u_sun), -1.0, 1.0));
    col += day * (vec3(1.0, 0.93, 0.78) * exp(-toSun * 7.0) * 0.55 + vec3(1.0, 0.96, 0.88) * exp(-toSun * 42.0));
    if (u_moonLit > 0.0 && u_moon.z > -0.05) {
      float toMoon = acos(clamp(dot(h, u_moon), -1.0, 1.0)), m = u_moonLit * smoothstep(-0.05, 0.2, u_moon.z) * (1.0 - day);
      col += m * (vec3(0.012, 0.019, 0.036) + vec3(0.30, 0.34, 0.42) * exp(-toMoon * 9.0) * 0.32 + vec3(0.50, 0.54, 0.60) * exp(-toMoon * 34.0) * 0.5);
    }
  }
  if (u_red == 1) col = vec3(max(col.r, max(col.g, col.b)) * 0.8, 0.0, 0.0);
  col += (hash2(gl_FragCoord.xy) - 0.5) / 200.0;               // no bands in the dark gradients
  o = vec4(max(col, 0.0), 1.0);
}
`;

// The land in Tonight, drawn over the stars.
export const LAND_FS = `#version 300 es
precision highp float;
${PIXEL_GLSL}
uniform mat3 u_base;
uniform vec3 u_sun, u_moon;
uniform float u_moonLit, u_solid;
uniform int u_red;
out vec4 o;
${LAND_GLSL}
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
// pointed trees standing on the near row, in degrees
float trees(float a, float n, float tall) {
  float x = a / (2.0 * PI) * n, i = floor(x), top = 0.0;
  for (float k = -1.0; k <= 1.0; k++) {
    float c = i + k, id = mod(c, n), r = hash2(vec2(id, n)), wood = smoothstep(0.42, 0.7, vnoise(vec2(id / n * 26.0, n)));
    float d = abs(x - c - 0.5 - 0.5 * (hash2(vec2(id, n + 7.0)) - 0.5));
    float hgt = tall * wood * (0.45 + 0.75 * r), t = d / (0.34 + 0.2 * r);
    top = max(top, hgt * (1.0 - t) * (1.0 - 0.16 * step(0.5, fract(t * 4.0))));
  }
  return top;
}
void main() {
  vec3 s; float rim;
  if (!lookAlong(s, rim)) discard;
  vec3 h = u_base * s;
  float alt = degrees(asin(clamp(h.z, -1.0, 1.0)));
  if (alt > 9.0) discard;
  float a = atan(-h.y, h.x); if (a < 0.0) a += 2.0 * PI;       // azimuth: north, east, south, west
  float px = max(fwidth(alt), 1e-4) * 0.8;
  float sunAlt = degrees(asin(clamp(u_sun.z, -1.0, 1.0)));
  float tw = smoothstep(-16.0, -2.0, sunAlt), day = smoothstep(-5.0, 9.0, sunAlt);
  vec2 hd = normalize(h.xy + 1e-5), sd = normalize(u_sun.xy + 1e-5);
  float side = pow(0.5 + 0.5 * dot(hd, sd), 3.0);
  float moon = u_moonLit * smoothstep(-0.05, 0.3, u_moon.z) * (1.0 - day);
  vec3 haze = mix(mix(vec3(0.052, 0.074, 0.112), vec3(0.16, 0.20, 0.31) + vec3(0.34, 0.13, 0.03) * side, tw), vec3(0.46, 0.60, 0.74), day) + moon * vec3(0.016, 0.022, 0.036);
  vec3 soil = mix(vec3(0.0195, 0.0310, 0.0390), vec3(0.075, 0.105, 0.060), day) + tw * (1.0 - day) * vec3(0.010, 0.012, 0.018) + moon * vec3(0.006, 0.009, 0.014);
  float h0 = row0(a), h1 = row1(a), h2 = row2(a) + max(trees(a, 1500.0, 0.62), trees(a, 620.0, 1.0));
  // a small observatory in the south-south-west
  float dx = degrees(atan(sin(a - 3.62), cos(a - 3.62))), dome = 0.0, by = row2(3.62) + 0.15;
  if (abs(dx) < 2.0) dome = max(1.0 - smoothstep(0.78 - px, 0.78 + px, length(vec2(dx, max(alt - by - 0.55, 0.0)))), 0.0) * step(alt, by + 1.4) * step(by - 0.5, alt);
  float in0 = 1.0 - smoothstep(h0 - px, h0 + px, alt), in1 = 1.0 - smoothstep(h1 - px, h1 + px, alt), in2 = max(1.0 - smoothstep(h2 - px, h2 + px, alt), dome);
  float cover = max(in0, max(in1, in2));
  if (cover <= 0.0) discard;
  float mist = 0.75 + 0.25 * vnoise(vec2(a * 9.0, alt * 0.7));
  vec3 col = mix(soil, haze, 0.62 * mist);
  col = mix(col, mix(soil, haze, 0.32 * mist * (0.7 + 0.3 * smoothstep(-0.4, 1.5, alt))), in1);
  if (in2 > 0.0) {
    vec3 near = soil * 0.8;
    if (alt < 0.0) {                                           // the meadow you stand on
      vec2 g = h.xy / max(-h.z, 0.01) * 1.6;
      float far = clamp(-h.z * 7.0, 0.0, 1.0), blades = vnoise(g * vec2(9.0, 9.0)) * 0.6 + vnoise(g * 27.0) * 0.4;
      near = mix(soil * 0.9 + haze * 0.05, soil * (0.55 + 1.15 * blades), far);
    }
    near = mix(near, soil * 1.5 + haze * 0.07 * smoothstep(-0.7, 0.7, dx), dome);
    if (dome > 0.0 && abs(dx - 0.28) < 0.075 && alt > by + 0.5) near += vec3(0.30, 0.05, 0.02) * (1.0 - day);   // red light in its slit
    col = mix(col, near, in2);
  }
  if (u_red == 1) col = vec3(max(col.r, max(col.g, col.b)) * 0.7, 0.0, 0.0);
  col += (hash2(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(max(col, 0.0), cover * u_solid);
}
`;
