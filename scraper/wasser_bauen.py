#!/usr/bin/env python3
"""
Holt Donau, Baggerseen und Weiher aus der eigenen Grundkarte, fuer das
Stadtbild auf der Startseite.

    pip install pmtiles mapbox-vector-tile shapely
    python3 scraper/wasser_bauen.py

Nur selten noetig, naemlich wenn karte_bauen.py die Grundkarte neu geschnitten
hat. Das Ergebnis liest portal_bauen.py, das ohne Zusatzpakete auskommt.

Daten: (c) OpenStreetMap-Mitwirkende, ODbL; Protomaps Basemap.
Ergebnis: data/wasser.json (Polygone, WGS84, auf rund 15 m vereinfacht)
"""
import gzip
import json
import math
import os

import mapbox_vector_tile
from pmtiles.reader import MmapSource, Reader
from shapely import make_valid
from shapely.geometry import box, shape
from shapely.ops import transform, unary_union

HIER = os.path.dirname(os.path.abspath(__file__))
DATEN = os.path.join(os.path.dirname(HIER), "data")
KARTE = os.path.join(os.path.dirname(HIER), "karten", "ingolstadt.pmtiles")
ZOOM = 13
RAHMEN = (11.29, 48.68, 11.53, 48.835)   # Stadtgebiet mit etwas Rand
MIN_FLAECHE_M2 = 25000                   # kleinere Weiher fallen im Stadtbild nicht auf
GRAD = 111195.0


def kachel(lon, lat):
    n = 2 ** ZOOM
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return int((lon + 180) / 360 * n), int(y)


def main():
    west, sued, ost, nord = RAHMEN
    x0, y0 = kachel(west, nord)
    x1, y1 = kachel(ost, sued)
    n, teile = 2 ** ZOOM, []
    with open(KARTE, "rb") as f:
        leser = Reader(MmapSource(f))
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                roh = leser.get(ZOOM, x, y)
                if not roh:
                    continue
                if roh[:2] == b"\x1f\x8b":
                    roh = gzip.decompress(roh)
                ebene = mapbox_vector_tile.decode(roh, default_options={"y_coord_down": True}).get("water")
                if not ebene:
                    continue
                e = ebene["extent"]

                def welt(px, py, z=None, x=x, y=y, e=e):
                    lon = (x + px / e) / n * 360 - 180
                    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / e) / n))))
                    return lon, lat

                for merkmal in ebene["features"]:
                    g = shape(merkmal["geometry"])
                    if "Polygon" in g.geom_type:
                        teile.append(transform(lambda a, b, z=None: tuple(zip(*(welt(p, q) for p, q in zip(a, b))))
                                               if hasattr(a, "__iter__") else welt(a, b), make_valid(g)))
    alles = unary_union(teile).intersection(box(*RAHMEN)).simplify(15 / GRAD)
    m2 = GRAD * GRAD * math.cos(math.radians(48.76))
    polygone = [g for g in getattr(alles, "geoms", [alles]) if g.geom_type == "Polygon" and g.area * m2 >= MIN_FLAECHE_M2]
    polygone.sort(key=lambda g: -g.area)

    def ring(r):
        return [[round(a, 5), round(b, 5)] for a, b in r.coords]

    daten = {
        "erzeugt_von": "scraper/wasser_bauen.py",
        "quelle": "© OpenStreetMap-Mitwirkende, ODbL 1.0 (openstreetmap.org/copyright), ueber Protomaps",
        "polygone": [[ring(g.exterior)] + [ring(i) for i in g.interiors if i.length * GRAD > 400] for g in polygone],
    }
    ziel = os.path.join(DATEN, "wasser.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"{len(polygone)} Gewaesser, {os.path.getsize(ziel) // 1024} KB: {ziel}")


if __name__ == "__main__":
    main()
