# Star data format

`starmap-data export` writes these files to `web/public/data/`.

## manifest.json

```json
{
  "release": "gaiadr4",
  "ref_epoch": 2017.5,
  "created_utc": "2026-12-16T10:00:00+00:00",
  "byte_order": "little",
  "bands": [
    {"gmax": 6.5, "file": "stars_g6.5.bin", "count": 8123, "bytes": 471134},
    {"gmax": 8.0, "file": "stars_g8.bin", "count": 50211, "bytes": 2912238},
    {"gmax": 10.0, "file": "stars_g10.bin", "count": 401000, "bytes": 23258000}
  ],
  "columns": [{"name": "source_id", "dtype": "<i8"}, ...],
  "flags": {"colour_ok": 1, "phot_from_hipparcos": 2}
}
```

Bands are cumulative: `stars_g8.bin` holds every star with G < 8, including those in the 6.5 band. Load one band, not several.

`ref_epoch` is the date the positions are valid for (J2017.5 for DR4). Move stars to today's date with their proper motion.

## Band files

Column-major and little-endian, with N = `count` stars, sorted brightest first. Each column is N values of its type, and the columns follow one another in this order:

| Column | Type | Bytes each | Meaning |
|---|---|---|---|
| source_id | int64 | 8 | Gaia source ID. Negative = Hipparcos-only star (−HIP number). Read as `BigInt64Array`; never convert to `number` |
| ra | float64 | 8 | Right ascension, degrees, ICRS, at `ref_epoch` |
| dec | float64 | 8 | Declination, degrees |
| g | float32 | 4 | G magnitude (from Hipparcos for very bright stars) |
| bp_rp | float32 | 4 | Colour index; NaN if unknown |
| plx | float32 | 4 | Parallax, mas; NaN or ≤ 0 means no usable distance |
| plx_over_err | float32 | 4 | Parallax / its error; show a distance only when > 10 |
| pmra | float32 | 4 | Proper motion in RA × cos(dec), mas/yr |
| pmdec | float32 | 4 | Proper motion in Dec, mas/yr |
| rv | float32 | 4 | Radial velocity, km/s; NaN if none |
| rgb | uint32 | 4 | Display colour `0xRRGGBB`; white when colour is unreliable |
| hip | int32 | 4 | Hipparcos number, 0 if none |
| flags | uint8 | 1 | bit 0: colour reliable; bit 1: photometry from Hipparcos |

The byte offset of a column is N × (sum of the sizes of the columns before it). Every offset is a multiple of that column's size, so typed arrays can be made directly on the buffer:

```ts
const buf = await (await fetch("data/stars_g8.bin")).arrayBuffer();
const ids = new BigInt64Array(buf, 0, n);
const ra = new Float64Array(buf, 8 * n, n);
```

Missing numbers are NaN. A star needs only `ra`, `dec` and `g` to be drawn.

## Sky tiles (faint stars)

Stars fainter than G = 8 are not in the band files. They are cut into sky tiles that the website loads
only for the part of the sky in view, so millions of stars stay smooth:

| Level | Stars | Tile size | Loaded when the view is narrower than |
|---|---|---|---|
| 1 | 8 ≤ G < 10 | 15° | about 70° |
| 2 | 10 ≤ G < 12 | 7.5° | about 25° |
| 3 | 12 ≤ G < 13 | 3.75° | about 4° |

`tiles.json` lists every tile: `{"levels": [{"level", "gmin", "gmax", "size_deg", "stars",
"tiles": [{"id", "file", "count", "bytes", "centre": [ra, dec], "radius"}]}], "columns": [...]}`.
Each tile file (`tiles/L<level>/<id>.bin`) uses the same column layout as a band file.

Tile ids: the sky is cut into declination bands of the tile size; band `b` is cut into
`max(1, floor(360 · cos(centre dec) / size + 0.5))` RA cells; the id is `"<band>-<cell>"`.
`pipeline/starmap_data/tiles.py` and `web/src/data/tiles.ts` implement the same rule; a test checks they agree.

## Packed bands

The build adds smaller copies of the bands to the finished site (`web/scripts/pack.mjs`), which `web/src/data/pack.ts` reads back bit for bit. In each column all first bytes come first, then all second bytes, and so on; the result is compressed with zlib. They are named `data/pack/g<magnitude>.<fingerprint>.z`, so a browser can keep them for good.

There is one extra band with the stars brighter than magnitude 5, for the first sky. The list, a `manifest.json` with a `pack` for each band, is written into `index.html` as `#star-files`, next to `preload` links for the first files. If a packed file is missing or damaged, the site takes the plain one. The development server has no packed files and uses `manifest.json`.
