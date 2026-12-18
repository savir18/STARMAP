"""Constellation figures from d3-celestial (BSD-3-Clause, (c) 2015 Olaf Frohn)."""
from __future__ import annotations

ATTRIBUTION = ("Constellation lines and names from d3-celestial, Copyright (c) 2015, Olaf Frohn, "
               "BSD 3-Clause licence (github.com/ofrohn/d3-celestial).")


def _ra(lon: float) -> float:
    return round(lon % 360.0, 4)


def _ok(p) -> bool:
    return len(p) >= 2 and -180 <= p[0] <= 360 and -90 <= p[1] <= 90


def convert(lines_geojson: dict, names_geojson: dict) -> dict:
    names = {f["id"]: f for f in names_geojson.get("features", [])}
    out = []
    for f in lines_geojson.get("features", []):
        segs = f["geometry"]["coordinates"]
        if not all(_ok(p) for seg in segs for p in seg):
            continue
        meta = names.get(f["id"], {})
        props = meta.get("properties", {})
        point = meta.get("geometry", {}).get("coordinates")
        out.append({
            "id": f["id"],
            "name": props.get("en") or props.get("name") or f["id"],
            "genitive": props.get("gen", ""),
            "label": [_ra(point[0]), point[1]] if point else None,
            "lines": [[[_ra(p[0]), p[1]] for p in seg] for seg in segs],
        })
    return {"attribution": ATTRIBUTION, "constellations": out}


KINDS = {
    "gc": "globular cluster", "oc": "open cluster", "pn": "planetary nebula", "snr": "supernova remnant",
    "en": "emission nebula", "rn": "reflection nebula", "bn": "nebula", "dn": "dark nebula", "*": "star",
    "**": "double star", "ast": "asterism", "s": "galaxy", "s0": "galaxy", "sd": "galaxy",
    "e": "galaxy", "i": "galaxy", "sfr": "nebula (star-forming region)", "pos": "asterism", "sb": "galaxy", "g": "galaxy", "gx": "galaxy", "oc+en": "cluster with nebula",
}


def convert_messier(geojson: dict) -> dict:
    """Messier objects from d3-celestial's messier.json."""
    out = []
    for f in geojson.get("features", []):
        p = f.get("properties", {})
        lon, lat = f["geometry"]["coordinates"][:2]
        kind = KINDS.get(str(p.get("type", "")).lower(), "deep-sky object")
        out.append({"id": f["id"], "name": p.get("alt") or f["id"], "ngc": p.get("desig", ""),
                    "kind": kind, "mag": p.get("mag"), "size": p.get("dim", ""),
                    "ra": _ra(lon), "dec": lat})
    return {"attribution": ATTRIBUTION.replace("Constellation lines and names", "Messier catalogue data"), "objects": out}
