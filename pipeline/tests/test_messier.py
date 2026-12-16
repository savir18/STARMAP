from starmap_data.constellations import convert_messier

SRC = {"features": [
    {"id": "M1", "properties": {"name": "M1", "desig": "NGC 1952", "alt": "Crab Nebula", "type": "snr", "mag": 8.4, "dim": "6x4"},
     "geometry": {"type": "Point", "coordinates": [83.625, 22.0167]}},
    {"id": "M31", "properties": {"name": "M31", "desig": "NGC 224", "alt": "Andromeda Galaxy", "type": "sb", "mag": 3.4, "dim": "178x63"},
     "geometry": {"type": "Point", "coordinates": [-169.32, 41.27]}},
]}


def test_messier_converted():
    out = convert_messier(SRC)
    m31 = out["objects"][1]
    assert m31["id"] == "M31" and m31["name"] == "Andromeda Galaxy" and m31["ngc"] == "NGC 224"
    assert m31["ra"] == 190.68 and m31["kind"] == "galaxy"
    assert out["objects"][0]["kind"] == "supernova remnant"
    assert "Olaf Frohn" in out["attribution"]
