"""Turns the sky flights made by web/scripts/tour-film.mjs into finished tour films: the words, and a cut to the 3D model
of what the tour is talking about.

    python tours.py SKY_FOLDER MODELS_FOLDER OUT_FOLDER [highlights ...]
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

from films import FPS, smooth, typeface

W, H = 3840, 2160
MODELS = {"Betelgeuse": "betelgeuse", "Rigel": "rigel", "Sirius": "sirius", "The Pleiades": "pleiades", "Polaris, the North Star": "polaris", "The Andromeda Galaxy": "m31",
          "Home": "sun", "Alpha Centauri": "alphacen", "Vega": "vega", "Arcturus": "arcturus", "1. Birth: the Orion Nebula": "m42", "2. Young stars: the Pleiades": "pleiades",
          "3. Middle age: Alpha Centauri A": "alphacen", "4. Giant: Arcturus": "arcturus", "5. Gentle end: the Ring Nebula": "m57", "6. Heavyweight: Betelgeuse": "betelgeuse", "7. Explosion: the Crab Nebula": "m1"}
SKY, MODEL, CROSS = 5.5, 6.5, 0.9  # seconds of sky before a model, of model, and of the change between them


class Reader:
    def __init__(self, path):
        self.p = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE, bufsize=W * H * 3)

    def next(self):
        b = self.p.stdout.read(W * H * 3)
        return np.frombuffer(b, np.uint8).reshape(H, W, 3) if len(b) == W * H * 3 else None

    def close(self):
        self.p.kill(); self.p.stdout.close(); self.p.wait()


def wrap(words, font, width):
    lines, line = [], ""
    for w in words.split():
        if font.getlength(f"{line} {w}".strip()) > width: lines.append(line); line = w
        else: line = f"{line} {w}".strip()
    return [*lines, line]


def card(title, text, count):
    """The words of one stop, as a picture with a soft dark edge: (colour, how solid)."""
    big, small, tiny = typeface("title", 62), typeface("mono", 48), typeface("mono", 40); lines = wrap(text, small, 1120)
    h = 300 + 72 * len(lines); im, back = Image.new("RGBA", (1800, h), (0, 0, 0, 0)), Image.new("L", (1800, h), 0)
    for d, shade in ((ImageDraw.Draw(back), True), (ImageDraw.Draw(im), False)):
        def put(y, s, f, c): d.text((150, y), s, 190 if shade else (*c, 255), f, stroke_width=9 if shade else 0)
        put(130, count, tiny, (63, 208, 224)); put(192, title, big, (236, 243, 247))
        for i, s in enumerate(lines): put(290 + 72 * i, s, small, (190, 206, 216))
    from PIL import ImageFilter
    a, s = np.asarray(im, np.float32), np.asarray(back.filter(ImageFilter.GaussianBlur(14)), np.float32) / 255 * 0.85
    return a[..., :3], a[..., 3:] / 255, s[..., None]


def write(frame, c, k):
    if k <= 0.004: return
    col, a, s = c; box = frame[:len(col), :col.shape[1]]
    box[:] = ((box * (1 - s * k)) * (1 - a * k) + col * a * k + 0.5).astype(np.uint8)


def corner(frame, words, k):
    f = typeface("mono", 40); w = int(f.getlength(words)) + 8; m = Image.new("L", (w, 60)); ImageDraw.Draw(m).text((4, 46), words, 255, f, "ls")
    a = np.asarray(m, np.float32)[..., None] / 255 * 0.8 * k; box = frame[1942:2002, 3690 - w:3690]; box[:] = (box * (1 - a) + np.array([143, 165, 179]) * a).astype(np.uint8)


def film(name, sky_dir, models, out):
    plan = json.loads((sky_dir / f"{name}.json").read_text()); sky, per = Reader(sky_dir / f"{name}.mp4"), int(plan["sky"] * FPS); stops = plan["stops"]
    x264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-x264-params", "rc-lookahead=20", "-preset", "medium"]
    enc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-filter_complex", "[0]split[a][b];[a]scale=out_color_matrix=bt709[big];[b]scale=1920:1080:flags=area:out_color_matrix=bt709[small]",
                            "-map", "[big]", *x264, "-crf", "21", "-maxrate", "8M", "-bufsize", "24M", str(out / f"tour-{name}-4k.mp4"), "-map", "[small]", *x264, "-crf", "22", "-maxrate", "2500k", "-bufsize", "8M", str(out / f"tour-{name}-1080p.mp4")], stdin=subprocess.PIPE)
    tail, model, total = None, None, 0  # what the last stop ended on, to fade from
    for i, st in enumerate(stops):
        path = models / f"{MODELS.get(st['title'], '-')}-4k.mp4"; has = path.exists(); words = card(st["title"], st["text"], f"{st['name']} · {st['count']}")
        n_sky = int(SKY * FPS) if has else per; n = n_sky + (int(MODEL * FPS) if has else 0); cross = int(CROSS * FPS); new, last = Reader(path) if has else None, None
        after = model is not None
        for k in range(max(n, per)):
            s = sky.next() if k < per else None
            if s is not None: last = s
            if k >= n: continue  # the rest of this stop's sky is not needed, but has to be read past
            f = last if k < n_sky else None
            if k < cross and model is not None:  # out of the last stop's model
                m = model.next(); a = smooth(k, 0, cross); f = cv2.addWeighted(f, a, m if m is not None else tail, 1 - a, 0)
                if k == cross - 1: model.close(); model = None
            if has and k >= n_sky - cross:
                m = new.next(); m = m if m is not None else tail; tail = m; a = smooth(k, n_sky - cross, n_sky)
                f = m if k >= n_sky else cv2.addWeighted(f, 1 - a, m, a, 0)
            if not f.flags.writeable or f is last or f is tail: f = f.copy()  # the words go on a copy: the frame may be needed again
            t = k / FPS
            write(f, words, smooth(t, 0.7, 1.5) * (1 - smooth(t, n / FPS - 0.6, n / FPS - 0.05)))
            if not has or k < n_sky - cross: corner(f, "Starloom · data: ESA/Gaia/DPAC", smooth(k, cross, 1.6 * cross) if after else 1)  # not on top of the model's own
            edge = smooth(t, 0, 0.8) if i == 0 else 1 - smooth(t, n / FPS - 1, n / FPS - 0.05) if i == len(stops) - 1 else 1
            enc.stdin.write(cv2.convertScaleAbs(f, alpha=edge).data if edge < 1 else f.data); total += 1
        model = new
    if model: model.close()
    sky.close(); enc.stdin.close(); print(name, enc.wait(), round(total / FPS, 1), "s", flush=True)


if __name__ == "__main__":
    a, b, c = map(Path, sys.argv[1:4]); c.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[4:] or ["highlights", "neighbours", "lifecycle"]: film(name, a, b, c)
