/* Clouds of gas and dust for nebulae.py. First every cell of a cube gets its light (red, green, blue) and dust; then a
 * picture is made by walking through the cube along each line of sight. The shapes follow `field` in web/src/render/model3d.ts.
 * Build: gcc -O3 -march=native -ffast-math -shared -fPIC -o gas.so gas.c -lm -lpthread */
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define TH 2
#define HALF 1.2f
typedef struct { float x, y, z; } v3;
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline float hash(int x, int y, int z) { uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return (float)((h ^ (h >> 16)) & 0xffffff) * (1.f / 16777215.f); }
static float noise(float x, float y, float z) {
  int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); float u = x - i, v = y - j, w = z - k;
  u = u * u * u * (u * (6 * u - 15) + 10); v = v * v * v * (v * (6 * v - 15) + 10); w = w * w * w * (w * (6 * w - 15) + 10);
  float a = mixf(hash(i, j, k), hash(i + 1, j, k), u), b = mixf(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), c = mixf(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), d = mixf(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u);
  return mixf(mixf(a, b, v), mixf(c, d, v), w);
}
static float fbm(float x, float y, float z, int o) { float a = .5f, s = 0; for (int i = 0; i < o; i++) { s += a * noise(x, y, z); float X = x * .8f - y * .6f, Y = x * .6f + y * .8f; x = X * 2.03f + 11.7f; y = (Y * .8f - z * .6f) * 2.03f + 5.1f; z = (Y * .6f + z * .8f) * 2.03f + 8.3f; a *= .5f; } return s; }
static float ridge(float x, float y, float z, int o) { float a = .5f, s = 0, p = 1; for (int i = 0; i < o; i++) { float n = 1 - fabsf(noise(x, y, z) * 2 - 1); n *= n; s += a * n * p; p = mixf(1, n, .6f) * 1.25f; float X = x * .8f - y * .6f, Y = x * .6f + y * .8f; x = X * 2.1f + 7.3f; y = (Y * .8f - z * .6f) * 2.1f + 3.9f; z = (Y * .6f + z * .8f) * 2.1f + 1.7f; a *= .5f; } return s; }
#define ADD(c, r, g, b, k) do { float K_ = (k); (c)[0] += (r) * K_; (c)[1] += (g) * K_; (c)[2] += (b) * K_; } while (0)

static void field(int kind, float x, float y, float z, float *e) { /* e: light r g b, dust */
  e[0] = e[1] = e[2] = e[3] = 0; float r = sqrtf(x * x + y * y + z * z);
  float wx = noise(x * 5, y * 5, z * 5) - .5f, wy = noise(x * 5 + 31, y * 5, z * 5) - .5f, wz = noise(x * 5, y * 5 + 57, z * 5) - .5f;
  if (kind == 0) { /* Orion: a glowing hollow, open towards us, with a dark bay */
    float X = x + wx * .16f, Y = y + wy * .16f, Z = z + wz * .16f, edge = r * (.72f + .62f * fbm(X * 1.4f + 4, Y * 1.4f, Z * 1.4f, 5)), shape = ss(1.02f, .28f, edge); if (shape <= 0) return;
    float n = fbm(X * 2.3f, Y * 2.3f, Z * 2.3f, 8), w = ridge(X * 2.6f + 5, Y * 2.6f, Z * 2.6f, 7), d = shape * n * n * 2.6f * (.22f + 2.3f * w * w) * (1 + 3.2f * expf(-r * r * 9));
    float hollow = 1 - .75f * expf(-((x * x + y * y) * 5 + (z - .3f) * (z - .3f) * 3)); d *= hollow;
    float in = ss(.04f, .24f, r + (n - .5f) * .3f), out = ss(.22f, .75f, r + (n - .5f) * .35f);
    float cr = mixf(mixf(1, .42f, in), 1, out), cg = mixf(mixf(.95f, .86f, in), .24f, out), cb = mixf(mixf(.88f, .82f, in), .36f, out); ADD(e, cr, cg, cb, d);
    ADD(e, .25f, .38f, 1.f, shape * out * .10f * fbm(X * 3 + 9, Y * 3, Z * 3, 5));
    float bay = ss(.52f, .70f, fbm(X * 2.2f + 23, Y * 2.2f, Z * 2.2f, 7)) * shape * ss(.2f, .5f, r), threads = powf(ridge(X * 4 + 40, Y * 4, Z * 4, 6), 4) * shape;
    e[3] = (bay * 6 + threads * 5) * ss(-.25f, .3f, z + x * .3f);
  } else if (kind == 1) { /* Ring: a short tube seen down its length, knotted, inside a faint older shell */
    float X = x + wx * .06f, Y = y + wy * .06f, Z = z + wz * .06f, rc = sqrtf(X * X * 1.18f + Z * Z), ends = ss(.62f, .22f, fabsf(Y)), a = atan2f(Z, X);
    float knot = ridge(X * 7, Y * 3, Z * 7, 7), wall = expf(-powf((rc - .56f) / .105f, 2)) * ends * (.35f + 1.9f * knot * knot + .5f * fbm(X * 9, Y * 9, Z * 9, 6)), h = ss(.47f, .70f, rc + (knot - .4f) * .08f);
    float cr = mixf(.22f, 1, h), cg = mixf(.86f, .34f, h), cb = mixf(.86f, .16f, h); ADD(e, cr, cg, cb, wall * 1.5f);
    ADD(e, .22f, .5f, .95f, expf(-rc * rc * 7) * ends * .26f * (.5f + fbm(X * 6, Y * 6, Z * 6, 5)));
    float rays = powf(.5f + .5f * noise(a * 9, r * 2, 3), 3); float petals = expf(-powf((r - .86f) / .10f, 2)) * (.2f + 1.2f * rays) * fbm(X * 8, Y * 8, Z * 8, 6); ADD(e, .85f, .14f, .16f, petals * .55f);
    e[3] = wall * .5f * ss(.55f, .8f, fbm(X * 14, Y * 14, Z * 14, 5)) * 3;
  } else if (kind == 2) { /* Crab: a cage of bright threads round a blue glow */
    float X = x * .72f + wx * .10f, Y = y + wy * .10f, Z = z + wz * .10f, rr = sqrtf(X * X + Y * Y + Z * Z), lump = fbm(X * 1.6f + 3, Y * 1.6f, Z * 1.6f, 4), body = ss(1.0f, .72f, rr + (lump - .45f) * .5f); if (body <= 0) return;
    float a = ridge(X * 2.9f, Y * 2.9f, Z * 2.9f, 6), b = ridge(X * 5.7f + 13, Y * 5.7f, Z * 5.7f, 6), shell = .25f + 1.1f * ss(.25f, .8f, rr), fil = (powf(a, 9) * 9.f + powf(b, 10) * 10.f) * body * shell;
    float t = noise(X * 3 + 7, Y * 3, Z * 3), cr = 1, cg = mixf(.28f, .78f, t), cb = mixf(.12f, .36f, t * t); if (noise(X * 4, Y * 4 + 20, Z * 4) > .74f) { cr = .45f; cg = .80f; cb = .60f; } ADD(e, cr, cg, cb, fil * 1.5f);
    float syn = expf(-rr * rr * 3.4f) * body * (.45f + .9f * fbm(X * 3.3f, Y * 8, Z * 3.3f, 6)); ADD(e, .36f, .52f, 1.f, syn * .62f);
    e[3] = fil * .9f;
  } else if (kind == 3) { /* Pillars: cold columns with lit edges, in front of glowing gas */
    float c = 0, tip = 0;
    static const float px[4] = { -.50f, .06f, .47f, .24f }, ph[4] = { 1.60f, 1.12f, .78f, .42f }, pw[4] = { .20f, .145f, .12f, .07f }, lean[4] = { .10f, .05f, .12f, .02f };
    float n1 = fbm(x * 5, y * 5, z * 5, 7), n2 = ridge(x * 4.5f + 2, y * 3, z * 4.5f, 6);
    for (int k = 0; k < 4; k++) { float Y = y + .92f, h = ph[k]; if (Y > h + .16f) continue; float u = clampf(Y / h, 0, 1), w = pw[k] * (1.25f - .62f * u + .16f * sinf(Y * 7 + k * 2) + .5f * ss(.82f, .95f, u) * (k < 2)); if (Y > h) w *= sqrtf(fmaxf(0, 1 - (Y - h) / .16f));
      float dx = x - px[k] - lean[k] * u + .06f * sinf(Y * 3.3f + k * 1.7f), dz = z - .1f * k, d = sqrtf(dx * dx + dz * dz) + .17f * (n1 - .48f) + .10f * (n2 - .45f), v = ss(w, w * .62f, d); if (v > c) { c = v; tip = u; } }
    float rim = c * (1 - c) * 4, lit = .35f + .65f * ss(-.2f, 1, tip); ADD(e, 1.f, .62f, .30f, rim * 2.4f * lit); ADD(e, .35f, .8f, .7f, rim * .35f); e[3] = c * 26 * (.6f + .8f * n1);
    float s = ss(1.12f, .35f, sqrtf(x * x * .62f + y * y * .5f + z * z)); float X = x + wx * .2f, YY = y + wy * .2f, Z = z + wz * .2f, g = fbm(X * 1.7f + 3, YY * 1.7f, Z * 1.7f, 7) * s * ss(.45f, -.5f, z), hue = fbm(X * 1.5f + 15, YY * 1.5f, Z * 1.5f, 4);
    float q = ss(.35f, .6f, hue); ADD(e, mixf(.20f, .95f, q), mixf(.50f, .58f, q), mixf(.52f, .28f, q), g * (.35f + 1.6f * ridge(X * 2.4f, YY * 2.4f, Z * 2.4f, 6)) * 1.0f * (1 - c));
  } else { /* Eta Carinae: two knobbly lobes of dust lit from between, and a ragged skirt */
    float q = fabsf(y) - .50f, X = x + wx * .07f, Y = y + wy * .07f, Z = z + wz * .07f, rr = sqrtf(X * X + q * q * .74f + Z * Z), n = ridge(X * 4.6f, Y * 4.6f, Z * 4.6f, 7), m = fbm(X * 7, Y * 7, Z * 7, 7), rad = .41f + (n - .4f) * .10f;
    float shell = expf(-powf((rr - rad) / .045f, 2)) * (.10f + 2.6f * n * n) * (1.25f - fabsf(y)) + ss(rad, rad * .3f, rr) * .10f * m; float t = clampf(n * 1.3f, 0, 1);
    ADD(e, mixf(.62f, 1, t), mixf(.24f, .78f, t), mixf(.10f, .52f, t), shell * 2.1f); ADD(e, .55f, .45f, 1.f, shell * .25f);
    float a = atan2f(Z, X), R = sqrtf(X * X + Z * Z), streak = powf(.5f + .5f * noise(a * 11, R * 3, 5), 2.5f), skirt = expf(-fabsf(y) / .022f) * ss(1.0f, .15f, R) * streak * 2; ADD(e, 1.f, .42f, .36f, skirt * .9f);
    e[3] = shell * 2.4f + skirt * 1.2f; ADD(e, 1.f, .86f, .7f, expf(-r * r * 160) * 5);
  }
}

typedef float f4 __attribute__((vector_size(16))); typedef float f8 __attribute__((vector_size(32))); typedef int32_t i8 __attribute__((vector_size(32))); typedef uint8_t b8 __attribute__((vector_size(8)));
static inline f8 pair(uint64_t x) { return __builtin_convertvector((b8)x, f8); }
typedef struct { int id, n, kind, w, h, *next; uint8_t *g; const float *m; float dist, focal, *out; } J;
static void *fill_job(void *p) { J *j = p; int n = j->n; float s = 2 * HALF / n;
  for (int k = 0; k < n; k++) if (k % TH == j->id) for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
    float e[4], X = (x + .5f) * s - HALF, Y = (y + .5f) * s - HALF, Z = (k + .5f) * s - HALF; uint8_t *o = j->g + 4 * (((size_t)k * n + y) * n + x);
    if (X * X + Y * Y + Z * Z > HALF * HALF) { memset(o, 0, 4); continue; } field(j->kind, X, Y, Z, e);
    float fade = ss(HALF, HALF * .86f, sqrtf(X * X + Y * Y + Z * Z)); for (int c = 0; c < 3; c++) o[c] = (uint8_t)clampf(sqrtf(e[c] * fade / 8) * 255 + .5f, 0, 255); o[3] = (uint8_t)clampf(sqrtf(e[3] * fade / 32) * 255 + .5f, 0, 255); }
  return 0; }
static float light_unit, dust_unit; /* what one step of a cell's byte, squared, stands for */
static inline float fade(float x) { return 1 / (1 + x * (1 + x * (.5f + x * (.16666667f + x * (.04166667f + x * .0083f))))); } /* e to the minus x */
/* m: 3×3 turn from camera axes (forward, left, up) to the cube, then the eye in the cube.
 * The picture is walked in tiles, so that neighbouring lines of sight find their cells still in the processor's cache. */
#define TILE 16
#define RIM (HALF * .995f) /* the last cells are empty, and stopping short of them means never reading past the cube */
static void *march_job(void *p) { J *j = p; const int n = j->n, w = j->w, h = j->h; const float s = n / (2 * HALF), *m = j->m; const size_t R = 4 * (size_t)n, P = R * n; int tile;
  const int across = (w + TILE - 1) / TILE, down = (h + TILE - 1) / TILE;
  while ((tile = __atomic_fetch_add(j->next, 1, __ATOMIC_RELAXED)) < across * down) for (int y = tile / across * TILE; y < h && y < (tile / across + 1) * TILE; y++) for (int x = tile % across * TILE; x < w && x < (tile % across + 1) * TILE; x++) {
    float *o = j->out + 4 * ((size_t)y * w + x), a = (w * .5f - x - .5f) / j->focal, b = (h * .5f - y - .5f) / j->focal, dx = m[0] + a * m[3] + b * m[6], dy = m[1] + a * m[4] + b * m[7], dz = m[2] + a * m[5] + b * m[8], l = 1 / sqrtf(dx * dx + dy * dy + dz * dz); dx *= l; dy *= l; dz *= l;
    float ex = m[9], ey = m[10], ez = m[11], B = dx * ex + dy * ey + dz * ez, C = ex * ex + ey * ey + ez * ez - RIM * RIM, D = B * B - C; o[0] = o[1] = o[2] = 0; o[3] = 1; if (D <= 0) continue; D = sqrtf(D);
    float t = -B - D, t1 = -B + D, st = 1.7f / s, T = 1; if (t < 0) t = 0; t += st * hash(x, y, 7);
    f4 col = { 0, 0, 0, 0 }; const float thin = dust_unit * st * 2.2f, X0 = (ex + HALF) * s - .5f, Y0 = (ey + HALF) * s - .5f, Z0 = (ez + HALF) * s - .5f, sx = dx * s, sy = dy * s, sz = dz * s;
    for (; t < t1 && T > .01f; t += 8 * st) { /* eight steps at a time */
      const f8 at = t + st * (f8){ 0, 1, 2, 3, 4, 5, 6, 7 }, X = X0 + sx * at, Y = Y0 + sy * at, Z = Z0 + sz * at; const i8 i = __builtin_convertvector(X, i8), q = __builtin_convertvector(Y, i8), k = __builtin_convertvector(Z, i8), cell = (k * n + q) * n + i;
      const f8 u = X - __builtin_convertvector(i, f8), v = Y - __builtin_convertvector(q, f8), f = Z - __builtin_convertvector(k, f8); const int steps = (int)fminf(8, ceilf((t1 - t) / st));
      for (int z = 0; z < steps; z++) {
        const uint8_t *g = j->g + 4 * (size_t)cell[z]; uint64_t A, E, F, G; memcpy(&A, g, 8); memcpy(&E, g + R, 8); memcpy(&F, g + P, 8); memcpy(&G, g + P + R, 8); if (!(A | E | F | G)) continue;
        f8 c0 = pair(A), c1 = pair(E), c2 = pair(F), c3 = pair(G); c0 += (c1 - c0) * v[z]; c2 += (c3 - c2) * v[z]; c0 += (c2 - c0) * f[z]; /* two cells side by side, four numbers each */
        f4 near = __builtin_shufflevector(c0, c0, 0, 1, 2, 3), far = __builtin_shufflevector(c0, c0, 4, 5, 6, 7), e = near + (far - near) * u[z]; e *= e; col += e * T; T *= fade(e[3] * thin); } }
    for (int z = 0; z < 3; z++) o[z] = col[z] * light_unit * st;
    o[3] = T; }
  return 0; }
static void go(J t, void *(*f)(void *)) { pthread_t h[TH]; J a[TH]; for (int i = 0; i < TH; i++) { a[i] = t; a[i].id = i; pthread_create(&h[i], 0, f, &a[i]); } for (int i = 0; i < TH; i++) pthread_join(h[i], 0); }
void gas_fill(uint8_t *g, int n, int kind) { J t = { .n = n, .kind = kind, .g = g }; go(t, fill_job); }
void gas_march(const uint8_t *g, int n, const float *m, float focal, int w, int h, float *out) { int next = 0; light_unit = 8.f / 65025; dust_unit = 32.f / 65025; J t = { .n = n, .next = &next, .g = (uint8_t *)g, .m = m, .focal = focal, .w = w, .h = h, .out = out }; go(t, march_job); }
/* The sky behind, dimmed by the dust (gas[3]: how much gets through), plus the light of the gas. `half` is added to the sky and emptied. */
typedef struct { float *buf, *half; const float *gas; size_t from, to; float light; } C;
static void *compose_job(void *p) { C *j = p; for (size_t i = j->from; i < j->to; i++) for (int c = 0; c < 3; c++) { size_t k = 3 * i + c;
    j->buf[k] = (j->buf[k] + j->half[k]) * clampf(j->gas[4 * i + 3], 0, 1) + fmaxf(j->gas[4 * i + c], 0) * j->light; j->half[k] = 0; } return 0; }
void gas_compose(float *buf, float *half, const float *gas, int w, int h, float light) { pthread_t t[TH]; C a[TH]; size_t n = (size_t)w * h;
  for (int i = 0; i < TH; i++) { a[i] = (C){ buf, half, gas, n * i / TH, n * (i + 1) / TH, light }; pthread_create(&t[i], 0, compose_job, &a[i]); } for (int i = 0; i < TH; i++) pthread_join(t[i], 0); }
