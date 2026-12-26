#!/usr/bin/env python3
"""
Baut die kleinen Datendateien der Portalseiten (index, themen, ort, rathaus,
suche), damit keine davon die ganze feed.js (mehrere MB) laden muss.

    python3 portal_bauen.py

Ergebnis:
  data/portal.js  window.PORTAL_DATEN: Stadtbild (Bezirke, Donau, Orte als
                  Punkte), Zahlen fuer die kleinen Diagramme auf den Karten
                  der Kurz-erklaert-Seiten, neueste Eintraege je Themenbereich,
                  alle kommenden Termine
  data/suche.js   window.SUCHE_DATEN: Titel, Datum, Gremium, Stand und Orte
                  aller Eintraege mit Text oder Ort, dazu die Bebauungsplaene

Laeuft automatisch am Ende von feed_bauen.py mit; nach orte_bauen.py,
plaene_bauen.py oder themen_bauen.py noch einmal von Hand. pruefen.py baut
beide Dateien im Speicher nach und meldet, wenn sie veraltet sind.
Nur Python-Standardbibliothek.
"""

import collections
import json
import math
import os
import re

HIER = os.path.dirname(os.path.abspath(__file__))
DATEN_VZ = os.path.join(os.path.dirname(HIER), "data")
KOPF = "/* Automatisch erzeugt von scraper/portal_bauen.py — nicht haendisch aendern. */\n"

ROEMISCH = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
STADTBILD_BREITE = 1000
NEU_JE_BEREICH = 3

# Welche Eintraege gehoeren zu welchem Themenbereich? "link" ist der Filter auf
# beratungen.html, hinter dem man alle findet.
GELD_TITEL = re.compile(r"haushalt|konsolidierung|sparen|spar(plan|maßnahme)|kredit|stellenplan|investitionsprogramm|"
                        r"wirtschaftsplan|zuschuss|zuschüsse|gebühr|jahresabschluss|beteiligungsbericht", re.I)
BEREICHE = {
    "geld": lambda e: bool(GELD_TITEL.search(e["klartext_titel"])) or "Gebühren & Preise" in e["anlass"],
    "wohnen": lambda e: "Wohnen & Miete" in e["lebenslage"] or "Bauleitplanung" in e["anlass"],
    "energie": lambda e: "Klima & Umwelt" in e["anlass"],
    "unterwegs": lambda e: "Verkehrsplanung" in e["anlass"] or "Unterwegs" in e["lebenslage"],
}


def lade(name):
    with open(os.path.join(DATEN_VZ, name), encoding="utf-8") as f:
        return json.load(f)


def lade_js(name):
    """Von Hand gepflegte data/*.js (JavaScript, kein JSON): nur als Text."""
    with open(os.path.join(DATEN_VZ, name), encoding="utf-8") as f:
        return f.read()


def ringe(geometrie):
    return [geometrie["coordinates"]] if geometrie["type"] == "Polygon" else geometrie["coordinates"]


def stadtbild(orte):
    """Bezirke, Gewaesser und Orte in Bildpunkten, fertig fuer ein SVG."""
    bezirke = lade("bezirke.json")["features"]
    punkte = [p for f in bezirke for poly in ringe(f["geometry"]) for p in poly[0]]
    west, ost = min(p[0] for p in punkte), max(p[0] for p in punkte)
    sued, nord = min(p[1] for p in punkte), max(p[1] for p in punkte)
    kx = math.cos(math.radians((sued + nord) / 2))
    s = STADTBILD_BREITE / ((ost - west) * kx)
    hoehe = round((nord - sued) * s)

    def xy(lon, lat):
        return round((lon - west) * kx * s), round((nord - lat) * s)

    def pfad(poly):
        teile = []
        for ring in poly:
            folge = []
            for p in ring:
                q = xy(p[0], p[1])
                if not folge or q != folge[-1]:
                    folge.append(q)
            if len(folge) > 3:
                teile.append("M" + "L".join(f"{x} {y}" for x, y in folge) + "Z")
        return "".join(teile)

    def mitte(poly):
        """Schwerpunkt des aeusseren Rings"""
        r = [xy(p[0], p[1]) for p in poly[0]]
        a = cx = cy = 0
        for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
            k = x0 * y1 - x1 * y0
            a, cx, cy = a + k, cx + (x0 + x1) * k, cy + (y0 + y1) * k
        return (round(cx / (3 * a)), round(cy / (3 * a))) if a else r[0]

    flaechen = []
    for f in bezirke:
        polys = ringe(f["geometry"])
        groesste = max(polys, key=lambda p: len(p[0]))
        nr = ROEMISCH[int(f["properties"]["beznr"])]
        flaechen.append([nr, "".join(pfad(p) for p in polys), *mitte(groesste)])

    je_ort = collections.Counter(i for v in orte["eintraege"].values() for i in v["o"])
    tupfen = []
    for i, n in sorted(je_ort.items()):
        o = orte["orte"][i]
        x, y = xy(o[3] / 1e5, o[2] / 1e5)
        if 0 <= x <= STADTBILD_BREITE and 0 <= y <= hoehe:
            tupfen.append([x, y, n])
    tupfen.sort(key=lambda t: -t[2])
    return {"b": STADTBILD_BREITE, "h": hoehe, "bezirke": flaechen,
            "wasser": "".join(pfad(p) for p in lade("wasser.json")["polygone"]), "punkte": tupfen}


def kleine_diagramme():
    """Je Kurz-erklaert-Seite die paar Zahlen, die ihr Vorschaubild braucht."""
    hh = lade("haushalt.json")
    jahr = hh["jahre"][str(hh["aktuelles_jahr"])]
    ziel = lade("hsk_bericht.json")["konsolidierungsziel"]
    adressen = lade("waerme.json")["adressen"]["je_klasse"]
    eck = lade("beteiligungen.json")["eckdaten"]
    klima = lade("klima.json")["klima"]
    miete = re.search(r"basismiete:\s*\[(.*?)\n\s*\],", lade_js("miete.js"), re.S).group(1)
    stufen = [[int(a), float(w)] for a, _, w in re.findall(r"\[(\d+),\s*(\d+),\s*([\d.]+)\]", miete)]
    modal = re.search(r'id: "in23".*?fuss: (\d+), rad: (\d+), auto: (\d+), oev: (\d+)', lade_js("mobilitaet.js"))
    wohnen = re.search(r"haushalte: \{\s*2022: \{ gesamt: (\d+), eigentum: \d+, miete: (\d+)", lade_js("wohnen.js"))
    return {
        "haushalt": {"ein": round(jahr["summe_einnahmen"] / 1e6, 1), "aus": round(jahr["summe_ausgaben"] / 1e6, 1)},
        "hsk": [[j, round(-w / 1000, 1)] for j, w in zip(ziel["jahre"], ziel["kzv"])],
        "waerme": [adressen["netz"] + adressen["netz_spaeter"], adressen["gas_wp"], adressen["einzel"], adressen["ohne"]],
        "beteiligungen": [eck["unternehmen"], eck["mit_mehrheit"]],
        "klima": {"jahre": [[j["jahr"], j["heisse_tage"]] for j in klima["jahre"] if j["heisse_tage"] is not None],
                  "referenz": klima["referenz"]["heisse_tage"]},
        "miete": stufen,
        "mobilitaet": [int(x) for x in modal.groups()],   # zu Fuss, Rad, Auto, Bus und Bahn
        "wohnen": round(int(wohnen.group(2)) / int(wohnen.group(1)) * 100, 1),
    }


def _termin(t):
    from titelseite_bauen import _termin as basis
    d = basis(t)
    d["gremium"] = t["gremium"]
    return d


def bauen_portal(feed, orte):
    heute = feed["feed_gebaut_am"]
    mit_text = [e for e in feed["eintraege"] if not e["duenn"] and e["quelle"] != "bezirk_obb"]
    mit_text.sort(key=lambda e: (e["datum"], e["ref"]), reverse=True)
    neu = {}
    for key, passt in BEREICHE.items():
        # nur Vergangenes und Heutiges; jeder Vorgang einmal
        auswahl, titel = [], set()
        for e in mit_text:
            if e["datum"] <= heute and passt(e) and e["klartext_titel"] not in titel:
                titel.add(e["klartext_titel"])
                auswahl.append(e)
            if len(auswahl) == NEU_JE_BEREICH:
                break
        neu[key] = [{"ref": e["ref"], "titel": e["klartext_titel"], "titel_l": e["klartext_titel_leicht"],
                     "datum": e["datum"], "gremium": e["gremium"]} for e in auswahl]
    zaehler = collections.Counter(x for e in mit_text for x in e["lebenslage"] + e["anlass"])
    return {
        "stand": feed["daten_abgerufen_am"],
        "stadtbild": stadtbild(orte),
        "diagramme": kleine_diagramme(),
        "neu": neu,
        "anzahl": dict(sorted(zaehler.items())),
        "termine": [_termin(t) for t in feed.get("kommende_termine", [])
                    if t["datum"] >= heute and t.get("quelle") != "bezirk_obb"],
        "zahlen": {"eintraege": len(mit_text), "orte": len(orte["orte"]), "mit_ort": len(orte["eintraege"])},
    }


def bauen_suche(feed, orte):
    gremien, staende, bezirke, zeilen = [], [], [], []

    def nr(liste, wert):
        if wert not in liste:
            liste.append(wert)
        return liste.index(wert)

    eintraege = sorted(feed["eintraege"], key=lambda e: (e["datum"], e["ref"]), reverse=True)
    for e in eintraege:
        ort = orte["eintraege"].get(e["ref"], {}).get("o", [])
        if e["duenn"] and not ort:
            continue
        zeilen.append([
            e["ref"], e["klartext_titel"] or e["amtlicher_titel"], e["klartext_titel_leicht"] or 0,
            e["datum"], nr(gremien, e["gremium"]), nr(staende, e["stand"]),
            [nr(bezirke, b) for b in e["bezirk"] if b != "stadtweit"] or 0, ort or 0, 1 if e["duenn"] else 0,
        ])
    plaene = [[p["id"], p["nr"], p["name"], p["bezirk_name"] or "", p["status"]["schritt"]]
              + ([1] if p["status"].get("ergebnis_offen") else []) for p in lade("plaene.json")["plaene"]]
    return {
        "format": "eintraege: [ref, titel, titel in Einfacher Sprache, datum, gremium, stand, bezirke, "
                  "Ortsindizes in data/orte.js, 1 = nur Titel]. plaene: [id, nr, name, bezirk, schritt, 1 = Ergebnis nicht belegt]",
        "gremien": gremien, "staende": staende, "bezirke": bezirke, "eintraege": zeilen, "plaene": plaene,
    }


def als_js(name, daten):
    return KOPF + f"window.{name} = " + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n"


def dateien(feed):
    orte = lade("orte.json")
    return {"portal.js": als_js("PORTAL_DATEN", bauen_portal(feed, orte)),
            "suche.js": als_js("SUCHE_DATEN", bauen_suche(feed, orte))}


def schreiben(feed):
    for name, text in dateien(feed).items():
        pfad = os.path.join(DATEN_VZ, name)
        with open(pfad, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"Geschrieben: {pfad} ({os.path.getsize(pfad) // 1024} KB)")


if __name__ == "__main__":
    schreiben(lade("feed.json"))
