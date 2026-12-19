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
            "name": (props.get("name") or props.get("la") or props.get("en") or f["id"]).replace("\u2005", " "),
            "english": (props.get("en") or "").replace("\u2005", " "),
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


# Everyday names for famous objects that d3-celestial lists only by number or by a short name.
ALIASES = {
    "NGC 5139": ["Omega Centauri"], "NGC 104": ["47 Tucanae"], "NGC 869": ["Double Cluster"], "NGC 884": ["Double Cluster"],
    "NGC 3372": ["Carina Nebula", "Eta Carinae Nebula"], "Cr 39": ["Alpha Persei Cluster", "Melotte 20"],
    "Cr 256": ["Melotte 111"], "C 41": ["Melotte 25"], "NGC 2264": ["Christmas Tree Cluster", "Cone Nebula"],
    "NGC 2362": ["Tau Canis Majoris Cluster"], "NGC 6960": ["Veil Nebula", "Witch's Broom Nebula"],
    "NGC 6992": ["Veil Nebula"], "NGC 6995": ["Veil Nebula"], "NGC 7000": ["North America Nebula"],
    "NGC 2237": ["Rosette Nebula"], "NGC 2244": ["Rosette Nebula"], "NGC 253": ["Sculptor Galaxy", "Silver Coin Galaxy"],
    "NGC 5128": ["Centaurus A"], "NGC 2070": ["Tarantula Nebula", "30 Doradus"], "IC 2602": ["Theta Carinae Cluster"],
    "NGC 4755": ["Kappa Crucis Cluster"], "NGC 6231": ["Northern Jewel Box"], "NGC 2392": ["Eskimo Nebula", "Clownface Nebula"],
    "NGC 3242": ["Ghost of Jupiter"], "NGC 7662": ["Blue Snowball Nebula"], "NGC 7293": ["Helix Nebula"],
    "B 33": ["Horsehead Nebula"], "NGC 1499": ["California Nebula"],
    "PGC 17223": ["LMC"], "NGC 292": ["SMC"], "C 99": ["Coalsack"], "IC 1396": ["Elephant's Trunk Nebula"],
    "IC 1805": ["Heart Nebula"], "IC 1848": ["Soul Nebula"], "NGC 6888": ["Crescent Nebula"], "IC 5146": ["Cocoon Nebula"],
    "NGC 2359": ["Thor's Helmet"], "NGC 457": ["Owl Cluster", "ET Cluster"], "NGC 7789": ["Caroline's Rose"],
    "NGC 752": ["Caldwell 28"], "NGC 2451": ["Stinging Scorpion Cluster"], "NGC 3532": ["Wishing Well Cluster"],
    "NGC 6543": ["Cat's Eye Nebula"], "NGC 6826": ["Blinking Planetary"], "NGC 891": ["Silver Sliver Galaxy"],
    "NGC 4565": ["Needle Galaxy"], "NGC 2403": ["Caldwell 7"], "NGC 6822": ["Barnard's Galaxy"],
}

# Where the usual English name is better than d3-celestial's ("ω Cen Cluster" -> "Omega Centauri").
PREFERRED = {
    "NGC 5139": "Omega Centauri", "NGC 104": "47 Tucanae", "NGC 869": "Double Cluster (h Persei)",
    "NGC 884": "Double Cluster (χ Persei)", "NGC 3372": "Carina Nebula", "Cr 39": "Alpha Persei Cluster",
    "NGC 2362": "Tau Canis Majoris Cluster", "IC 434": "Horsehead Nebula region",
}

GALAXY_TYPES = {"s", "s0", "sd", "e", "i", "sb", "g", "gx", "gg"}


def convert_deepsky(dsos: dict, dsonames: dict, messier_ngc: set[str] | None = None) -> dict:
    """Searchable deep-sky list from d3-celestial's dsos.14.json and dsonames.json.

    Rows: [designation, name, kind, mag, size, ra, dec, aliases]. Messier objects are left out
    (they have their own file); dark nebulae are kept only when they have a name."""
    skip = {s.replace(" ", "").upper() for s in (messier_ngc or set())}
    rows = []
    for f in dsos.get("features", []):
        desig = str(f.get("id") or f.get("properties", {}).get("desig", "")).strip()
        p = f.get("properties", {})
        t = str(p.get("type", "")).lower()
        if not desig or desig.startswith("M ") or desig.replace(" ", "").upper() in skip:
            continue
        name = (dsonames.get(desig) or {}).get("name", "")
        aliases = [a for a in ALIASES.get(desig, []) if a != PREFERRED.get(desig)]
        if desig in PREFERRED:
            aliases = [n for n in [name] if n] + aliases
            name = PREFERRED[desig]
        if t == "dn" and not (name or aliases):
            continue
        lon, lat = f["geometry"]["coordinates"][:2]
        kind = "galaxy" if t in GALAXY_TYPES else KINDS.get(t, "deep-sky object")
        try:
            mag = round(float(p.get("mag")), 1)
            mag = None if mag >= 99 or mag <= 0 else mag
        except (TypeError, ValueError):
            mag = None
        rows.append([desig, name, kind, mag, str(p.get("dim", "") or ""), round(lon % 360.0, 3), round(lat, 3), aliases])
    rows.sort(key=lambda r: (r[3] is None, r[3] if r[3] is not None else 99))
    return {"attribution": ATTRIBUTION.replace("Constellation lines and names", "Deep-sky catalogue (NGC/IC and others)"),
            "columns": ["id", "name", "kind", "mag", "size", "ra", "dec", "aliases"], "objects": rows}
