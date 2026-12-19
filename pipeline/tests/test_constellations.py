from starmap_data.constellations import convert

LINES = {"features": [
    {"id": "Ori", "geometry": {"type": "MultiLineString",
                               "coordinates": [[[-171.2, 7.4], [88.8, 7.4]], [[83.0, -0.3], [84.1, -1.2]]]}},
    {"id": "Bad", "geometry": {"type": "MultiLineString", "coordinates": [[[0.0, 95.0], [1.0, 1.0]]]}},
]}
NAMES = {"features": [
    {"id": "Ori", "properties": {"name": "Orion", "en": "Orion", "gen": "Orionis"},
     "geometry": {"type": "Point", "coordinates": [-77.0, 5.0]}},
]}


def test_convert_normalises_ra_and_attaches_names():
    out = convert(LINES, NAMES)
    ori = out["constellations"][0]
    assert ori["id"] == "Ori" and ori["name"] == "Orion"
    assert ori["lines"][0][0] == [188.8, 7.4]
    assert ori["label"] == [283.0, 5.0]


def test_invalid_coordinates_dropped():
    out = convert(LINES, NAMES)
    assert all(c["id"] != "Bad" for c in out["constellations"])


def test_attribution_kept():
    assert "Olaf Frohn" in convert(LINES, NAMES)["attribution"]


def test_deepsky_keeps_named_objects_and_skips_messier_duplicates():
    from starmap_data.constellations import convert_deepsky
    f = lambda i, t, mag, lon, lat: {"id": i, "properties": {"desig": i, "type": t, "mag": mag, "dim": "10"},
                                     "geometry": {"type": "Point", "coordinates": [lon, lat]}}
    dsos = {"features": [f("NGC 5139", "gc", 3.7, -158.3, -47.48), f("NGC 224", "s", 3.4, 10.68, 41.27),
                         f("M 45", "oc", 1.2, 56.75, 24.12), f("B 999", "dn", 99, 10, 10), f("B 33", "dn", 99, 85.24, -2.46)]}
    out = convert_deepsky(dsos, {"NGC 5139": {"name": "ω Cen Cluster"}}, {"NGC 224"})
    rows = {r[0]: r for r in out["objects"]}
    assert set(rows) == {"NGC 5139", "B 33"}
    assert rows["NGC 5139"][1] == "Omega Centauri" and "ω Cen Cluster" in rows["NGC 5139"][7]
    assert rows["NGC 5139"][2] == "globular cluster" and abs(rows["NGC 5139"][5] - 201.7) < 0.01
    assert rows["B 33"][3] is None and rows["B 33"][7] == ["Horsehead Nebula"]
