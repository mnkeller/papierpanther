#!/usr/bin/env python3
"""
Baut data/titelseite.js fuer die Startseite (index.html).

Die Startseite soll nicht die ganze feed.js (mehrere MB) laden. Sie braucht
nur: die redaktionell gewaehlten Titelgeschichten (data/titelseite.json),
je Stadtbezirk den naechsten Termin und die neuesten Themen, die naechsten
Sitzungen und ein paar Zahlen. Das alles steht hier, aus feed.json
zusammengezogen.

    python3 titelseite_bauen.py

Laeuft automatisch am Ende von feed_bauen.py mit. pruefen.py baut die Datei
im Speicher nach und meldet, wenn sie veraltet ist oder die Auswahl auf
fehlende Eintraege zeigt.
"""

import json
import os
import re

HIER = os.path.dirname(os.path.abspath(__file__))
DATEN_VZ = os.path.join(os.path.dirname(HIER), "data")

NEUESTE_JE_BEZIRK = 4
TERMINE = 6
KOPF = "/* Automatisch erzeugt von scraper/titelseite_bauen.py aus data/titelseite.json und data/feed.json — nicht haendisch aendern. */\n"


def _punkt(e):
    """Was die Startseite von einem Eintrag zeigt: Titel, Text, Stand, Original."""
    return {
        "titel": e.get("klartext_titel") or e["amtlicher_titel"],
        "titel_leicht": e.get("klartext_titel_leicht") or "",
        "text": e.get("klartext") or "",
        "text_leicht": e.get("klartext_leicht") or "",
        "stand": e["stand"],
        "status": e.get("status") or "",
        "gremium": e["gremium"],
        "datum": e["datum"],
        "url": e.get("vorlage_url") or e.get("sitzung_url") or "",
    }


def _termin(t):
    ort = t.get("ort") or ""
    if re.match(r"^\s*-.*-\s*$", ort):   # "- geplanter Sitzungstermin -" ist kein Ort
        ort = ""
    return {
        "datum": t["datum"],
        "zeit": t.get("zeit") or "",
        "ort": ort,
        # "Sitzung des Stadtrates", aber "Buergerversammlung III - Nordost"
        "name": ("Sitzung " + t["artikel"] + " " + t["gremium"])
                if t.get("artikel") and not t["gremium"].startswith("Bürgerversammlung") else t["gremium"],
        "quelle": t.get("quelle") or "",
        "url": t.get("tagesordnung_url") or "",
    }


def bauen(feed, eingabe):
    """Gibt das Datenobjekt fuer window.TITELSEITE zurueck. Wirft ValueError,
    wenn die Auswahl auf Eintraege zeigt, die es nicht (mehr) gibt."""
    eintraege = feed["eintraege"]
    nach_ref = {e["ref"]: e for e in eintraege}
    heute = feed["feed_gebaut_am"]

    # --- Titelgeschichten
    kennung = eingabe["sitzung_kennung"]
    der_sitzung = [e for e in eintraege if e.get("sitzung_kennung") == kennung]
    if not der_sitzung:
        raise ValueError(f"Sitzung {kennung} steht nicht in feed.json")
    geschichten = []
    for g in eingabe["geschichten"]:
        fehlen = [r for r in g["refs"] if r not in nach_ref]
        if fehlen:
            raise ValueError(f"Titelgeschichte {g['titel']!r}: unbekannte Eintraege {fehlen}")
        neu = {k: g[k] for k in ("titel", "text", "titel_leicht", "text_leicht")}
        neu["zahlen"] = g.get("zahlen", [])
        neu["faden"] = g.get("faden", "")
        neu["punkte"] = [_punkt(nach_ref[r]) for r in g["refs"]]
        geschichten.append(neu)
    protokoll_da = any(e.get("niederschrift_url") for e in der_sitzung)

    # --- Wann kam das juengste Stadtrats-Protokoll?
    mit_protokoll = [e["datum"] for e in eintraege
                     if e.get("quelle") == "stadt" and e.get("niederschrift_url")]

    # --- Je Stadtbezirk: naechster Termin und neueste Themen
    stadtbezirke = [b for b in feed["achsen"]["bezirk"] if re.match(r"^[IVX]+-", b)]
    termine_alle = [t for t in feed.get("kommende_termine", []) if t["datum"] >= heute]
    bezirke = {}
    for b in stadtbezirke:
        eigene = [e for e in eintraege
                  if b in e["bezirk"] and "stadtweit" not in e["bezirk"]
                  and not e["duenn"] and e.get("quelle") != "bezirk_obb"]
        eigene.sort(key=lambda e: (e["datum"], e["ref"]), reverse=True)
        termin = next((t for t in termine_alle
                       if t.get("quelle") == "bza" and t["gremium"].endswith(b)), None)
        # Buergerversammlungen fuehrt das Portal als Stadt-Termin ("Buergerversammlung III - Nordost")
        roem = b.split("-")[0]
        versammlung = next((t for t in termine_alle
                            if "Bürgerversammlung" in t["gremium"]
                            and re.search(r"\b" + roem + r"\b", t["gremium"])), None)
        bezirke[b] = {
            "termin": _termin(termin) if termin else None,
            "versammlung": _termin(versammlung) if versammlung else None,
            "neueste": [_punkt(e) for e in eigene[:NEUESTE_JE_BEZIRK]],
        }

    st = feed["statistik"]
    return {
        "stand": feed["daten_abgerufen_am"],
        "sitzung": {
            "kennung": kennung,
            "datum": der_sitzung[0]["datum"],
            "gremium": der_sitzung[0]["gremium"],
            "themen": len(der_sitzung),
            "protokoll_da": protokoll_da,
        },
        "titel": eingabe["titel"],
        "titel_leicht": eingabe["titel_leicht"],
        "geschichten": geschichten,
        "letztes_protokoll": max(mit_protokoll) if mit_protokoll else "",
        "bezirke": bezirke,
        "termine": [_termin(t) for t in termine_alle if t.get("quelle") != "bezirk_obb"][:TERMINE],
        "zahlen": {
            "mit_text": st["tops_kuratiert"] - (st.get("duenn") or 0),
            "seit": feed["zeitraum"]["von"],
        },
    }


def als_js(daten):
    return KOPF + "window.TITELSEITE = " + json.dumps(daten, ensure_ascii=False) + ";\n"


def lade_eingabe():
    with open(os.path.join(DATEN_VZ, "titelseite.json"), encoding="utf-8") as f:
        return json.load(f)


def schreiben(feed):
    daten = bauen(feed, lade_eingabe())
    pfad = os.path.join(DATEN_VZ, "titelseite.js")
    with open(pfad, "w", encoding="utf-8") as f:
        f.write(als_js(daten))
    print(f"Geschrieben: {pfad} ({os.path.getsize(pfad) // 1024} KB)")


def main():
    with open(os.path.join(DATEN_VZ, "feed.json"), encoding="utf-8") as f:
        schreiben(json.load(f))


if __name__ == "__main__":
    main()
