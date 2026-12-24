"""The Milky Way in colour: the light of every star in Gaia DR4, added up over small patches of sky.

``pull`` asks the Gaia archive for the summed brightness (G, BP and RP) of each HEALPix cell of level 9, about seven
arcminutes across, in 384 short jobs. ``paint`` lays the cells out as a picture: right ascension across, declination down.

    python -m starmap_data.glow pull data/glow
    python -m starmap_data.glow paint data/glow ../web/public/sky
"""
from __future__ import annotations

import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

TAP = "https://gea.esac.esa.int/tap-server/tap/sync"
LEVEL = 9
NSIDE = 2**LEVEL
CELL = 2**35 * 4 ** (12 - LEVEL)  # source_id // CELL is the HEALPix cell (nested order)
JOBS = 384


def query(first: int, last: int) -> str:
    """Light per cell for the cells first..last. The brightest stars are left out: the site draws those itself."""
    return (
        f"SELECT source_id/{CELL} AS px, COUNT(*) AS n, SUM(phot_g_mean_flux) AS g, SUM(phot_bp_mean_flux) AS b, "
        f"SUM(phot_rp_mean_flux) AS r FROM gaiadr4.gaia_source WHERE source_id>={first * CELL} "
        f"AND source_id<{last * CELL} AND phot_g_mean_mag>8 GROUP BY px"
    )


def pull(out: Path, workers: int = 5) -> None:
    out.mkdir(parents=True, exist_ok=True)
    step = 12 * NSIDE**2 // JOBS

    def one(first: int, last: int, name: str) -> None:
        file = out / f"{name}.csv"
        if file.exists():
            return
        body = urllib.parse.urlencode({"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": query(first, last)}).encode()
        for attempt in range(4):
            try:
                text = urllib.request.urlopen(TAP, body, timeout=120).read().decode()
                if not text.startswith("px"):
                    raise ValueError(text[:200])
                file.write_text(text)
                return
            except (OSError, ValueError):
                time.sleep(3 * (attempt + 1))
                if attempt and last - first > 64:  # crowded parts of the sky take too long in one go
                    quarter = (last - first) // 4
                    for i in range(4):
                        one(first + i * quarter, first + (i + 1) * quarter if i < 3 else last, f"{name}_{i}")
                    return
        raise RuntimeError(f"the archive did not answer for cells {first} to {last}")

    with ThreadPoolExecutor(workers) as pool:
        list(pool.map(lambda k: one(k * step, (k + 1) * step, f"r{k:03d}"), range(JOBS)))


def ang2pix_nest(nside: int, ra: np.ndarray, dec: np.ndarray) -> np.ndarray:
    """HEALPix cell (nested order) of each direction in degrees; after Gorski et al. 2005."""
    z = np.sin(np.radians(dec))
    tt = (np.asarray(ra, float) % 360) / 90.0
    za = np.abs(z)
    eq = za <= 2 / 3
    t1, t2 = nside * (0.5 + tt), nside * z * 0.75
    jp, jm = np.floor(t1 - t2).astype(np.int64), np.floor(t1 + t2).astype(np.int64)
    ifp, ifm = jp // nside, jm // nside
    face_e = np.where(ifp == ifm, (ifp % 4) + 4, np.where(ifp < ifm, ifp % 4, (ifm % 4) + 8))
    ix_e, iy_e = jm % nside, nside - jp % nside - 1
    ntt = np.minimum(np.floor(tt).astype(np.int64), 3)
    tp = tt - ntt
    tmp = nside * np.sqrt(3 * np.maximum(1 - za, 0))
    jp2 = np.minimum(np.floor(tp * tmp).astype(np.int64), nside - 1)
    jm2 = np.minimum(np.floor((1 - tp) * tmp).astype(np.int64), nside - 1)
    north = z >= 0
    face_p = np.where(north, ntt, ntt + 8)
    ix_p, iy_p = np.where(north, nside - jm2 - 1, jp2), np.where(north, nside - jp2 - 1, jm2)
    face = np.where(eq, face_e, face_p)
    ix, iy = np.where(eq, ix_e, ix_p), np.where(eq, iy_e, iy_p)

    def spread(v: np.ndarray) -> np.ndarray:
        out = np.zeros_like(v)
        for b in range(int(np.log2(nside)) + 1):
            out |= ((v >> b) & 1) << (2 * b)
        return out

    return face * nside * nside + spread(ix) + 2 * spread(iy)


def load(folder: Path) -> np.ndarray:
    """Cells x (BP, G, RP) light; missing cells are 0."""
    cells = np.zeros((12 * NSIDE**2, 3), np.float64)
    for file in sorted(folder.glob("r*.csv")):
        a = np.loadtxt(file, delimiter=",", skiprows=1, ndmin=2, converters=lambda v: float(v or "nan"))
        if a.size:
            cells[a[:, 0].astype(np.int64)] = np.nan_to_num(a[:, [3, 2, 4]])
    return cells


def tame(cells: np.ndarray, size: int = 4) -> np.ndarray:
    """Cells holding one bright star stand out as dots: bring them down to a few times their neighbourhood."""
    out = cells.copy()
    around = np.repeat(np.median(cells.reshape(-1, size**2, cells.shape[1]), axis=1), size**2, axis=0)
    limit = np.maximum(around[:, 1], np.median(cells[:, 1])) * 2.2
    over = np.maximum(cells[:, 1] / limit, 1)
    # keep the colour of the neighbourhood, not of the star
    scale = (cells[:, 1] / over) / np.maximum(around[:, 1], 1e-9)
    out[over > 1] = (around * scale[:, None])[over > 1]
    return out


def soften(img: np.ndarray, degrees: float) -> np.ndarray:
    """Blur by the same angle everywhere: wider across the rows nearer the poles, and round the seam at RA 0."""
    import cv2

    height, width = img.shape[:2]
    cell = 180 / height
    out = cv2.GaussianBlur(img, (1, 0), sigmaX=0.01, sigmaY=degrees / cell, borderType=cv2.BORDER_REPLICATE) if degrees / cell > 0.2 else img.copy()
    dec = np.radians(90 - (np.arange(height) + 0.5) * cell)
    for y in range(height):
        sigma = min(degrees / cell / max(np.cos(dec[y]), 1e-3), width / 8)
        if sigma < 0.2:
            continue
        pad = min(int(3 * sigma) + 1, width)
        line = np.concatenate([out[y, -pad:], out[y], out[y, :pad]])[None]
        out[y] = cv2.GaussianBlur(line, (0, 1), sigmaX=sigma, sigmaY=0.01)[0, pad:-pad]
    return out


def paint(cells: np.ndarray, width: int) -> np.ndarray:
    """The picture as 8-bit RGB. Brightness is squeezed so the bulge and the faint outer arms both show."""
    height, over = width // 2, 2
    ra = (np.arange(width * over) + 0.5) / (width * over) * 360
    dec = 90 - (np.arange(height * over) + 0.5) / (height * over) * 180
    img = np.empty((height, width, 3), np.float32)
    for y in range(height):
        rows = [cells[ang2pix_nest(NSIDE, ra, np.full(ra.shape, d))].reshape(width, over, 3).mean(1) for d in dec[y * over:(y + 1) * over]]
        img[y] = np.mean(rows, axis=0)
    img /= np.percentile(img[..., 1], 99.7)
    fine, mid, wide = soften(img, 0.07), soften(img, 0.3), soften(img, 1.0)
    # crowded sky keeps its detail; where there are few stars to a cell, single stars would show as grain, so it is smoothed
    crowd = np.clip((wide[..., 1:2] - 0.035) / 0.13, 0, 1)
    detail = np.clip((wide[..., 1:2] - 0.2) / 0.35, 0, 1)
    # nearby galaxies stand out from what is around them, and stay sharp too
    detail = np.maximum(detail, np.clip((mid[..., 1:2] / np.maximum(soften(img, 5.0)[..., 1:2], 1e-6) - 1.7) / 0.8, 0, 1))
    soft = wide * (1 - crowd) + mid * crowd
    soft = soft * (1 - detail) + fine * detail
    bp, g, rp = soft[..., 0], soft[..., 1], soft[..., 2]
    floor = np.percentile(g, 4)
    level = np.maximum(g - floor * 0.92, 0)
    shade = np.clip(np.arcsinh(level * 12) / np.arcsinh(12), 0, 1.12) ** 1.06
    # colour from BP against RP, a little stronger than life: blue-white arms, golden bulge, brown edges to the dust
    ratio = soften(np.log(np.maximum(bp, 1e-9) / np.maximum(rp, 1e-9)).astype(np.float32), 0.16)
    middle = np.median(ratio[level > np.percentile(level, 80)])
    warm = np.clip((middle + 0.16 - ratio) * 1.15, -0.75, 1.0)[..., None]
    cool, plain, gold = np.array([0.64, 0.81, 1.14]), np.array([0.95, 0.95, 1.0]), np.array([1.16, 0.86, 0.60])
    tint = np.where(warm < 0, plain + (cool - plain) * -warm / 0.75, plain + (gold - plain) * warm)
    noise = np.random.default_rng(4).uniform(-0.5, 0.5, shade.shape)[..., None]  # keeps smooth parts from showing steps
    return (np.clip(shade[..., None] * tint, 0, 1) * 255 + 0.5 + noise).clip(0, 255).astype(np.uint8)


def main(argv: list[str]) -> None:
    what, folder = argv[0], Path(argv[1])
    if what == "pull":
        pull(folder)
        return
    from PIL import Image

    cells = tame(load(folder))
    out = Path(argv[2])
    out.mkdir(parents=True, exist_ok=True)
    big = Image.fromarray(paint(cells, 4096))
    big.save(out / "milkyway-4k.webp", quality=80, method=6)
    big.resize((2048, 1024), Image.LANCZOS).save(out / "milkyway-2k.webp", quality=80, method=6)


if __name__ == "__main__":
    main(sys.argv[1:])
