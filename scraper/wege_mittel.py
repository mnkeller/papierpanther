#!/usr/bin/env python3
"""
Stadtmittel fuer „Deine 15 Minuten“ (wege.html).

Wie viele ihrer Ziele erreichen die Menschen in Ingolstadt im Mittel in 15
Minuten zu Fuss? Die Seite stellt diese Zahl neben das Ergebnis der eigenen
Adresse („14 von 15, im Stadtmittel 10“). Gerechnet je Person aus den fertigen
Minuten je Zensus-Zelle (data/wege-zellen-<person>.json), gewichtet mit den
Menschen, um die es geht (Kind: unter 18, aeltere Person: ab 65, sonst alle).

Schreibt data/wege-mittel.js. Laeuft ohne Netz, auch am Ende von wege_bauen.py.
pruefen.py rechnet mit derselben Funktion nach.
"""
import base64
import json
import os

DATEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
GRENZE_MIN = 15


def lade(name):
    with open(os.path.join(DATEN, name), encoding="utf-8") as f:
        return json.load(f)


def gewichte(zellen, art):
    """Menschen je Zelle; geheim gehaltene Anteile (255) bekommen das Stadtmittel, wie in wege.js."""
    ew = zellen["einwohner"]
    if art == "einwohner":
        return ew
    bekannt = [(a, e) for a, e in zip(zellen[art], ew) if a != 255]
    mittel = sum(a * e for a, e in bekannt) / sum(e for _, e in bekannt)
    return [e * (mittel if a == 255 else a) / 100 for a, e in zip(zellen[art], ew)]


def rechne():
    zellen, wp = lade("wege-zellen.json"), lade("wege-personen.json")
    aus = {}
    for pid in wp["reihe"]:
        p = wp["personen"][pid]
        kats = lade(f"wege-zellen-{pid}.json")["kategorien"]
        w = gewichte(zellen, p["gewicht"])
        summe = 0.0
        for k in p["ziele"]:
            n1 = base64.b64decode(kats[k]["n1"])
            summe += sum(x for x, m in zip(w, n1) if m <= GRENZE_MIN)
        aus[pid] = {"mittel": round(summe / sum(w), 1), "ziele": len(p["ziele"])}
    return aus


def main():
    with open(os.path.join(DATEN, "wege-mittel.js"), "w", encoding="utf-8") as f:
        f.write("/* Erzeugt von scraper/wege_mittel.py: erreichte Ziele in 15 Minuten zu Fuss,\n"
                "   Mittel ueber alle Menschen (Zensus 2022), bei Tag. */\n"
                "window.WEGE_MITTEL = " + json.dumps(rechne(), ensure_ascii=False) + ";\n")


if __name__ == "__main__":
    main()
