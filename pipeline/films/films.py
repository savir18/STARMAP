"""Makes Starloom's films from the star data: 4K and 1080p MP4 files, and a picture for each.

    python films.py DATA_FOLDER OUT_FOLDER [film ...] [--still SECONDS] [--width 3840]

DATA_FOLDER is a copy of the `site-data` branch. Needs gcc, ffmpeg, numpy, Pillow, fonttools and brotli.
See docs/films.md for what each film shows and how much of it is measured.
"""
from __future__ import annotations

import argparse
import ctypes
import json
import math
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
FPS = 30
KMS_TO_PC_YR = 1.0227121650537077e-6
LY = 3.261563777
COLUMNS = [("id", "<i8"), ("ra", "<f8"), ("dec", "<f8"), ("g", "<f4"), ("bp_rp", "<f4"), ("plx", "<f4"), ("poe", "<f4"),
           ("pmra", "<f4"), ("pmdec", "<f4"), ("rv", "<f4"), ("rgb", "<u4"), ("hip", "<i4"), ("flags", "u1")]
# turns equatorial (ICRS) directions into galactic ones: x to the galaxy's centre, y the way it turns, z north
TO_GALACTIC = np.array([[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
                        [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
                        [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]])


# ---------------------------------------------------------------- stars

def read_file(path: Path) -> dict[str, np.ndarray]:
    raw = path.read_bytes()
    n, at, out = len(raw) // sum(np.dtype(t).itemsize for _, t in COLUMNS), 0, {}
    for name, kind in COLUMNS:
        out[name] = np.frombuffer(raw, kind, n, at)
        at += n * np.dtype(kind).itemsize
    return out


def read_stars(folder: Path) -> dict[str, np.ndarray]:
    """Every star once: the G < 8 band and all the sky tiles."""
    band = max(json.loads((folder / "manifest.json").read_text())["bands"], key=lambda b: b["gmax"])
    files = [folder / band["file"]]
    for level in json.loads((folder / "tiles.json").read_text())["levels"]:
        files += [folder / t["file"] if (folder / t["file"]).exists() else folder / "tiles" / t["file"] for t in level["tiles"]]
    parts = [read_file(f) for f in files]
    return {k: np.concatenate([p[k] for p in parts]) for k, _ in COLUMNS if k not in ("id", "hip", "flags")}


def phase_space(s: dict[str, np.ndarray]) -> dict[str, np.ndarray]:
    """Direction, distance (pc) and motion of each star in galactic axes. `mu` is in radians a year, `vr` in km/s."""
    ra, dec = np.radians(s["ra"]), np.radians(s["dec"])
    sr, cr, sd, cd = np.sin(ra), np.cos(ra), np.sin(dec), np.cos(dec)
    mas = math.pi / 180 / 3.6e6
    a, d = np.nan_to_num(s["pmra"]) * mas, np.nan_to_num(s["pmdec"]) * mas
    u = np.stack([cd * cr, cd * sr, sd], 1)
    mu = np.stack([-sr * a - sd * cr * d, cr * a - sd * sr * d, cd * d], 1)
    known = np.nan_to_num(s["poe"]) > 10
    dist = np.where(known, 1000 / np.where(known, s["plx"], 1), np.nan)
    hexes = s["rgb"].astype(np.uint32)
    rgb = np.stack([hexes >> 16 & 255, hexes >> 8 & 255, hexes & 255], 1).astype(np.float32) / 255
    return {"u": u @ TO_GALACTIC.T, "mu": mu @ TO_GALACTIC.T, "dist": dist, "vr": s["rv"], "g": s["g"], "rgb": rgb ** 2.2}


# ---------------------------------------------------------------- drawing

def library() -> ctypes.CDLL:
    so = Path(tempfile.gettempdir()) / "starloom-draw.so"
    if not so.exists() or so.stat().st_mtime < (HERE / "draw.c").stat().st_mtime:
        subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fno-finite-math-only", "-shared", "-fPIC", "-o", so, HERE / "draw.c", "-lm", "-lpthread"], check=True)
    lib = ctypes.CDLL(str(so))
    f, p, i, n = ctypes.c_float, ctypes.c_void_p, ctypes.c_int, ctypes.c_long
    lib.film_new.restype, lib.film_new.argtypes = p, [i, i]
    lib.film_clear.argtypes = [p]
    lib.film_fade.argtypes = [p, f]
    lib.film_stars.argtypes = [p, n, p, p, p, p, f, p, i, f, f, f, f, f, f, f, f]
    lib.film_trails.argtypes = [p, n, p, p, p, p, f, f, p, f, f, f, f]
    lib.film_tone.argtypes = [p, p, f, f, f, f, p]
    lib.orbits.argtypes = [n, p, p, i, ctypes.c_double, p]
    lib.collide.argtypes = [n, p, p, p, i] + [ctypes.c_double] * 4
    return lib


def ptr(a: np.ndarray | None):
    return None if a is None else a.ctypes.data_as(ctypes.c_void_p)


def f32(a) -> np.ndarray:
    return np.ascontiguousarray(a, np.float32)


class Canvas:
    """A picture made of light, and the writing on top of it."""

    def __init__(self, lib, w: int, h: int):
        self.lib, self.w, self.h, self.k = lib, w, h, w / 3840
        self.film, self.out = lib.film_new(w, h), np.zeros((h, w, 3), np.uint8)

    def clear(self):
        self.lib.film_clear(self.film)

    def sky(self, p, v, c, a, t, gain, power=0.55, size=0.8, x0=None, y0=None, r=None, dim=0.0, turn=None):
        m = np.zeros(12, np.float32); m[:9] = np.asarray(np.eye(3) if turn is None else turn, np.float32).ravel()
        self.lib.film_stars(self.film, len(p), ptr(p), ptr(v), ptr(c), ptr(a), t, ptr(m), 0, *self.oval(x0, y0, r), 0, gain, power, size * max(self.k, 0.7), dim)

    def oval(self, x0=None, y0=None, r=None):
        return (self.w / 2 if x0 is None else x0, self.h * 0.41 if y0 is None else y0, self.w * 0.215 if r is None else r)

    def trails(self, p, v, c, a, t0, t1, gain):
        m = np.zeros(12, np.float32); m[[0, 4, 8]] = 1
        self.lib.film_trails(self.film, len(p), ptr(p), ptr(v), ptr(c), ptr(a), t0, t1, ptr(m), *self.oval(), gain)

    def lens(self, p, c, a, eye, look, up=(0, 0, 1), fov=60.0, gain=1.0, power=0.55, size=0.8, dim=1e-9, v=None, t=0.0):
        self.view = view(eye, look, up); self.focal = self.w / 2 / math.tan(math.radians(fov) / 2)
        m = f32(self.view)
        self.lib.film_stars(self.film, len(p), ptr(p), ptr(v), ptr(c), ptr(a), t, ptr(m), 1, self.w / 2, self.h / 2, 0, self.focal, gain, power, size * max(self.k, 0.7), dim)

    def at(self, point) -> tuple[float, float, float]:
        q = self.view[:9].reshape(3, 3) @ np.asarray(point, float) + self.view[9:]
        return (self.w / 2 - q[1] / q[0] * self.focal, self.h / 2 - q[2] / q[0] * self.focal, q[0]) if q[0] > 1e-9 else (-1e9, -1e9, q[0])

    def develop(self, expo=1.0, glow=0.35, sat=1.5, under=None, under_k=1.0) -> np.ndarray:
        self.lib.film_tone(self.film, under and under.film, under_k, expo, glow, sat, ptr(self.out))
        return self.out

    # writing: positions are in 3840 × 2160 units
    def text(self, x, y, words, size=44, font="mono", colour=(216, 227, 234), alpha=1.0, anchor="ls"):
        if alpha <= 0.004 or not words:
            return
        f = typeface(font, max(8, round(size * self.k)))
        l, t, r, b = f.getbbox(words, anchor=anchor)
        X, Y, pad = round(x * self.k), round(y * self.k), 8
        x0, y0, x1, y1 = max(0, X + int(l) - pad), max(0, Y + int(t) - pad), min(self.w, X + int(r) + pad), min(self.h, Y + int(b) + pad)
        if x1 <= x0 or y1 <= y0:
            return
        mask = Image.new("L", (x1 - x0, y1 - y0)); ImageDraw.Draw(mask).text((X - x0, Y - y0), words, 255, f, anchor)
        shade = Image.new("L", mask.size); ImageDraw.Draw(shade).text((X - x0, Y - y0), words, 255, f, anchor, stroke_width=max(1, round(5 * self.k)))
        m = np.asarray(mask, np.float32)[..., None] / 255 * alpha
        box = self.out[y0:y1, x0:x1]
        box[:] = (box * (1 - np.asarray(shade, np.float32)[..., None] / 255 * alpha * 0.6)).astype(np.uint8)
        box[:] = (box * (1 - m) + np.array(colour, np.float32) * m + 0.5).astype(np.uint8)

    def curve(self, points, colour=(63, 208, 224), alpha=0.5, width=2.0):
        """A thin line through 3D points, as the last `lens` saw them."""
        import cv2
        q = np.asarray(points, float) @ self.view[:9].reshape(3, 3).T + self.view[9:]
        ok = q[:, 0] > 1e-6
        xy = np.stack([self.w / 2 - q[:, 1] / np.where(ok, q[:, 0], 1) * self.focal, self.h / 2 - q[:, 2] / np.where(ok, q[:, 0], 1) * self.focal], 1)
        ok &= (np.abs(xy - [self.w / 2, self.h / 2]) < 4 * self.w).all(1)
        layer = np.zeros((self.h, self.w), np.uint8)
        for i in np.flatnonzero(ok[:-1] & ok[1:]):
            cv2.line(layer, tuple(np.round(xy[i] * 16).astype(int).tolist()), tuple(np.round(xy[i + 1] * 16).astype(int).tolist()), 255, max(1, round(width * self.k)), cv2.LINE_AA, 4)
        ys, xs = np.nonzero(layer)
        if len(ys):
            m = layer[ys, xs, None].astype(np.float32) / 255 * alpha
            self.out[ys, xs] = (self.out[ys, xs] * (1 - m) + np.array(colour, np.float32) * m + 0.5).astype(np.uint8)


def view(eye, look, up=(0, 0, 1)) -> np.ndarray:
    eye, look, up = (np.asarray(q, float) for q in (eye, look, up))
    f = look - eye; f /= np.linalg.norm(f)
    left = np.cross(up, f); left /= np.linalg.norm(left)
    m = np.stack([f, left, np.cross(f, left)])
    return np.concatenate([m.ravel(), -m @ eye])


@lru_cache(None)
def typeface(name: str, size: int) -> ImageFont.FreeTypeFont:
    out = Path(tempfile.gettempdir()) / f"starloom-{name}.ttf"
    if not out.exists():
        from fontTools.ttLib import TTFont
        woff = {"title": "@fontsource/michroma/files/michroma-latin-400-normal.woff2", "mono": "@fontsource/dm-mono/files/dm-mono-latin-400-normal.woff2"}[name]
        f = TTFont(HERE.parents[1] / "web/node_modules" / woff); f.flavor = None; f.save(out)
    return ImageFont.truetype(str(out), size)


def smooth(t, a, b):
    x = min(1.0, max(0.0, (t - a) / (b - a)))
    return x * x * x * (x * (6 * x - 15) + 10)


def captions(c: Canvas, t: float, length: float, title: str, under: str, counter: str, note: str, credit="Starloom · data: ESA/Gaia/DPAC"):
    """The same words in the same places on every film: a title at the start, a counter, a note, and the credit."""
    k = smooth(t, 0.4, 1.6) * (1 - smooth(t, 5.0, 6.2))
    c.text(150, 1880, title, 84, "title", (236, 243, 247), k)
    c.text(154, 1968, under, 44, "mono", (160, 184, 198), k)
    k = smooth(t, 6.2, 7.2) * (1 - smooth(t, length - 1.2, length - 0.2))
    c.text(150, 1912, counter, 72, "mono", (236, 243, 247), k)
    c.text(154, 1988, note, 46, "mono", (143, 165, 179), k)
    c.text(3690, 1988, credit, 40, "mono", (143, 165, 179), 0.8, "rs")


def fade(t: float, length: float) -> float:
    return smooth(t, 0, 1.0) * (1 - smooth(t, length - 1.0, length - 0.05))


def years(n: float) -> str:
    return f"{round(n / 1000) * 1000:,} years from now" if n >= 1000 else "Today"


# ---------------------------------------------------------------- the films. Each gives its length and draws the frame at t seconds.

class Drift:
    """Every star on the map, moving as Gaia measured it."""
    length, title, under, still = 32.0, "7.3 million stars on the move", "The whole sky, with the Milky Way across the middle", 9.0
    end = 1_000_000

    def __init__(self, lib, q, w, h):
        self.c = Canvas(lib, w, h)
        d = np.where(np.isfinite(q["dist"]), q["dist"], 1e9)
        rate = np.nan_to_num(q["vr"]) * KMS_TO_PC_YR / d
        self.p, self.v = f32(q["u"]), f32(q["mu"] + q["u"] * rate[:, None])
        self.a, self.rgb = f32(10 ** (-0.4 * (q["g"] - 11))), f32(q["rgb"])

    def frame(self, t):
        c, year = self.c, self.end * smooth(t, 6, self.length - 2.5)
        c.clear(); c.sky(self.p, self.v, self.rgb, self.a, year, 0.15 * c.k ** 2, 0.55, dim=1e-6)
        out = c.develop(0.9 * fade(t, self.length), 0.3, 1.35)
        captions(c, t, self.length, self.title, self.under, years(year), "Motions measured by Gaia, carried on in straight lines")
        return out


class Trails:
    """The Sun's neighbours, leaving a line behind them."""
    length, title, under, still = 30.0, "The paths of our neighbours", "80,000 stars within 326 light-years of the Sun", 28.0
    end, tail = 400_000, 45_000

    def __init__(self, lib, q, w, h):
        near = np.nan_to_num(q["dist"], nan=1e9) < 100
        d = q["dist"][near]
        self.p = f32(q["u"][near] * d[:, None])
        self.v = f32((q["mu"][near] + q["u"][near] * (np.nan_to_num(q["vr"][near]) * KMS_TO_PC_YR / d)[:, None]) * d[:, None])
        self.rgb, self.a = f32(q["rgb"][near]), f32(10 ** (-0.4 * (q["g"][near] - 11)) * d * d)
        # brighter lines for stars that look brighter now
        self.line = f32(np.clip(10 ** (-0.26 * (q["g"][near] - 7.5)), 0.006, 4) * d)
        self.c, self.lines, self.back = Canvas(lib, w, h), Canvas(lib, w, h), Canvas(lib, w, h)
        far = f32(q["u"]); self.back.sky(far, None, f32(q["rgb"]), f32(10 ** (-0.4 * (q["g"] - 11))), 0, 0.3 * self.c.k ** 2, 0.4)
        self.back.develop()  # joins the two halves of the sum
        self.done, self.last = 0.0, -1.0

    def year(self, t):
        return self.end * smooth(t, 6, self.length - 5)

    def frame(self, t):
        c = self.c
        if t < self.last:
            self.lines.clear(); self.done = 0.0
        self.last = t; year = self.year(t)
        self.lines.lib.film_fade(self.lines.film, math.exp(-max(0.0, year - self.done) / self.tail))
        while self.done < year:  # long steps are cut up, so that curves stay curves
            b = min(year, self.done + 4000); self.lines.trails(self.p, self.v, self.rgb, self.line, self.done, b, 0.075 * c.k); self.done = b
        c.clear(); self.lib_add(self.lines)
        c.sky(self.p, self.v, self.rgb, self.a, year, 0.22 * c.k ** 2, 0.5, 0.9, dim=1e-4)
        out = c.develop(1.0 * fade(t, self.length), 0.25, 1.6, self.back, 0.06)
        captions(c, t, self.length, self.title, self.under, years(year), "Each streak is one star's path across our sky")
        return out

    def lib_add(self, other):
        n = self.c.w * self.c.h * 3
        a = np.ctypeslib.as_array(first_buffer(self.c.film), (n,)); a += np.ctypeslib.as_array(first_buffer(other.film), (n,))


def first_buffer(film):
    class Film(ctypes.Structure):
        _fields_ = [("W", ctypes.c_int), ("H", ctypes.c_int), ("buf", ctypes.POINTER(ctypes.c_float) * 2)]
    return ctypes.cast(film, ctypes.POINTER(Film)).contents.buf[0]


class Flight:
    """Out of the solar neighbourhood, through real star positions, to see from outside the part of the galaxy we have mapped."""
    length, title, under, still = 40.0, "Leaving the Sun behind", "6.7 million stars, each at its measured distance", 25.0

    def __init__(self, lib, q, w, h):
        ok = np.isfinite(q["dist"]) & (q["dist"] < 8000)
        d = q["dist"][ok]
        self.p, self.rgb = f32(q["u"][ok] * d[:, None]), f32(q["rgb"][ok])
        self.a = f32(10 ** (-0.4 * (q["g"][ok] - 11)) * d * d)
        self.c = Canvas(lib, w, h)

    def camera(self, t):
        s = smooth(t, 1.0, 35)
        r = 0.5 * (9000 / 0.5) ** (s ** 0.8)       # parsecs from the Sun, growing evenly on a log scale
        az, el = math.radians(150 + 150 * smooth(t, 4, self.length + 6)), math.radians(6 + 40 * smooth(t, 10, 32))
        eye = r * np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
        return r, eye

    def frame(self, t):
        c = self.c; r, eye = self.camera(t)
        c.clear()
        # exposure follows the camera, as an eye would
        gain = 0.18 * (1 + (r / 600) ** 1.42) * c.k ** 2
        c.lens(self.p, self.rgb, self.a, eye, (0, 0, 0), fov=62, gain=gain, power=0.55, size=0.8, dim=0.02)
        out = c.develop(1.0 * fade(t, self.length), 0.35, 1.15)
        ring = np.linspace(0, 2 * math.pi, 361)
        for ly in (100, 1000, 3000, 10000):
            R = ly / LY; wide = R / r * c.focal / c.k; k = (1 - smooth(wide, 1500, 2600)) * smooth(wide, 90, 190) * fade(t, self.length)
            if k > 0.01:
                c.curve(np.stack([R * np.cos(ring), R * np.sin(ring), 0 * ring], 1), alpha=0.75 * k, width=3)
                side = np.cross((0, 0, 1), eye); side = side / np.linalg.norm(side) * R; x, y, _ = c.at(side)
                c.text(x / c.k + 14, y / c.k, f"{ly:,} light-years", 40, "mono", (150, 235, 245), k)
        x, y, _ = c.at((0, 0, 0)); k = smooth(t, 6, 9) * fade(t, self.length)
        c.text(x / c.k, y / c.k - 34, "The Sun", 42, "mono", (255, 214, 130), k, "ms"); c.text(x / c.k, y / c.k, "+", 40, "mono", (255, 200, 110), k, "mm")
        far = r * LY
        captions(c, t, self.length, self.title, self.under, f"{far:,.0f} light-years from the Sun" if far < 1000 else f"{round(far, -2):,.0f} light-years from the Sun", "Only stars brighter than magnitude 13 are here, so the crowd thins out with distance")
        return out


def milky_way() -> np.ndarray:
    """Bulge, disc and halo in the proportions of Bovy's MWPotential2014, set to turn at 233 km/s where the Sun is."""
    R0, V0 = 8.178, 233.0
    f2 = R0 * V0 * V0
    bulge_a, a, b, rs = 0.45, 3.0, 0.28, 16.0
    kb = 0.10 * f2 * (R0 + bulge_a) ** 2 / R0 ** 1 / R0
    kd = 0.55 * V0 * V0 * (R0 ** 2 + (a + b) ** 2) ** 1.5 / R0 ** 2
    kh = 0.35 * V0 * V0 * R0 / (math.log(1 + R0 / rs) - R0 / (R0 + rs))
    return np.array([kb, bulge_a, kd, a, b, kh, rs], np.float64)


class Orbits:
    """The stars around us, carried round the galaxy for half a billion years."""
    length, title, under, still = 38.0, "Twice around the galaxy", "3.5 million stars around the Sun, moved by the Milky Way's pull", 20.0
    end = 460.0  # million years
    substeps = 1

    def __init__(self, lib, q, w, h):
        ok = np.isfinite(q["dist"]) & (q["dist"] < 1000) & np.isfinite(q["vr"]) & (np.abs(q["vr"]) < 600)
        d = q["dist"][ok]; u = q["u"][ok]
        v = q["mu"][ok] * d[:, None] / KMS_TO_PC_YR + u * q["vr"][ok][:, None]
        v += [11.1, 12.24 + 233.0, 7.25]
        x = u * d[:, None] / 1000 + [-8.178, 0, 0.0208]
        fine = np.linalg.norm(v, axis=1) < 520
        self.p0, self.v0 = np.ascontiguousarray(np.vstack([x[fine], [[-8.178, 0, 0.0208]]]), np.float32), np.ascontiguousarray(np.vstack([v[fine], [[11.1, 245.24, 7.25]]]), np.float32)
        inner = np.clip((8.178 - np.hypot(self.p0[:, 0], self.p0[:, 1])) / 0.55, -1, 1)[:, None]  # orange nearer the centre than the Sun, blue farther out
        self.rgb = f32(np.where(inner > 0, np.array([1, 0.86, 0.74]) * (1 - inner) + np.array([1, 0.38, 0.08]) * inner, np.array([1, 0.86, 0.74]) * (1 + inner) + np.array([0.12, 0.42, 1]) * -inner))
        self.a = f32(np.append(np.clip(10 ** (-0.16 * (q["g"][ok][fine] - 11)), 0.3, 6), 0))
        self.g, self.lib, self.c = milky_way(), lib, Canvas(lib, w, h)
        self.reset()

    def reset(self):
        self.p, self.v, self.now, self.path = self.p0.copy(), self.v0.copy(), 0.0, [self.p0[-1].copy()]

    def frame(self, t):
        c, want = self.c, self.end * smooth(t, 5.5, self.length - 1.0)
        if want < self.now:
            self.reset()
        while self.now < want - 1e-9:
            step = min(want - self.now, 0.8)
            self.lib.orbits(len(self.p), ptr(self.p), ptr(self.v), 2, step / 1000 / 0.977792 / 2, ptr(self.g))
            self.now += step; self.path.append(self.p[-1].copy())
        s = smooth(t, 3, 17); sun = self.p[-1].astype(float)
        look = sun * (1 - s ** 2.5) + np.array([-1.7, -0.6, 0]) * s
        away = 3.2 * (39 / 3.2) ** s; el = math.radians(24 + 40 * s); az = math.radians(200)
        eye = look + away * np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
        c.clear(); c.lens(self.p, self.rgb, self.a, eye, look, fov=50, gain=0.05 * c.k ** 2 * (0.55 + 0.45 * (1 - s)) * (1 + 1.8 * smooth(t, 12, 34)), power=0.9, size=0.75, dim=0)
        k = fade(t, self.length); out = c.develop(k, 0.3, 1.8)
        ring = np.linspace(0, 2 * math.pi, 361)
        for R in (4, 8.178, 12):
            c.curve(np.stack([R * np.cos(ring), R * np.sin(ring), 0 * ring], 1), (90, 120, 136), 0.32 * k * s)
        if len(self.path) > 2:
            c.curve(np.array(self.path), (255, 190, 100), 0.75 * k, 3)
        x, y, _ = c.at(sun); c.text(x / c.k + 18, y / c.k - 14, "The Sun", 38, "mono", (255, 200, 110), k * smooth(t, 6, 7.5)); c.text(x / c.k, y / c.k, "+", 44, "mono", (255, 200, 110), k, "mm")
        x, y, _ = c.at((0, 0, 0)); c.text(x / c.k, y / c.k, "+", 44, "mono", (143, 165, 179), k * s, "mm"); c.text(x / c.k, y / c.k + 56, "Centre of the galaxy", 36, "mono", (143, 165, 179), k * s, "ms")
        captions(c, t, self.length, self.title, self.under, f"{self.now:,.0f} million years from now" if self.now >= 1 else "Today", "Orange stars start nearer the galaxy's centre than we do, blue ones farther out")
        return out


class Collision:
    """The Milky Way meets Andromeda: the simulation from the Objects page with a thousand times more stars."""
    length, title, under, still = 40.0, "The Milky Way meets Andromeda", "A simulation with 3 million stars", 30.0
    n, end, dt = 3_000_000, 10.0, 0.05
    GYR = 0.0149
    START = 3.0  # billion years; until then the galaxies are far apart, and their arms turn as a pattern
    M0, M1, CORE, STAR, FRICTION = 1.15, 1.45, 1.6, 0.9, 0.035

    def __init__(self, lib, q, w, h):
        self.lib, self.c = lib, Canvas(lib, w, h)
        r, n, kms = np.random.default_rng(7), self.n, 1 / 656
        M = self.M0 + self.M1; f1, f2 = self.M1 / M, self.M0 / M; d, vr, vt = 78, 110 * kms, 50 * kms
        cx, cv = np.array([-d * f1, 0, 0, d * f2, 0, 0]), np.array([vr * f1, -vt * f1, 0, -vr * f2, vt * f2, 0])
        g = np.arange(n) >= round(n * f2)
        bulge = r.random(n) < 0.18
        rad = np.zeros(n); left = np.ones(n, bool)
        while left.any():
            rad[left] = -0.35 * np.log(1 - r.random(left.sum()) * 0.999) * np.where(g[left], 1.15, 1); left = rad > 2.0
        rad = np.where(bulge, rad * 0.25, rad)
        a = r.random(n) * 2 * math.pi
        # a gentle two-armed pattern to begin with, so the discs turn visibly
        a = a + np.where(bulge, 0, 0.30 * np.sin(2 * (a - 2.4 * np.log(np.maximum(rad, 0.05)))) + r.normal(size=n) * 0.12)
        p = np.stack([rad * np.cos(a), rad * np.sin(a), (r.normal(size=n)) * np.where(bulge, 0.07, 0.016)], 1)
        m = np.where(g, self.M1, self.M0); vc = np.sqrt(m * rad ** 2 / (rad ** 2 + self.STAR ** 2) ** 1.5) * np.where(bulge, 0.4, 1)
        v = np.stack([-vc * np.sin(a), vc * np.cos(a), 0 * a], 1) * np.where(g, -1, 1)[:, None] + r.normal(size=(n, 3)) * [0.055, 0.045, 0.02]
        self.local, self.local_v, self.g = f32(p), f32(v), g
        young = (~bulge) & (r.random(n) < 0.10)
        col = np.where(bulge[:, None], [1, 0.72, 0.42], np.where(g[:, None], [1, 0.80, 0.62], [0.72, 0.84, 1.0]))
        col = np.where(young[:, None], [0.45, 0.66, 1.0], col); pink = young & (r.random(n) < 0.12); col[pink] = [1, 0.35, 0.5]
        self.rgb, self.a = f32(col), f32(np.where(young, 2.2, np.where(bulge, 0.5, 0.75)) * (0.4 + r.random(n)))
        self.cx0, self.cv0 = cx, cv
        self.reset()

    def reset(self):
        self.cx, self.cv, self.now, self.free = self.cx0.copy(), self.cv0.copy(), 0.0, False
        apart = self.cx[3:] - self.cx[:3]; self.dir0 = apart / np.linalg.norm(apart); self.place(0)

    def place(self, turn):
        """The two discs, tilted and set around their cores, with the arms turned by `turn` radians."""
        k, s = math.cos(turn), math.sin(turn); x, v = self.local.copy(), self.local_v.copy(); way = np.where(self.g, -1, 1).astype(np.float32) * s
        for a in (x, v):
            a[:, 0], a[:, 1] = a[:, 0] * k - a[:, 1] * way, a[:, 0] * way + a[:, 1] * k
        for who, tilt, (i, j), o in ((~self.g, 0.52, (1, 2), 0), (self.g, 1.34, (0, 2), 3)):
            s, k = math.sin(tilt), math.cos(tilt)
            for a in (x, v):
                A, B = a[who, i].copy(), a[who, j].copy(); a[who, i], a[who, j] = A * k - B * s, A * s + B * k
            x[who] += self.cx[o:o + 3].astype(np.float32); v[who] += self.cv[o:o + 3].astype(np.float32)
        self.x, self.v = f32(x), f32(v)

    def kick(self, h):
        d = self.cx[3:] - self.cx[:3]; r2 = d @ d; inv = (r2 + self.CORE ** 2) ** -1.5
        fr = self.FRICTION * math.exp(-math.sqrt(r2) / 4); rv = self.cv[3:] - self.cv[:3]; M = self.M0 + self.M1
        a, b = d * inv, fr * rv / M
        self.cv[:3] += h * self.M1 * (a + b); self.cv[3:] -= h * self.M0 * (a + b)

    def forward(self, gyr):
        steps = max(1, round((gyr - self.now) / self.GYR / self.dt)); path = [self.cx.copy()]
        for _ in range(steps):
            self.kick(self.dt / 2); self.cx = self.cx + self.dt * self.cv; self.kick(self.dt / 2); path.append(self.cx.copy())
        path = np.ascontiguousarray(path, np.float64)
        self.now += steps * self.dt * self.GYR
        if not self.free:
            return
        self.lib.collide(self.n, ptr(self.x), ptr(self.v), ptr(path), steps, self.dt, self.M0, self.M1, self.STAR)

    def when(self, t):
        """Billions of years at t seconds: quick through the long approach, slow through the passes."""
        return float(np.interp(t, [0, 3, 8.5, 12, 16, 20, 34, 39, 40], [0, 0.1, 2.9, 3.6, 4.4, 6.3, 8.7, 9.8, 10]))

    def frame(self, t):
        c, want = self.c, self.when(t)
        if want < self.now - 0.01:
            self.reset()
        while self.now < want - 0.0004:
            self.forward(min(want, self.now + 0.05))
            if not self.free and self.now >= self.START:
                self.place(0.22 * t); self.free = True
        if not self.free:
            self.place(0.22 * t)
        mw, m31 = self.cx[:3], self.cx[3:]; apart = m31 - mw; gap = float(np.linalg.norm(apart))
        centre = (mw * self.M0 + m31 * self.M1) / (self.M0 + self.M1)
        # at first we stand behind the Milky Way and watch Andromeda come; then we step back and go round the pair
        near = smooth(self.now, 2.6, 4.0)
        az, el = math.radians(-159 - 22 * smooth(t, 10, 20) - 70 * smooth(t, 22, 44)), math.radians(30 + 8 * smooth(t, 12, 24))
        side = np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
        behind = -self.dir0 + np.array([0, -0.38, 0.36]); behind /= np.linalg.norm(behind)
        way = behind * (1 - near) + side * near; way /= np.linalg.norm(way)
        base, k = mw + (centre - mw) * near, 0.62 - 0.12 * near

        def stand(zoom):
            """Where to stand and look, and how far the galaxies then are from the middle (1 = the edge of the safe area)."""
            eye = base + zoom * way
            a, b = (q / np.linalg.norm(q) for q in (mw - eye, m31 - eye))
            look = a * k + b * (1 - k); look /= np.linalg.norm(look)
            m = view(eye, eye + look)[:9].reshape(3, 3); out = 0.0
            for q in (a, b):
                x, y, z = m @ q; f = 1 / math.tan(math.radians(29)) / max(x, 1e-3)
                out = max(out, abs(y) * f / 0.68, abs(z) * f * 16 / 9 / (0.62 if z > 0 else 0.42))
            return eye, eye + look, out

        low = 4.4 * (1 - near) + 6.0 * near; high = 60.0
        if near > 0 and stand(low)[2] > 1:  # step back just far enough to keep both in the picture
            for _ in range(30):
                mid = (low + high) / 2; low, high = (mid, high) if stand(mid)[2] > 1 else (low, mid)
            low = high
        eye, look, _ = stand(low)
        c.clear(); c.lens(self.x, self.rgb, self.a, eye, look, fov=58, gain=5.0 * c.k ** 2, power=0.6, size=0.75, dim=0.5)
        k = fade(t, self.length); out = c.develop(k, 0.45, 1.5)
        for i, name in ((0, "Milky Way"), (3, "Andromeda")):
            x, y, z = c.at(self.cx[i:i + 3]); c.text(x / c.k, y / c.k - 2600 / max(z, 6) - 40, name, 40, "mono", (170, 196, 210), k * smooth(t, 1.5, 3) * (1 - smooth(self.now, 3.2, 3.7)), "ms")
        captions(c, t, self.length, self.title, self.under, f"{self.now:.1f} billion years from now", "One possible future. Recent studies put the odds of a merger at about even", "Starloom · simulation")
        return out


FILMS = {"drift": Drift, "trails": Trails, "flight": Flight, "orbits": Orbits, "collision": Collision}


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("data", type=Path); a.add_argument("out", type=Path); a.add_argument("films", nargs="*", default=list(FILMS))
    a.add_argument("--still", type=float, nargs="*"); a.add_argument("--width", type=int, default=3840); a.add_argument("--plain", action="store_true", help="no title or captions, for the pictures on the website")
    o = a.parse_args(); w, h = o.width, o.width * 9 // 16 // 8 * 8 if o.width != 3840 else 2160
    if o.plain:
        globals()["captions"] = lambda *_: None
    lib, stars = library(), phase_space(read_stars(o.data)); o.out.mkdir(parents=True, exist_ok=True)
    for name in o.films:
        film = FILMS[name](lib, stars, w, h)
        if o.still is not None:
            for t in sorted(o.still or [film.still]):
                Image.fromarray(film.frame(t)).save(o.out / f"{name}-{t:g}.png")
            continue
        n = round(film.length * FPS)
        x264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-",
               "-filter_complex", "[0]split[a][b];[a]scale=out_color_matrix=bt709[big];[b]scale=1920:1080:flags=area:out_color_matrix=bt709[small]",
               "-map", "[big]", *x264, "-x264-params", "rc-lookahead=20", "-threads", "3", "-preset", "medium", "-crf", "20", "-maxrate", "17M", "-bufsize", "34M", str(o.out / f"{name}-4k.mp4"),
               "-map", "[small]", *x264, "-preset", "medium", "-crf", "21", "-maxrate", "5M", "-bufsize", "10M", str(o.out / f"{name}-1080p.mp4")]
        pipe = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for i in range(n):
            pipe.stdin.write(film.frame(i / FPS).data)
            if i % 60 == 0:
                print(name, i, "/", n, flush=True)
        pipe.stdin.close(); print(name, "done", pipe.wait(), flush=True)
        film = None


if __name__ == "__main__":
    main()
