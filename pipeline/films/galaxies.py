"""4K pictures and turning videos of the site's galaxies, each built from millions of stars with dust between them.

    python galaxies.py OUT_FOLDER [m51 ...] [--still SECONDS] [--width 3840]

These are models, not data: the arms, bars, dust and tilt follow the same numbers as the 3D models on the site
(web/src/data/objects.ts), so a galaxy keeps its shape, with a few hundred times more in it.
"""
from __future__ import annotations

import argparse
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

import films
from films import Canvas, f32, ptr

SECONDS, FPS = 12, 30
OLD, WARM, YOUNG, PINK = np.array([1.0, 0.72, 0.42]), np.array([1.0, 0.84, 0.66]), np.array([0.30, 0.52, 1.0]), np.array([1.0, 0.24, 0.42])
# arms, winding, bulge, dust · bar, dust ring (radius, strength), blueness · radius and tilt · camera distance and pitch, as in objects.ts
GALAXIES = {
    "m31": dict(name="Andromeda Galaxy", arms=2, wind=1.9, bulge=0.13, dust=1.5, bar=0, ring=(0.52, 1.1), blue=0.35, radius=16, tilt=13, dist=46, pitch=8, fill=0.6),
    "milkyway": dict(name="The Milky Way", arms=4, wind=2.3, bulge=0.09, dust=1.2, bar=0.30, ring=None, blue=0.5, radius=14, tilt=0, dist=33, pitch=46, fill=0.45),
    "m51": dict(name="Whirlpool Galaxy", arms=2, wind=2.6, bulge=0.075, dust=1.6, bar=0, ring=None, blue=0.75, radius=13, tilt=70, dist=33, pitch=20, fill=0.30, friend=((9.4, -2, 6.6), 1.0)),
    "m104": dict(name="Sombrero Galaxy", arms=2, wind=1.2, bulge=0.20, dust=0.5, bar=0, ring=(0.62, 4.5), blue=0.12, radius=14, tilt=7, dist=34, pitch=4, fill=1.0, halo=0.42),
    "lmc": dict(name="Large Magellanic Cloud", arms=1, wind=0.9, bulge=0.0, dust=0.5, bar=0.42, ring=None, blue=0.6, radius=12, tilt=55, dist=30, pitch=30, fill=0.8, ragged=1.0, nursery=(4.5, 0, 3)),
}


def cloudy(n: int, seed: int, power=1.7) -> np.ndarray:
    """A square of cloud-like noise between 0 and 1 that repeats at its edges."""
    r = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]) * n
    f[0, 0] = 1
    a = np.fft.irfft2(np.fft.rfft2(r.normal(size=(n, n))) / f ** power, (n, n))
    order = np.argsort(np.argsort(a.ravel()[::7])); rank = np.interp(a.ravel(), np.sort(a.ravel()[::7]), np.linspace(0, 1, len(order)))
    return rank.reshape(n, n).astype(np.float32)


GLOBULARS = {
    "m13": dict(name="Great Hercules Cluster", stars=300_000, core=0.055, stretch=0.96, dist=2.9, light=1.0, blue=0.05),
    "omegacen": dict(name="Omega Centauri", stars=700_000, core=0.10, stretch=0.88, dist=2.9, light=0.55, blue=0.07),
}


class Globular:
    """A ball of old stars, crowded in the middle: a King-like profile, with red giants, blue stragglers and a sea of faint ones."""

    def __init__(self, key):
        g = self.g = GLOBULARS[key]; r = np.random.default_rng(sum(map(ord, key))); n = g["stars"]
        # the share of stars inside each distance, for density (1 + r²/a²)^-1.5 cut off smoothly at the edge
        q = np.linspace(0, 1.25, 4000); rho = (1 + (q / g["core"]) ** 2) ** -1.42 * np.clip(1 - q / 1.25, 0, 1) ** 1.5; cum = np.cumsum(rho * q * q); d = np.interp(r.random(n), cum / cum[-1], q)
        u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; self.p = f32(u * d[:, None] * [1, g["stretch"], 1])
        kind = r.random(n); c = np.tile([1.0, 0.86, 0.68], (n, 1)) * (0.92 + 0.08 * r.random((n, 1))); a = 0.10 + 0.25 * r.random(n) ** 3
        giant = kind < 0.030; c[giant] = [1.0, 0.60, 0.30]; a[giant] = 2.0 + 5 * r.random(giant.sum()) ** 3
        hot = (kind > 0.030) & (kind < 0.030 + g["blue"]); c[hot] = [0.55, 0.72, 1.0]; a[hot] = 0.7 + 1.1 * r.random(hot.sum())
        self.c, self.a = f32(c), f32(a)
        n = 1500; u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; self.bg, self.bga = f32(u * 60), f32(6 * r.pareto(1.3, n).clip(0.05, 30)); self.bgc = f32(np.where(r.random(n)[:, None] < 0.5, [1, 0.86, 0.7], [0.75, 0.86, 1]))

    def draw(self, c: Canvas, yaw: float):
        g = self.g; p = math.radians(10); d = g["dist"]; eye = d * np.array([math.cos(p) * math.sin(yaw), math.sin(p), math.cos(p) * math.cos(yaw)]); fov = 2 * math.degrees(math.atan(math.tan(math.radians(20)) * 16 / 9))
        c.clear(); c.lens(self.bg, self.bgc, self.bga, eye, (0, 0, 0), up=(0, 1, 0), fov=fov, gain=0.3 * c.k ** 2, power=0.6, size=1.3, dim=0)
        c.lens(self.p, self.c, self.a, eye, (0, 0, 0), up=(0, 1, 0), fov=fov, gain=26 * g["light"] * (0.3 + 0.7 * c.k), power=0.62, size=1.0, dim=0.05)
        return c.develop(0.7, 0.20, 1.6)


class Galaxy:
    N = 1024
    def __init__(self, key: str, stars=3_000_000):
        g = self.g = GALAXIES[key]; r = np.random.default_rng(sum(map(ord, key)))
        self.big, self.fine, self.veins = cloudy(self.N, 1 + r.integers(99), 1.9), cloudy(self.N, 2 + r.integers(99), 1.25), cloudy(self.N, 3 + r.integers(99), 1.6)
        pos, col, amp = [], [], []
        def put(p, c, a): pos.append(p); col.append(np.broadcast_to(c, (len(p), 3)) if np.ndim(c) == 1 else c); amp.append(a)
        # the disc: old stars nearly smooth, young ones along the arms
        for share, young in ((0.42, 0), (0.30, 1)):
            n = int(stars * share); R, th = self.disc(r, n, young)
            y = r.normal(size=n) * (0.016 if young else 0.030) * (1 + 0.6 * R)
            p = np.stack([R * np.cos(th), y, R * np.sin(th)], 1)
            mix = r.random(n)[:, None]
            c = (YOUNG * mix + np.array([0.70, 0.82, 1.0]) * (1 - mix)) if young else ((OLD * 0.5 + WARM * 0.5) * mix + WARM * (1 - mix))
            if young: c = c * g["blue"] + WARM * (1 - g["blue"])
            put(p, c, (0.35 + 1.6 * r.random(n) ** 6) * (1.7 if young else 0.5))
        # clusters of new stars and pink clouds of gas round them
        nc = int(700 * (0.4 + g["blue"])); R, th = self.disc(r, nc, 1); per = 260
        big = np.repeat(0.3 + r.pareto(1.8, nc).clip(0, 5), per); at = np.repeat(np.stack([R * np.cos(th), 0 * R, R * np.sin(th)], 1), per, 0)
        q = r.normal(size=(nc * per, 3)) * (0.0035 * (1 + 0.5 * big))[:, None] * [1, 0.6, 1]
        pink = np.repeat(r.random(nc) < 0.45, per)
        put(at + q * np.where(pink, 1.5, 1)[:, None], np.where(pink[:, None], PINK, YOUNG), (0.5 + 1.5 * r.random(nc * per) ** 4) * np.where(pink, 1.1, 1.0) * (0.35 + g["blue"]))
        if g["bulge"]:
            n = int(stars * 0.17); b = g["bulge"]; d = b * r.gamma(2.0, 0.62, n); d = np.where(d < 1.0, d, b)
            u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
            put(u * d[:, None] * [1, 0.72, 1], OLD * 0.75 + WARM * 0.25, 0.8 + r.random(n) * 0.7)
        if g.get("halo"):
            n = int(stars * 0.30); d = g["halo"] * r.gamma(2.2, 0.36, n); u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
            put(u * d[:, None] * [1, 0.62, 1], WARM, 0.35 + 0.4 * r.random(n))
        if g["bar"]:
            n = int(stars * 0.10); q = r.normal(size=(n, 3)) * [g["bar"] * 0.42, 0.035, g["bar"] * 0.13]
            put(q, OLD * 0.6 + WARM * 0.4, 0.5 + 0.5 * r.random(n))
        p, c, a = np.concatenate(pos), np.concatenate(col), np.concatenate(amp)
        self.flat, self.y = p[:, [0, 2]].astype(np.float32), p[:, 1].astype(np.float32)
        p = p * g["radius"]; t = math.radians(g["tilt"]); C, S = math.cos(t), math.sin(t)
        self.turn = np.array([[1, 0, 0], [0, C, -S], [0, S, C]])
        p = p @ self.turn.T
        self.in_disc = len(p)
        extra = []
        if g.get("friend"):  # a small round companion, off the disc, untouched by its dust
            (at, size), n = g["friend"], 330_000; d = size * r.gamma(1.7, 0.55, n); u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
            extra.append((u * d[:, None] + at, np.broadcast_to(OLD * 0.5 + WARM * 0.5, (n, 3)), 0.7 + 0.5 * r.random(n)))
        if g.get("nursery"):  # the Tarantula
            n = 60_000; s = r.normal(size=(n, 3)) * (0.16 + 0.75 * r.random(n)[:, None] ** 2)
            extra.append((s + np.array(g["nursery"]) @ self.turn.T, np.where(r.random(n)[:, None] < 0.75, PINK, YOUNG), 0.30 + 0.5 * r.random(n)))
        for P, K, A in extra: p, c, a = np.concatenate([p, P]), np.concatenate([c, K]), np.concatenate([a, A])
        self.p, self.c, self.a = f32(p), f32(c), f32(a)
        # the stars of our own galaxy, in front of and behind it
        n = 1500; u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
        self.bg, self.bgc, self.bga = f32(u * 90), f32(np.where(r.random(n)[:, None] < 0.5, [1, 0.86, 0.7], [0.75, 0.86, 1])), f32(6 * r.pareto(1.3, n).clip(0.05, 30))
        self.sheet, self.red = self.dust(), np.array([0.62, 0.95, 1.45], np.float32)

    def map(self, m, x, z, scale=1.0):
        i = ((x * scale * 0.42 + 0.5) * self.N).astype(np.int32) % self.N; j = ((z * scale * 0.42 + 0.5) * self.N).astype(np.int32) % self.N
        return m[i, j]

    def phase(self, R, th):
        """How far round from the ridge of an arm a place is. The arms are bent a little by large eddies."""
        g = self.g; x, z = R * np.cos(th), R * np.sin(th)
        return g["arms"] * (th - g["wind"] * np.log(np.maximum(R, g["bar"] * 0.8 + 0.04) / 0.1)) + (self.map(self.big, x, z) - 0.5) * (1.3 + 3.0 * g.get("ragged", 0))

    def disc(self, r, n, young):
        Rs, Ts, have = [], [], 0; g = self.g
        while have < n:
            m = n * 2; R = r.gamma(2.0, 0.21 if not young else 0.235, m); th = r.random(m) * 2 * math.pi
            keep = (R < 1.0 + 0.25 * r.random(m) ** 2) & (R > 0.015) & (r.random(m) < (1 if not young else np.clip((R - max(0.07, g["bar"] * (0.55 if not g.get("ragged") else 0.1))) / 0.14, 0, 1))) & (r.random(m) < np.clip((1.3 - R) / 0.6, 0, 1)); R, th = R[keep], th[keep]
            arm = (0.5 + 0.5 * np.cos(self.phase(R, th))) ** (5 if young else 2); x, z = R * np.cos(th), R * np.sin(th)
            floc = self.map(self.fine, x, z, 2.0)
            w = (0.05 + 0.95 * arm) * (0.05 + 1.3 * floc ** 2.2) if young else (g["fill"] + (1 - g["fill"]) * arm) * (0.75 + 0.25 * floc)
            keep = r.random(len(R)) < w; Rs.append(R[keep]); Ts.append(th[keep]); have += keep.sum()
        return np.concatenate(Rs)[:n], np.concatenate(Ts)[:n]

    SPAN, M = 1.3, 2600
    def dust(self):
        """A map of the disc seen from above: how much light the dust at each place takes away (as optical depth)."""
        g = self.g; q = np.linspace(-self.SPAN, self.SPAN, self.M, dtype=np.float32); x, z = np.meshgrid(q, q, indexing="ij"); R, th = np.hypot(x, z), np.arctan2(z, x)
        lane = (0.5 + 0.5 * np.cos(self.phase(R, th) + 0.62)) ** 7
        veins = np.abs(self.map(self.veins, x, z, 1.6) - 0.5) * 2; web = np.clip(1 - veins * 5.0, 0, 1) ** 1.5; thick = self.map(self.fine, x, z, 1.4)
        t = g["dust"] * np.exp(-R / 0.5) * (2.6 * lane * (0.25 + 1.5 * thick ** 1.5) + 1.1 * web * (0.35 + lane)) * np.clip((R - 0.05 - 0.6 * g["bar"]) / 0.14, 0, 1)
        if g["ring"]:
            at, much = g["ring"]; t += much * np.exp(-((R - at) / 0.075) ** 2) * (0.35 + 1.3 * thick)
        return (t * np.clip((1.2 - R) / 0.2, 0, 1)).astype(np.float32)

    def shade(self, eye):
        """What is left of each star's light. The line from star to eye is followed to where it meets the sheet of dust."""
        E = (eye @ self.turn / self.g["radius"]).astype(np.float32); up = math.copysign(1.0, float(E[1])); y = self.y * up
        s = -y / np.where(np.abs(abs(float(E[1])) - y) < 1e-6, 1e-6, abs(float(E[1])) - y); s = np.clip(s, 0, 1)  # 0: on our side already
        px, pz = self.flat[:, 0] + s * (E[0] - self.flat[:, 0]), self.flat[:, 1] + s * (E[2] - self.flat[:, 1])
        k = (self.M - 1) / (2 * self.SPAN)
        i, j = ((px + self.SPAN) * k).astype(np.int32).clip(0, self.M - 1), ((pz + self.SPAN) * k).astype(np.int32).clip(0, self.M - 1)
        slant = np.sqrt((E[0] - px) ** 2 + float(E[1]) ** 2 + (E[2] - pz) ** 2) / abs(float(E[1]))
        return self.sheet[i, j] * 0.5 * (1 - np.tanh(y / 0.010)) * np.minimum(slant, 9)

    def draw(self, c: Canvas, yaw: float):
        g = self.g; p = math.radians(g["pitch"]); d = g["dist"]
        eye = d * np.array([math.cos(p) * math.sin(yaw), math.sin(p), math.cos(p) * math.cos(yaw)])
        col = self.c.copy(); col[:self.in_disc] *= np.exp(-self.shade(eye)[:, None] * self.red)
        c.clear()
        k = c.k ** 2 * 0.12
        c.lens(self.bg, self.bgc, self.bga, eye * 0.05, (0, 0, 0), up=(0, 1, 0), fov=2 * math.degrees(math.atan(math.tan(math.radians(20)) * 16 / 9)), gain=0.3 * c.k ** 2, power=0.6, size=1.3, dim=0)
        c.lens(self.p, col, self.a, eye, (0, 0, 0), up=(0, 1, 0), fov=2 * math.degrees(math.atan(math.tan(math.radians(20)) * 16 / 9)), gain=k * g.get("light", 1), power=0.8, size=0.72, dim=0)
        return c.develop(1.0, 0.28, 1.8)


def label(c, name):
    c.text(150, 1988, name, 68, "title", (236, 243, 247)); c.text(3690, 1988, "Starloom · 3D model", 40, "mono", (143, 165, 179), 1, "rs")


def encoder(path: Path, w, h):
    return subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709",
                             "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                             "-preset", "medium", "-crf", "20", "-maxrate", "16M", "-bufsize", "32M", str(path)], stdin=subprocess.PIPE)


def main():
    a = argparse.ArgumentParser(); a.add_argument("out", type=Path); a.add_argument("which", nargs="*", default=[*GALAXIES, *GLOBULARS]); a.add_argument("--still", type=float); a.add_argument("--width", type=int, default=3840)
    o = a.parse_args(); w, h = o.width, o.width * 9 // 16; lib = films.library(); o.out.mkdir(parents=True, exist_ok=True)
    for key in o.which:
        g = Globular(key) if key in GLOBULARS else Galaxy(key); c = Canvas(lib, w, h)
        if o.still is not None:
            g.draw(c, 0.6 + 2 * math.pi * o.still / SECONDS); label(c, g.g["name"]); Image.fromarray(c.out).save(o.out / f"{key}.png"); continue
        pipe = encoder(o.out / f"{key}-4k.mp4", w, h)
        for i in range(SECONDS * FPS):
            g.draw(c, 0.6 + 2 * math.pi * i / (SECONDS * FPS)); label(c, g.g["name"]); pipe.stdin.write(c.out.data)
        pipe.stdin.close(); print(key, pipe.wait(), flush=True)


if __name__ == "__main__":
    main()
