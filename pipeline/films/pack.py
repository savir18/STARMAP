"""Puts finished films, object videos and pictures into the layout of the `films` branch, and tells the website about them.

    python pack.py FILMS OBJECTS PICTURES OUT

Fills in lengths and sizes in the website's lists, and makes the posters and card pictures. See docs/films.md.
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

WEB = Path(__file__).resolve().parents[2] / "web"
LIMIT = 100_000_000  # GitHub takes no file larger than this


def length(film: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", film], capture_output=True, check=True)
    return float(json.loads(r.stdout)["format"]["duration"])


def mb(f: Path) -> int:
    return max(1, round(f.stat().st_size / 1e6))


def put(f: Path, to: Path) -> None:
    if f.stat().st_size >= LIMIT:
        raise SystemExit(f"{f.name} is too large for GitHub ({mb(f)} MB)")
    to.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(f, to)


def fill_films(text: str, films: dict[str, tuple[int, int, int]]) -> str:
    """The text of films.ts with each film's seconds and megabytes (1080p, 4K) filled in."""
    for name, (seconds, hd, uhd) in films.items():
        text, n = re.subn(rf'(id: "{name}", .*?seconds: )\d+(, mb: {{ hd: )\d+(, uhd: )\d+', rf"\g<1>{seconds}\g<2>{hd}\g<3>{uhd}", text)
        if n != 1:
            raise SystemExit(f"films.ts has no single entry for {name}")
    return text


def fill_objects(text: str, sizes: dict[str, int]) -> str:
    """The text of uhd-files.ts with the size of every object's video."""
    row = ", ".join(f"{re.fullmatch('[a-z0-9]+', k) and k or json.dumps(k)}: {v}" for k, v in sorted(sizes.items()))
    text, n = re.subn(r"(VIDEO_MB: Record<string, number> = ){.*?};", rf"\g<1>{{ {row} }};", text, flags=re.S)
    assert n == 1
    return text


def main() -> None:
    films, objects, pictures, out = (Path(p) for p in sys.argv[1:5])
    done = {}
    for big in sorted(films.glob("*-4k.mp4")):
        name = big.name.removesuffix("-4k.mp4")
        small = films / f"{name}-1080p.mp4"
        put(big, out / "4k" / big.name)
        put(small, out / "web" / small.name)
        done[name] = (round(length(big)), mb(small), mb(big))
        if name.startswith("tour-"):  # a still from the first stop
            poster = WEB / "public/films" / f"{name}.webp"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "12", "-i", big, "-frames:v", "1", "-vf", "scale=1280:-2:flags=lanczos", "-quality", "84", poster], check=True)
    f = WEB / "src/ui/films.ts"
    f.write_text(fill_films(f.read_text(), done))
    sizes = {}
    for v in sorted(objects.glob("*-4k.mp4")):
        name = v.name.removesuffix("-4k.mp4")
        put(v, out / "objects" / f"starloom-{name}-4k.mp4")
        light = out / "web" / f"starloom-{name}-1080p.mp4"  # plays at once on the site, while the 4K one loads
        light.parent.mkdir(parents=True, exist_ok=True)
        if not light.exists():
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", v, "-vf", "scale=1920:1080:flags=area", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-maxrate", "4M", "-bufsize", "8M",
                            "-movflags", "+faststart", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", light], check=True)
        sizes[name] = mb(v)
    f = WEB / "src/data/uhd-files.ts"
    f.write_text(fill_objects(f.read_text(), sizes))
    (out / "pictures").mkdir(parents=True, exist_ok=True)
    for p in sorted(pictures.iterdir()):
        im = Image.open(p).convert("RGB")
        assert im.size == (3840, 2160), p
        to = out / "pictures" / f"starloom-{p.stem}-4k.jpg"
        shutil.copyfile(p, to) if p.suffix == ".jpg" else im.save(to, quality=93, subsampling=0)
        # the card on the website: the middle of the picture, without the caption
        im.crop((608, 260, 3232, 1900)).resize((640, 400), Image.LANCZOS).save(WEB / "public/thumbs" / f"{p.stem}.webp", quality=84, method=6)
    print(done, sizes, sep="\n")


if __name__ == "__main__":
    main()
