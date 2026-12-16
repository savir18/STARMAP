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
