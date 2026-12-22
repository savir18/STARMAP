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
uniform float u_years;   // time offset from the catalogue epoch
uniform float u_limit;   // faintest magnitude drawn
uniform float u_dpr;
uniform vec3 u_zenith;   // horizon mode: zenith direction in the sky frame
uniform int u_clipHorizon;
uniform float u_sizeScale;

out vec3 v_col;
out float v_alpha;
out float v_spike;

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
  gl_Position = vec4(px / (0.5 * u_res), 0.0, 1.0);
  // the brightest stars (magnitude below ~1.5) get diffraction spikes, like in photographs
  v_spike = clamp((1.5 - a_mag) / 2.5, 0.0, 1.0);
  float size = clamp(1.6 + 1.1 * rel + 0.8 * max(rel - 6.0, 0.0), 1.2, 22.0) * (1.0 + 1.3 * v_spike);
  gl_PointSize = size * u_sizeScale * u_dpr;
  v_alpha = clamp(0.35 + 0.3 * rel, 0.0, 1.0);
  v_col = a_col;
}
`;

export const STAR_FS = `#version 300 es
precision mediump float;
in vec3 v_col;
in float v_alpha;
in float v_spike;
uniform float u_dim;
uniform int u_red;
out vec4 o;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float k = 1.0 + 1.6 * v_spike;              // keep the disc the same size when the sprite grows
  float core = exp(-r2 * 5.0 * k * k);
  float halo = exp(-r2 * 1.6 * k) * 0.35;
  float spikes = v_spike > 0.0
    ? (exp(-abs(c.y) * 30.0) * (1.0 - abs(c.x)) + exp(-abs(c.x) * 30.0) * (1.0 - abs(c.y))) * 0.5 * v_spike
    : 0.0;
  core += spikes;
  vec3 col = mix(vec3(1.0), v_col, 0.85);
  if (u_red == 1) col = vec3(dot(col, vec3(0.5, 0.35, 0.15)), 0.0, 0.0);
  o = vec4(col, (core + halo) * v_alpha * u_dim);
}
`;

export const SKY_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const SKY_FS = `#version 300 es
precision highp float;
uniform mat3 u_minv;     // view -> sky
uniform int u_mode;
uniform float u_k;
uniform vec2 u_res;
uniform float u_dpr;
uniform float u_offY;
uniform float u_dim;
uniform int u_red;
uniform sampler2D u_tex;
out vec4 o;
const float SQRT2 = 1.4142135623730951;
const float PI = 3.141592653589793;
void main() {
  vec2 css = gl_FragCoord.xy / u_dpr;
  vec2 q = vec2((0.5 * u_res.x - css.x) / u_k, (css.y - 0.5 * u_res.y) / u_k);
  vec3 w;
  if (u_mode == 0) {
    float y = q.y + u_offY;
    if (q.x * q.x / 8.0 + y * y / 2.0 > 1.0) discard;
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
  vec3 s = u_minv * w;
  float ra = atan(s.y, s.x);
  float u = fract(ra / (2.0 * PI) + 1.0);
  float v = (0.5 * PI - asin(clamp(s.z, -1.0, 1.0))) / PI;
  float g = texture(u_tex, vec2(u, v)).r;
  float a = pow(g, 1.8) * 0.22 * u_dim;
  vec3 col = u_red == 1 ? vec3(0.8, 0.1, 0.1) : vec3(0.72, 0.8, 1.0);
  o = vec4(col, a);
}
`;
