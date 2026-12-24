"""4K pictures and turning videos of the site's nebulae: gas and dust in a cube of 250 million cells, seen from all round.

    python nebulae.py OUT_FOLDER [m42 ...] [--still SECONDS] [--width 3840] [--cells 640]

These are models, not data. gas.c holds the shapes; the numbers here match web/src/data/objects.ts.
"""
from __future__ import annotations

import argparse
import ctypes
import math
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import films
from films import Canvas, f32, first_buffer, ptr
from galaxies import FPS, SECONDS, encoder, label

HERE = Path(__file__).parent
STARS = {"m42": [((0, 0.05, 0.083), 40, "blue"), ((0.042, -0.017, 0.075), 26, "blue"), ((-0.033, -0.025, 0.092), 26, "blue"), ((0.017, 0.008, 0.125), 14, "blue")],
         "m57": [((0, 0, 0), 9, "blue")], "m1": [((0, 0, 0), 9, "blue"), ((0.028, 0.03, 0), 5, "white")], "m16": [], "etacar": [((0, 0, 0), 60, "white")]}
# kind in gas.c, distance in radii, pitch, tilt of the object, brightness, how far the thing turns (1 = all the way round)
NEBULAE = {
    "m42": dict(name="Orion Nebula", kind=0, dist=2.75, pitch=6, tilt=0, light=2.5),
    "m57": dict(name="Ring Nebula", kind=1, dist=3.1, pitch=78, tilt=0, light=0.95, sway=14),
    "m1": dict(name="Crab Nebula", kind=2, dist=3.1, pitch=12, tilt=0, light=0.75, beams=True),
    "m16": dict(name="Eagle Nebula", kind=3, dist=2.75, pitch=3, tilt=0, light=1.7, swing=32),
    "etacar": dict(name="Eta Carinae", kind=4, dist=3.1, pitch=10, tilt=30, light=1.9),
}


def library() -> ctypes.CDLL:
    so = Path(tempfile.gettempdir()) / "starloom-gas.so"
    if not so.exists() or so.stat().st_mtime < (HERE / "gas.c").stat().st_mtime:
        subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-shared", "-fPIC", "-o", so, HERE / "gas.c", "-lm", "-lpthread"], check=True)
    lib = ctypes.CDLL(str(so))
    lib.gas_fill.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int]
    lib.gas_march.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p, ctypes.c_float, ctypes.c_int, ctypes.c_int, ctypes.c_void_p]
    lib.gas_compose.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_float]
    return lib


class Nebula:
    def __init__(self, key, cells):
        self.g, self.stars, self.n, self.lib = NEBULAE[key], STARS[key], cells, library()
        self.cube = np.zeros((cells, cells, cells, 4), np.uint8); self.lib.gas_fill(ptr(self.cube), cells, self.g["kind"])
        r = np.random.default_rng(sum(map(ord, key))); n = 2600; u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
        self.bg, self.bgc, self.bga = f32(u * 60), f32(np.where(r.random(n)[:, None] < 0.45, [1, 0.84, 0.66], [0.72, 0.84, 1])), f32((r.pareto(1.25, n) + 0.05).clip(0.05, 40) * 5)

    def draw(self, c: Canvas, turn: float):
        """`turn` goes from 0 to 1 over the video and ends where it began."""
        g = self.g; pitch, yaw = math.radians(g["pitch"]), 0.6 + 2 * math.pi * turn
        if g.get("swing"):  # the Pillars are a wall of gas: swing past them and back
            yaw = math.radians(g["swing"]) * math.sin(2 * math.pi * turn)
        if g.get("sway"):   # the Ring is seen down its length: lean to one side and round
            yaw = 0.6 + 2 * math.pi * turn; pitch = math.radians(g["pitch"] - g["sway"] * (1 - math.cos(2 * math.pi * turn)) * 1.6)
        d = g["dist"]; eye = d * np.array([math.cos(pitch) * math.sin(yaw), math.sin(pitch), math.cos(pitch) * math.cos(yaw)])
        w, h = c.w // 2, c.h // 2; focal = c.h / 2 / math.tan(math.radians(20)); fov = 2 * math.degrees(math.atan(c.w / 2 / focal))
        axes = films.view(eye, (0, 0, 0), (0, 1, 0))[:9].reshape(3, 3)
        t = math.radians(g["tilt"]); back = np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]])
        m = f32(np.concatenate([(axes @ back.T).ravel(), back @ eye]))
        gas = np.zeros((h, w, 4), np.float32); self.lib.gas_march(ptr(self.cube), self.n, ptr(m), focal / 2, w, h, ptr(gas))
        gas = cv2.resize(gas, (c.w, c.h), interpolation=cv2.INTER_CUBIC)
        c.clear()
        c.lens(self.bg, self.bgc, self.bga, eye, (0, 0, 0), up=(0, 1, 0), fov=fov, gain=0.5 * c.k ** 2, power=0.6, size=1.35, dim=0)
        buf = np.ctypeslib.as_array(first_buffer(c.film), (c.h, c.w, 3)); half = np.ctypeslib.as_array(films.ctypes.cast(c.film, films.ctypes.POINTER(Two)).contents.buf[1], (c.h, c.w, 3))
        self.lib.gas_compose(ptr(buf), ptr(half), ptr(gas), c.w, c.h, g["light"])  # stars behind the dust are dimmed
        if g.get("beams"): self.beams(c, buf, turn)
        if self.stars:
            p = f32([s[0] for s in self.stars]); col = f32([[0.72, 0.85, 1.0] if s[2] == "blue" else [1, 0.9, 0.78] for s in self.stars]); a = f32([s[1] for s in self.stars])
            c.lens(p, col, a, eye, (0, 0, 0), up=(0, 1, 0), fov=fov, gain=1.5, power=0.8, size=2.0, dim=0)
        return c.develop(0.85, 0.22, 1.35)

    def beams(self, c, buf, turn):
        """The pulsar's two beams, slowed down so that they can be followed."""
        a, tilt = 2 * math.pi * turn * 6, math.radians(35); way = np.array([math.sin(tilt) * math.cos(a), math.cos(tilt), math.sin(tilt) * math.sin(a)])
        layer = np.zeros((c.h // 4, c.w // 4), np.float32); x0, y0, _ = c.at((0, 0, 0))
        for s in (1, -1):
            side = np.cross(way, (0.3, 0.1, 0.9)); side /= np.linalg.norm(side)
            for f in np.linspace(0.12, 0.85, 26):
                p, q = c.at(way * s * f + side * 0.045 * f), c.at(way * s * f - side * 0.045 * f)
                poly = (np.array([[x0, y0], p[:2], q[:2]]) / 4 * 16).round().astype(np.int32); one = np.zeros_like(layer); cv2.fillConvexPoly(one, poly, 0.020 * (1 - f * 0.6), cv2.LINE_AA, 4); layer += one
        buf += cv2.resize(cv2.GaussianBlur(layer, (0, 0), 1.6 * c.k + 0.3), (c.w, c.h), interpolation=cv2.INTER_LINEAR)[..., None] * np.array([0.6, 0.78, 1.0], np.float32)


class Two(ctypes.Structure):
    _fields_ = [("W", ctypes.c_int), ("H", ctypes.c_int), ("buf", ctypes.POINTER(ctypes.c_float) * 2)]


def main():
    a = argparse.ArgumentParser(); a.add_argument("out", type=Path); a.add_argument("which", nargs="*", default=list(NEBULAE)); a.add_argument("--still", type=float); a.add_argument("--width", type=int, default=3840); a.add_argument("--cells", type=int, default=640)
    o = a.parse_args(); w, h = o.width, o.width * 9 // 16; lib = films.library(); o.out.mkdir(parents=True, exist_ok=True)
    for key in o.which:
        g = Nebula(key, o.cells); c = Canvas(lib, w, h)
        if o.still is not None:
            g.draw(c, o.still / SECONDS); label(c, g.g["name"]); Image.fromarray(c.out).save(o.out / f"{key}.png"); continue
        pipe = encoder(o.out / f"{key}-4k.mp4", w, h)
        n = SECONDS * FPS; kept: dict[int, Path] = {}
        with tempfile.TemporaryDirectory(dir=o.out) as tmp:
            for i in range(n):
                if i in kept:
                    pipe.stdin.write(kept.pop(i).read_bytes()); continue
                g.draw(c, i / n); label(c, g.g["name"]); pipe.stdin.write(c.out.data)
                again = (n // 2 - i) % n  # a swing passes the same places on its way back
                if g.g.get("swing") and again > i:
                    kept[again] = Path(tmp) / str(again); kept[again].write_bytes(c.out.data)
        pipe.stdin.close(); print(key, pipe.wait(), flush=True)


if __name__ == "__main__":
    main()
