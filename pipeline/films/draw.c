/* The slow half of the films: moves the stars and adds up their light. Called from films.py.
 * Build: gcc -O3 -march=native -ffast-math -fno-finite-math-only -shared -fPIC -o draw.so draw.c -lm -lpthread */
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define THREADS 2

typedef struct { int W, H; float *buf[THREADS]; float *small[2], *tmp; } Film;

Film *film_new(int W, int H) {
  Film *f = calloc(1, sizeof *f); f->W = W; f->H = H;
  for (int i = 0; i < THREADS; i++) f->buf[i] = calloc((size_t)W * H * 3, 4);
  for (int i = 0; i < 2; i++) f->small[i] = calloc((size_t)(W / 4) * (H / 4) * 3, 4);
  f->tmp = calloc((size_t)(W / 4) * (H / 4) * 3, 4);
  return f;
}
void film_clear(Film *f) { for (int i = 0; i < THREADS; i++) memset(f->buf[i], 0, (size_t)f->W * f->H * 12); }

/* one star: a small round spot whose light adds up to `a`; s is its radius in pixels */
static inline void spot(float *b, int W, int H, float x, float y, float s, const float *c, float a) {
  int r = s < 0.75f ? 1 : (int)(s * 2.3f + 0.5f); if (r > 24) r = 24;
  if (!(x > r + 1 && y > r + 1 && x < W - r - 2 && y < H - r - 2)) return;
  int ix = (int)floorf(x + 0.5f), iy = (int)floorf(y + 0.5f);
  float k = 1.f / (2 * s * s), gx[49], gy[49], sx = 0, sy = 0;
  for (int i = -r; i <= r; i++) { float dx = ix + i - x, dy = iy + i - y; sx += gx[i + r] = expf(-dx * dx * k); sy += gy[i + r] = expf(-dy * dy * k); }
  a /= sx * sy;
  for (int j = -r; j <= r; j++) {
    float *p = b + ((size_t)(iy + j) * W + ix - r) * 3, w = a * gy[j + r];
    for (int i = 0; i <= 2 * r; i++, p += 3) { float v = w * gx[i]; p[0] += v * c[0]; p[1] += v * c[1]; p[2] += v * c[2]; }
  }
}

typedef struct {
  Film *f; int id; long n; const float *p, *v, *c, *a; float t, gain, power, size; const float *m; int kind; float x0, y0, R, focal, dim; float *xy;
} Job;

static inline int project(const Job *j, const float *P, float *x, float *y, float *q, float *depth) {
  float u = j->m[0] * P[0] + j->m[1] * P[1] + j->m[2] * P[2] + j->m[9], v = j->m[3] * P[0] + j->m[4] * P[1] + j->m[5] * P[2] + j->m[10], w = j->m[6] * P[0] + j->m[7] * P[1] + j->m[8] * P[2] + j->m[11];
  float d2 = u * u + v * v + w * w; *q = d2; *depth = u;
  if (j->kind == 0) { /* the whole sky (Hammer), centre along +u, left along +v, up along +w */
    float d = 1.f / sqrtf(d2 + 1e-30f), sb = w * d, cb = sqrtf(1 - sb * sb < 0 ? 0 : 1 - sb * sb), h = 1.f / sqrtf(u * u + v * v + 1e-30f);
    float cl = u * h, ch = sqrtf((1 + cl) * 0.5f), sh = (v > 0 ? 1 : -1) * sqrtf((1 - cl) * 0.5f), z = 1.f / sqrtf(1 + cb * ch + 1e-6f);
*x = j->x0 - 2 * j->R * cb * sh * z; *y = j->y0 - j->R * sb * z; return 1;
  }
  if (u <= 1e-6f) return 0;
  *x = j->x0 - v / u * j->focal; *y = j->y0 - w / u * j->focal; return 1;
}

static void *stars_job(void *arg) {
  Job *j = arg; float *b = j->f->buf[j->id]; int W = j->f->W, H = j->f->H;
  long a = j->n * j->id / THREADS, e = j->n * (j->id + 1) / THREADS;
  for (long i = a; i < e; i++) {
    float P[3], x, y, q, w; for (int k = 0; k < 3; k++) P[k] = j->p[3 * i + k] + (j->v ? j->v[3 * i + k] * j->t : 0);
    if (!project(j, P, &x, &y, &q, &w)) continue;
    if (!(x > 0 && x < W && y > 0 && y < H)) continue;
    /* a[i] is the light at distance 1; power < 1 keeps bright stars from burning out */
    float L = j->a[i] * j->gain / (j->dim > 0 ? q + j->dim : 1.f), A = L > 1 ? powf(L, j->power) : L;
    if (A < 1e-4f) continue;
    float s = j->size * (L > 1 ? fminf(1.f + 0.16f * log2f(L), 4.5f) : 1.f);
    spot(b, W, H, x, y, s, j->c + 3 * i, A);
  }
  return 0;
}
static void run(Job *t, void *(*fn)(void *)) {
  pthread_t th[THREADS]; Job js[THREADS];
  for (int i = 0; i < THREADS; i++) { js[i] = *t; js[i].id = i; pthread_create(&th[i], 0, fn, &js[i]); }
  for (int i = 0; i < THREADS; i++) pthread_join(th[i], 0);
}
/* p + v·t, seen through m (a 3×3 turn and a shift). kind 0: whole sky, 1: through a lens. dim > 0: fainter with distance squared. */
void film_stars(Film *f, long n, const float *p, const float *v, const float *c, const float *a, float t, const float *m, int kind, float x0, float y0, float R, float focal, float gain, float power, float size, float dim) {
  Job j = { f, 0, n, p, v, c, a, t, gain, power, size, m, kind, x0, y0, R, focal, dim, 0 }; run(&j, stars_job);
}

/* the path of each star between two times, drawn as a soft line on the whole sky */
void film_trails(Film *f, long n, const float *p, const float *v, const float *c, const float *a, float t0, float t1, const float *m, float x0, float y0, float R, float gain) {
  Job j = { .f = f, .m = m, .kind = 0, .x0 = x0, .y0 = y0, .R = R };
  for (long i = 0; i < n; i++) {
    float P[3], xa, ya, xb, yb, qa, qb, w;
    for (int k = 0; k < 3; k++) P[k] = p[3 * i + k] + v[3 * i + k] * t0;
    project(&j, P, &xa, &ya, &qa, &w);
    for (int k = 0; k < 3; k++) P[k] = p[3 * i + k] + v[3 * i + k] * t1;
    project(&j, P, &xb, &yb, &qb, &w);
    float d = hypotf(xb - xa, yb - ya); if (d > R * 0.5f) continue; /* over the edge of the map */
    float A = a[i] * gain / sqrtf(qb); if (A > 1.2f) A = 1.2f;
    int s = (int)(d / 0.8f) + 1; float per = d / s;
    for (int k = 0; k < s; k++) { float g = (k + 0.5f) / s; spot(f->buf[0], f->W, f->H, xa + (xb - xa) * g, ya + (yb - ya) * g, 0.75f, c + 3 * i, A * per); }
  }
}

void film_fade(Film *f, float k) { size_t n = (size_t)f->W * f->H * 3; for (size_t i = 0; i < n; i++) f->buf[0][i] *= k; }

static void blur(float *s, float *t, int w, int h, int r) { /* three box blurs, close to a Gaussian */
  float k = 1.f / (2 * r + 1);
  for (int pass = 0; pass < 3; pass++) {
    for (int y = 0; y < h; y++) for (int c = 0; c < 3; c++) {
      float *a = s + (size_t)y * w * 3 + c, *b = t + (size_t)y * w * 3 + c, q = 0;
      for (int x = -r; x <= r; x++) q += a[3 * (x < 0 ? 0 : x)];
      for (int x = 0; x < w; x++) { b[3 * x] = q * k; int i = x + r + 1, o = x - r; q += a[3 * (i >= w ? w - 1 : i)] - a[3 * (o < 0 ? 0 : o)]; }
    }
    float *q = calloc(w * 3, 4);
    for (int y = -r; y <= r; y++) { float *a = t + (size_t)(y < 0 ? 0 : y) * w * 3; for (int x = 0; x < w * 3; x++) q[x] += a[x]; }
    for (int y = 0; y < h; y++) {
      float *b = s + (size_t)y * w * 3; for (int x = 0; x < w * 3; x++) b[x] = q[x] * k;
      int i = y + r + 1, o = y - r; float *A = t + (size_t)(i >= h ? h - 1 : i) * w * 3, *B = t + (size_t)(o < 0 ? 0 : o) * w * 3;
      for (int x = 0; x < w * 3; x++) q[x] += A[x] - B[x];
    }
    free(q);
  }
}

typedef struct { Film *f; Film *under; float uk, expo, glow, sat; uint8_t *out; int id, n; } Tone;
static void *merge_job(void *arg) {
  Tone *t = arg; Film *f = t->f; int W = f->W, H = f->H, w = W / 4;
  for (int y = H / 4 * t->id / THREADS; y < H / 4 * (t->id + 1) / THREADS; y++) {
    float *d = f->small[0] + (size_t)y * w * 3; memset(d, 0, w * 12);
    for (int r = 0; r < 4; r++) {
      float *a = f->buf[0] + (size_t)(y * 4 + r) * W * 3; const float *u = t->under ? t->under->buf[0] + (size_t)(y * 4 + r) * W * 3 : 0;
      for (int k = 1; k < THREADS; k++) { float *b = f->buf[k] + (size_t)(y * 4 + r) * W * 3; for (int x = 0; x < W * 3; x++) { a[x] += b[x]; b[x] = 0; } }
      for (int x = 0; x < w; x++) for (int q = 0; q < 4; q++) for (int c = 0; c < 3; c++) d[3 * x + c] += (a[3 * (4 * x + q) + c] + (u ? u[3 * (4 * x + q) + c] * t->uk : 0)) * (1.f / 16);
      for (int x = 0; x < w; x++) { /* very bright places glow, but don't flood the picture */
        float m = fmaxf(d[3 * x], fmaxf(d[3 * x + 1], d[3 * x + 2])) * t->expo; if (m > 0.6f) { float q = (0.6f + 0.35f * log1pf((m - 0.6f) / 0.35f)) / m; if (q * m > 2.f) q = 2.f / m; d[3 * x] *= q; d[3 * x + 1] *= q; d[3 * x + 2] *= q; }
      }
    }
  }
  return 0;
}
static void *blur_job(void *arg) {
  Tone *t = arg; Film *f = t->f; int w = f->W / 4, h = f->H / 4; float *tmp = malloc((size_t)w * h * 12);
  if (t->id == 0) blur(f->small[0], tmp, w, h, w / 320 + 1); else blur(f->small[1], tmp, w, h, w / 48);
  free(tmp); return 0;
}
static void *tone_job(void *arg) {
  Tone *t = arg; Film *f = t->f; int W = f->W, H = f->H, w = W / 4, h = H / 4; static float lut[4097]; 
  if (t->id == 0 && lut[4096] == 0) for (int i = 0; i <= 4096; i++) lut[i] = powf(i / 4096.f, 1 / 2.2f);
  for (int y = H * t->id / THREADS; y < H * (t->id + 1) / THREADS; y++) {
    const float *a = f->buf[0] + (size_t)y * W * 3, *u = t->under ? t->under->buf[0] + (size_t)y * W * 3 : 0; uint8_t *o = t->out + (size_t)y * W * 3;
    float fy = (y - 1.5f) / 4; int y0 = (int)floorf(fy); float ty = fy - y0; int y1 = y0 + 1; if (y0 < 0) y0 = 0; if (y1 >= h) y1 = h - 1;
    for (int x = 0; x < W; x++) {
      float fx = (x - 1.5f) / 4; int x0 = (int)floorf(fx); float tx = fx - x0; int x1 = x0 + 1; if (x0 < 0) x0 = 0; if (x1 >= w) x1 = w - 1;
      float c[3];
      for (int k = 0; k < 3; k++) {
        float g = 0;
        for (int l = 0; l < 2; l++) { const float *s = f->small[l]; float top = s[((size_t)y0 * w + x0) * 3 + k] * (1 - tx) + s[((size_t)y0 * w + x1) * 3 + k] * tx, bot = s[((size_t)y1 * w + x0) * 3 + k] * (1 - tx) + s[((size_t)y1 * w + x1) * 3 + k] * tx; g += (top * (1 - ty) + bot * ty) * (l ? 0.6f : 1.f); }
        c[k] = (a[3 * x + k] + (u ? u[3 * x + k] * t->uk : 0) + g * t->glow) * t->expo;
      }
      /* colour first, then a soft shoulder on the brightness, so crowded places turn bright and not white */
      float L = 0.3f * c[0] + 0.55f * c[1] + 0.15f * c[2], M = powf(asinhf(L * 3.f) * 0.46f, 1.25f), K = L > 1e-9f ? M / L : 0;
      float dither = ((((x * 13 + y * 7) ^ (x * y)) & 63) / 64.f - 0.5f) * 0.9f;
      for (int k = 0; k < 3; k++) { float v = (L + (c[k] - L) * t->sat) * K; if (k == 0) v += 0.0002f; else if (k == 1) v += 0.0004f; else v += 0.0009f; v = v < 0 ? 0 : v > 1 ? 1 : v; float z = lut[(int)(v * 4096)] * 255 + (v > 0.004f ? dither : 0); o[3 * x + k] = z < 0 ? 0 : z > 255 ? 255 : (uint8_t)(z + 0.5f); }
    }
  }
  return 0;
}
static void spread(Tone t, void *(*fn)(void *)) { pthread_t th[THREADS]; Tone js[THREADS]; for (int i = 0; i < THREADS; i++) { js[i] = t; js[i].id = i; pthread_create(&th[i], 0, fn, &js[i]); } for (int i = 0; i < THREADS; i++) pthread_join(th[i], 0); }
/* light to picture (RGB bytes); `under` is a second film added below this one */
void film_tone(Film *f, Film *under, float uk, float expo, float glow, float sat, uint8_t *out) {
  Tone t = { f, under, uk, expo, glow, sat, out, 0, 0 };
  spread(t, merge_job); memcpy(f->small[1], f->small[0], (size_t)(f->W / 4) * (f->H / 4) * 12); spread(t, blur_job);
  static int once; if (!once) { t.id = 0; int H = f->H; f->H = 0; tone_job(&t); f->H = H; once = 1; }
  spread(t, tone_job);
}

/* ---- orbits in the Milky Way: a bulge, a disc and a dark halo that don't change (kpc, km/s, 1 time = 0.9778 Gyr) ---- */
typedef struct { long a, b; float *p, *v; int steps; double dt; const double *g; } Orb;
static inline void pull(const double *g, double x, double y, double z, double *ax, double *ay, double *az) {
  double R2 = x * x + y * y, r2 = R2 + z * z + 1e-6, r = sqrt(r2);
  double kb = g[0] / (r * (r + g[1]) * (r + g[1]));                                             /* bulge (Hernquist) */
  double zb = sqrt(z * z + g[4] * g[4]), s = g[3] + zb, D = R2 + s * s, kd = g[2] / (D * sqrt(D)); /* disc (Miyamoto–Nagai) */
  double kh = g[5] * (log(1 + r / g[6]) - r / (r + g[6])) / (r2 * r);                            /* halo (NFW) */
  *ax = -(kb + kd + kh) * x; *ay = -(kb + kd + kh) * y; *az = -(kb + kh) * z - kd * z * s / zb;
}
static void *orb_job(void *arg) {
  Orb *o = arg;
  for (long i = o->a; i < o->b; i++) {
    double x = o->p[3 * i], y = o->p[3 * i + 1], z = o->p[3 * i + 2], u = o->v[3 * i], v = o->v[3 * i + 1], w = o->v[3 * i + 2], ax, ay, az, h = o->dt / 2;
    for (int s = 0; s < o->steps; s++) { pull(o->g, x, y, z, &ax, &ay, &az); u += ax * h; v += ay * h; w += az * h; x += u * o->dt; y += v * o->dt; z += w * o->dt; pull(o->g, x, y, z, &ax, &ay, &az); u += ax * h; v += ay * h; w += az * h; }
    o->p[3 * i] = x; o->p[3 * i + 1] = y; o->p[3 * i + 2] = z; o->v[3 * i] = u; o->v[3 * i + 1] = v; o->v[3 * i + 2] = w;
  }
  return 0;
}
void orbits(long n, float *p, float *v, int steps, double dt, const double *g) {
  pthread_t th[THREADS]; Orb o[THREADS];
  for (int i = 0; i < THREADS; i++) { o[i] = (Orb){ n * i / THREADS, n * (i + 1) / THREADS, p, v, steps, dt, g }; pthread_create(&th[i], 0, orb_job, &o[i]); }
  for (int i = 0; i < THREADS; i++) pthread_join(th[i], 0);
}

/* ---- two galaxies meeting: the same method and numbers as web/src/sim/collision.ts, with far more stars ---- */
typedef struct { long a, b; float *x, *v; const double *path; int steps; double dt, m0, m1, soft; } Col;
static void *col_job(void *arg) {
  Col *c = arg; double e2 = c->soft * c->soft;
  for (long i = c->a; i < c->b; i++) {
    double x[3], v[3]; for (int k = 0; k < 3; k++) { x[k] = c->x[3 * i + k]; v[k] = c->v[3 * i + k]; }
    for (int s = 0; s <= c->steps; s++) {
      const double *q = c->path + 6 * s; double d0[3], d1[3], r0 = e2, r1 = e2;
      for (int k = 0; k < 3; k++) { d0[k] = q[k] - x[k]; d1[k] = q[3 + k] - x[k]; r0 += d0[k] * d0[k]; r1 += d1[k] * d1[k]; }
      double k0 = c->m0 / (r0 * sqrt(r0)), k1 = c->m1 / (r1 * sqrt(r1)), h = (s == 0 || s == c->steps) ? c->dt / 2 : c->dt;
      for (int k = 0; k < 3; k++) { v[k] += (d0[k] * k0 + d1[k] * k1) * h; if (s < c->steps) x[k] += v[k] * c->dt; }
    }
    for (int k = 0; k < 3; k++) { c->x[3 * i + k] = x[k]; c->v[3 * i + k] = v[k]; }
  }
  return 0;
}
void collide(long n, float *x, float *v, const double *path, int steps, double dt, double m0, double m1, double soft) {
  pthread_t th[THREADS]; Col c[THREADS];
  for (int i = 0; i < THREADS; i++) { c[i] = (Col){ n * i / THREADS, n * (i + 1) / THREADS, x, v, path, steps, dt, m0, m1, soft }; pthread_create(&th[i], 0, col_job, &c[i]); }
  for (int i = 0; i < THREADS; i++) pthread_join(th[i], 0);
}
