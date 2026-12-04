/* Zu klima-faden.html: das Klima als roter Faden.

   Reihenfolge: erst das Wetter (Ursache), dann das Ziel (Anspruch), dann
   Strom und Verkehr (Antwort). Die Jahres-Streifen aus Schritt 1 werden in
   Schritt 2 zu Saeulen der heissen Tage und in Schritt 3 zu Frosttagen; die
   Solar-Saeulen wechseln von Bestand (Schritt 6) auf Zubau (Schritt 7).

   Alle Zahlen aus data/klima.js. Selbst gerechnet ist nur das noetige
   Solar-Tempo in Schritt 7: (Ziel 2035 minus Bestand) durch die Jahre bis
   2035; der Zielwert ist im Fortschrittsbericht aus einem Diagramm abgelesen. */
(function () {
  "use strict";

  var D = window.KLIMA_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, fm = FD.fm;

  var K = D.klima, REF = K.referenz, B = D.bericht;
  var alle = K.jahre, volle = alle.filter(function (j) { return j.vollstaendig; });
  var offen = alle.filter(function (j) { return !j.vollstaendig; })[0];
  var erstes = volle[0], letztes = volle[volle.length - 1];

  var F = { text: "#16232b", grau: "#8f8779", soll: "#7b7466", prim: "#003e59", waerme: "#b6752f",
            strom: "#cf9a55", verkehr: "#2f7080", solar: "#cf9a55", laden: "#2f7080", offen: "#67000d" };
  var STREIFEN = ["#08306b", "#08519c", "#2171b5", "#4292c6", "#6baed6", "#9ecae1", "#c6dbef", "#deebf7",
    "#fee0d2", "#fcbba1", "#fc9272", "#fb6a4a", "#ef3b2c", "#cb181d", "#a50f15", "#67000d"];
  /* Dieselbe Skala wie auf klima.html: 0,35 Grad je Farbstufe. */
  function streifenFarbe(abw) {
    var i = Math.floor(abw / 0.35) + 8;
    return STREIFEN[Math.max(0, Math.min(STREIFEN.length - 1, i))];
  }
  function farbe(j) { return j.vollstaendig ? streifenFarbe(j.abweichung) : F.offen; }

  var X0 = 20, BREIT = 600, BASIS = 380, HOCH = 250;

  /* Beschriftung mit heller Unterlage, damit sie auf Saeulen lesbar bleibt. */
  function schild(m, key, x, y, txt, cls, anker) {
    var f = FD.schrift ? FD.schrift() : 1, w = txt.length * (cls === "d-wert" ? 7.4 : 6.3) * f + 10;
    var links = anker === "end" ? x - w + 4 : anker === "middle" ? x - w / 2 : x - 4;
    m.push(R(key + "-bg", links, y - 13 * f, w, 18 * f, "#ffffff", { oben: true, o: 0.86, rx: 4 }));
    m.push(T(key, x, y, txt, cls, anker));
  }

  /* Schritt 1: jedes Jahr ein Streifen. */
  function szeneStreifen() {
    var m = [], b = BREIT / volle.length;
    volle.forEach(function (j, i) {
      m.push(R("j-" + j.jahr, X0 + i * b, 80, b + 0.6, 250, farbe(j), { rx: 0 }));
      if (j.jahr % 10 === 0) m.push(T("jl-" + j.jahr, X0 + i * b + b / 2, 350, String(j.jahr), "d-klein", "middle"));
    });
    m.push(R("leg-k", X0, 388, 14, 14, STREIFEN[2]));
    m.push(T("leg-k-t", X0 + 22, 400, "kälter als im Mittel " + REF.von + "–" + REF.bis, "d-klein"));
    m.push(R("leg-w", X0 + 300, 388, 14, 14, STREIFEN[13]));
    m.push(T("leg-w-t", X0 + 322, 400, "wärmer", "d-klein"));
    return m;
  }

  /* Schritt 2 und 3: dieselben Jahre als Saeulen eines Kenntags. */
  function szeneTage(feld, max, refWert, refText, marken) {
    var m = [], n = alle.length, b = BREIT / n, k = HOCH / max;
    alle.forEach(function (j, i) {
      var h = (j[feld] || 0) * k;
      m.push(R("j-" + j.jahr, X0 + i * b, BASIS - h, Math.max(b - 1.6, 1), h, farbe(j), { rx: 1, o: j.vollstaendig ? 1 : 0.55 }));
      if (j.jahr % 10 === 0) m.push(T("jl-" + j.jahr, X0 + i * b + b / 2, BASIS + 20, String(j.jahr), "d-klein", "middle"));
    });
    var y = BASIS - refWert * k;
    m.push(L("ref", X0, y, X0 + BREIT, y, F.text, { dash: "4 4" }));
    schild(m, "ref-t", X0 + 4, y - 8, refText, "d-klein", "start");
    marken.forEach(function (j, nr) {
      var i = alle.indexOf(j), h = (j[feld] || 0) * k, rechts = i > n * 0.8;
      schild(m, "mk-" + nr, X0 + i * b + (rechts ? b : 0), BASIS - h - 10,
        j.jahr + (j.vollstaendig ? "" : " (bis " + j.bis.slice(0, 6) + ")") + ": " + fm(j[feld]), "d-wert", rechts ? "end" : "start");
    });
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }
  function hoechst(feld) { return volle.reduce(function (a, b) { return b[feld] > a[feld] ? b : a; }); }
  function tiefst(feld) { return volle.reduce(function (a, b) { return b[feld] < a[feld] ? b : a; }); }
  var heissMax = hoechst("heisse_tage"), frostMin = tiefst("frosttage"), frostMax = hoechst("frosttage");
  function szeneHeiss() {
    var marken = offen && offen.heisse_tage > heissMax.heisse_tage ? [offen] : [heissMax];
    return szeneTage("heisse_tage", Math.max(heissMax.heisse_tage, offen ? offen.heisse_tage : 0) * 1.15,
      REF.heisse_tage, "Mittel " + REF.von + "–" + REF.bis + ": " + fm(REF.heisse_tage, 1) + " Tage", marken);
  }
  function szeneFrost() {
    return szeneTage("frosttage", frostMax.frosttage * 1.12,
      REF.frosttage, "Mittel " + REF.von + "–" + REF.bis + ": " + fm(REF.frosttage, 0) + " Tage", [frostMin]);
  }

  /* Schritt 4: noetige und erreichte Minderung. */
  var thg = B.thg, quote = Math.round(thg.reduktion_erreicht_t_pro_jahr / thg.reduktion_erforderlich_t_pro_jahr * 100);
  function szeneZiel() {
    var s = BREIT / thg.reduktion_erforderlich_t_pro_jahr, m = [];
    m.push(T("z1-l", X0, 116, "Nötig für " + B.ziele.klimaneutral_stadt, "d-gross"));
    m.push(R("noetig", X0, 130, thg.reduktion_erforderlich_t_pro_jahr * s, 60, F.soll));
    m.push(T("z1-t", X0 + 12, 166, fm(thg.reduktion_erforderlich_t_pro_jahr) + " t CO₂ weniger im Jahr", "d-hell"));
    m.push(T("z2-l", X0, 246, "Erreicht", "d-gross"));
    m.push(R("erreicht", X0, 260, thg.reduktion_erreicht_t_pro_jahr * s, 60, F.prim));
    m.push(T("z2-t", X0 + 12, 296, fm(thg.reduktion_erreicht_t_pro_jahr) + " t CO₂ weniger im Jahr", "d-hell"));
    m.push(T("z2-q", X0 + thg.reduktion_erreicht_t_pro_jahr * s + 10, 296, quote + " %", "d-rot"));
    return m;
  }

  /* Schritt 5: wofuer die Energie gebraucht wird. */
  var en = B.endenergie, enSumme = en.gwh.reduce(function (s, x) { return s + x.gwh; }, 0);
  function anteil(name) {
    var x = en.gwh.filter(function (e) { return e.sektor === name; })[0];
    return x ? Math.round(x.gwh / enSumme * 100) : 0;
  }
  function szeneEnergie() {
    var s = BREIT / enSumme, m = [], x = X0, farben = { "Wärme": F.waerme, "Strom": F.strom, "Verkehr": F.verkehr };
    m.push(T("en-l", X0, 136, "Endenergie " + en.jahr + ": rund " + fm(enSumme) + " GWh", "d-gross"));
    en.gwh.forEach(function (e, i) {
      var w = e.gwh * s;
      m.push(R("en-" + i, x, 150, w - 2, 80, farben[e.sektor] || F.grau));
      m.push(T("en-n-" + i, x + 10, 186, e.sektor, "d-hell"));
      m.push(T("en-w-" + i, x + 10, 206, Math.round(e.gwh / enSumme * 100) + " %", "d-hell"));
      m.push(T("en-g-" + i, x + 2, 252, fm(e.gwh) + " GWh", "d-klein"));
      x += w;
    });
    return m;
  }

  /* Schritt 6 und 7: Solarleistung, erst Bestand, dann Zubau je Jahr. */
  var solar = D.solar.reihe.filter(function (z) { return z.jahr >= 2005; });
  var solarJetzt = solar[solar.length - 1];
  var solar2019 = solar.filter(function (z) { return z.jahr === 2019; })[0];
  var pvZiel = (B.strom.pv_ziel_2035_dach_kwp || 0) + (B.strom.pv_ziel_2035_freiflaeche_kwp || 0);
  var jahreBisZiel = B.ziele.klimaneutral_stadt - solarJetzt.jahr;
  var pvNoetig = pvZiel && jahreBisZiel > 0 ? (pvZiel - solarJetzt.bestand_kw) / jahreBisZiel : 0;
  function mw(kw, st) { return fm(kw / 1000, st == null ? 1 : st); }
  function szeneSolar(feld, max, marken, linie) {
    var m = [], n = solar.length, b = BREIT / n, k = HOCH / max;
    solar.forEach(function (z, i) {
      var h = z[feld] * k;
      m.push(R("pv-" + z.jahr, X0 + i * b + 2, BASIS - h, b - 4, h, F.solar, { o: z === solarJetzt ? 0.7 : 1 }));
      if (z.jahr % 5 === 0) m.push(T("pvl-" + z.jahr, X0 + i * b + b / 2, BASIS + 20, String(z.jahr), "d-klein", "middle"));
    });
    m.push(T("pvl-jetzt", X0 + BREIT - b / 2, BASIS + 41, "(" + solarJetzt.jahr + " läuft noch)", "d-klein", "end"));
    marken.forEach(function (z, nr) {
      var i = solar.indexOf(z), h = z[feld] * k;
      m.push(T("pvm-" + nr, X0 + i * b + (i > n * 0.8 ? b : b / 2), BASIS - h - 8, z.jahr + ": " + mw(z[feld]) + " MW",
        "d-wert", i > n * 0.8 ? "end" : "middle"));
    });
    if (linie) {
      var y = BASIS - linie.wert * k;
      m.push(L("pv-ziel", X0, y, X0 + BREIT, y, "#b00e2b", { dash: "5 4", sw: 1.6 }));
      m.push(T("pv-ziel-t", X0, y - 8, linie.text, "d-rot"));
    }
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }
  function szeneSolarBestand() {
    return szeneSolar("bestand_kw", solarJetzt.bestand_kw * 1.15, [solar2019, solarJetzt], null);
  }
  function szeneSolarZubau() {
    var max = Math.max(pvNoetig, solarJetzt.zubau_kw) * 1.15;
    return szeneSolar("zubau_kw", max, [solarJetzt],
      pvNoetig ? { wert: pvNoetig, text: "Rechnerisch nötig bis " + B.ziele.klimaneutral_stadt + ": rund " + mw(pvNoetig, 0) + " MW im Jahr" } : null);
  }

  /* Schritt 8: Ladepunkte. */
  var LD = D.laden, V = B.verkehr;
  var sprung = LD.reihe.reduce(function (a, b) { return b.zubau > a.zubau ? b : a; });
  function szeneLaden() {
    var m = [], n = LD.reihe.length, b = BREIT / n, last = LD.reihe[n - 1], k = HOCH / (last.bestand * 1.15);
    LD.reihe.forEach(function (z, i) {
      var h = z.bestand * k;
      m.push(R("ld-" + z.jahr, X0 + i * b + 3, BASIS - h, b - 6, h, F.laden));
      if ((z.jahr % 5 === 0 && last.jahr - z.jahr > 2) || z === last) m.push(T("ldl-" + z.jahr, X0 + i * b + b / 2, BASIS + 20, String(z.jahr), "d-klein", "middle"));
    });
    var iS = LD.reihe.indexOf(sprung);
    m.push(T("ld-s", X0 + iS * b + b / 2, BASIS - sprung.bestand * k - 8, sprung.jahr + ": +" + fm(sprung.zubau), "d-wert", "end"));
    m.push(T("ld-j", X0 + BREIT, BASIS - last.bestand * k - 8, fm(last.bestand), "d-wert", "end"));
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var waermste = volle.slice().sort(function (a, b) { return b.mitteltemperatur - a.mitteltemperatur; }).slice(0, 5)
    .map(function (z) { return z.jahr; }).sort();
  var alleNach2000 = waermste.every(function (j) { return j >= 2000; });
  var dwd = "Deutscher Wetterdienst, Station " + K.station + ".";

  var SCHRITTE = [
    { h: "Jedes Jahr ein Streifen",
      p: ["Blau heißt kälter, rot wärmer als im Mittel der Jahre " + REF.von + " bis " + REF.bis + " (" + fm(REF.mitteltemperatur, 1) + " °C). " +
          letztes.jahr + " lag das Jahresmittel bei <strong>" + fm(letztes.mitteltemperatur, 1) + " °C</strong>.",
          "Die fünf wärmsten Jahre seit " + erstes.jahr + ": " + waermste.join(", ") + (alleNach2000 ? ". Alle liegen nach 2000." : ".")],
      ueber: "Ein Mittelwert bleibt abstrakt. Dieselben Jahre, gezählt in heißen Tagen:",
      titel: "Jahresmitteltemperatur " + erstes.jahr + " bis " + letztes.jahr,
      fuss: dwd + " Farbe: Abweichung vom Mittel " + REF.von + "–" + REF.bis + ".",
      szene: szeneStreifen },
    { h: "Mehr Tage über 30 Grad",
      p: ["Früher gab es im Schnitt <strong>" + fm(REF.heisse_tage, 1) + "</strong> heiße Tage im Jahr. " + letztes.jahr + " waren es " + fm(letztes.heisse_tage) + "." +
          (offen ? " " + offen.jahr + " sind es bis zum " + offen.bis + " schon <strong>" + fm(offen.heisse_tage) + "</strong>." : ""),
          "Jede Säule behält die Farbe ihres Streifens: Die roten Jahre sind auch die hohen."],
      ueber: "Und am anderen Ende des Thermometers?",
      titel: "Heiße Tage je Jahr (30 °C und mehr)",
      fuss: dwd + (offen ? " " + offen.jahr + " ist noch nicht abgeschlossen." : ""),
      szene: szeneHeiss },
    { h: "Weniger Tage mit Frost",
      p: ["Im Mittel " + REF.von + " bis " + REF.bis + " fror es an <strong>" + fm(REF.frosttage, 0) + "</strong> Tagen im Jahr. " + letztes.jahr + " waren es " + fm(letztes.frosttage) +
          ", im Jahr " + frostMin.jahr + " nur <strong>" + fm(frostMin.frosttage) + "</strong>."],
      ueber: "Auf diese Entwicklung hat der Stadtrat mit einem Ziel geantwortet.",
      titel: "Frosttage je Jahr (Tiefstwert unter 0 °C)",
      fuss: dwd + (offen ? " " + offen.jahr + " ist noch nicht abgeschlossen." : ""),
      szene: szeneFrost },
    { h: "Das Ziel: klimaneutral bis " + B.ziele.klimaneutral_stadt,
      p: ["So hat es der Stadtrat im Juni 2022 beschlossen, für die Verwaltung schon bis " + B.ziele.klimaneutral_verwaltung + ".",
          "Dafür müsste der Ausstoß jedes Jahr um " + fm(thg.reduktion_erforderlich_t_pro_jahr) + " Tonnen CO₂ sinken. Seit 2019 waren es im Schnitt <strong>" +
          fm(thg.reduktion_erreicht_t_pro_jahr) + " Tonnen</strong>, also " + quote + " % des nötigen Tempos."],
      ueber: "Wo müsste die Minderung herkommen?",
      titel: "CO₂-Minderung pro Jahr seit 2019, in Tonnen",
      fuss: "Fortschrittsbericht 2025 der Stabsstelle Klima, Bilanzjahr 2023, witterungsbereinigt. " + thg.anteil_industrie_2021 + " % des Ausstoßes kamen 2021 aus der Industrie.",
      szene: szeneZiel },
    { h: "Drei Blöcke: Wärme, Strom, Verkehr",
      p: ["Von der Energie, die Ingolstadt " + en.jahr + " verbraucht hat, entfielen <strong>" + anteil("Wärme") + " %</strong> auf Wärme, " +
          anteil("Strom") + " % auf Strom und " + anteil("Verkehr") + " % auf Verkehr.",
          "Für den größten Block gibt es einen eigenen Plan: den <a href=\"waerme.html\">Wärmeplan</a>."],
      ueber: "Beim Strom lässt sich der Umbau Jahr für Jahr nachzählen.",
      titel: "Wofür Ingolstadt Energie verbraucht",
      fuss: "Fortschrittsbericht 2025 der Stabsstelle Klima, gerundete Werte.",
      szene: szeneEnergie },
    { h: mw(solarJetzt.bestand_kw) + " Megawatt Solarleistung",
      p: ["Ende 2019 waren es " + mw(solar2019.bestand_kw) + " Megawatt. Heute sind es <strong>" + mw(solarJetzt.bestand_kw) + "</strong>, verteilt auf " +
          fm(solarJetzt.bestand_anzahl) + " Anlagen."],
      ueber: "Reicht dieses Tempo? Dieselben Säulen, jetzt nur das, was im Jahr dazukam:",
      titel: "Installierte Solarleistung am Jahresende, in Megawatt",
      fuss: "Marktstammdatenregister, Stand " + D.erzeugt_am.split("-").reverse().join(".") + ".",
      szene: szeneSolarBestand },
    { h: "Das Tempo steigt, die Marke liegt höher",
      p: [solarJetzt.jahr + " kamen bisher <strong>" + mw(solarJetzt.zubau_kw) + " Megawatt</strong> dazu, mehr als in jedem Jahr davor." +
          (pvZiel ? " Der Fortschrittsbericht rechnet für " + B.ziele.klimaneutral_stadt + " mit rund " + mw(pvZiel, 0) + " Megawatt." : ""),
          pvNoetig ? "Rechnet man den Abstand auf die verbleibenden " + jahreBisZiel + " Jahre um, wären das rund <strong>" + mw(pvNoetig, 0) + " Megawatt im Jahr</strong>." : ""],
      ueber: "Der dritte Block ist der Verkehr.",
      titel: "Neu in Betrieb genommene Solarleistung je Jahr, in Megawatt",
      fuss: "Marktstammdatenregister. Die rote Linie ist eigene Rechnung; der Zielwert ist im Fortschrittsbericht 2025 aus einem Diagramm abgelesen.",
      szene: szeneSolarZubau },
    { h: fm(LD.ladepunkte) + " öffentliche Ladepunkte",
      p: ["Der Sprung " + sprung.jahr + " (plus " + fm(sprung.zubau) + ") kommt vor allem von Ladepunkten in öffentlichen Parkhäusern.",
          "Zum Vergleich: In Ingolstadt sind " + fm(V.pkw_bestand) + " Pkw zugelassen. Bis 2035 sollen " + fm(V.e_fahrzeuge_ziel_2035) + " davon elektrisch fahren."],
      ueber: "",
      titel: "Öffentliche Ladepunkte, Bestand am Jahresende",
      fuss: "Ladesäulenregister der Bundesnetzagentur, Stand " + LD.stand + ". Gezählt sind Ladepunkte, die heute in Betrieb sind.",
      szene: szeneLaden },
  ];
  SCHRITTE.forEach(function (s) { s.p = s.p.filter(Boolean); });

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: "Jedes Jahr ist ein Streifen",
      p: ["Blau heißt: Das Jahr war kälter als früher.",
          "Rot heißt: Das Jahr war wärmer als früher.",
          "Früher heißt hier: die Jahre " + REF.von + " bis " + REF.bis + ".",
          "Im Jahr " + letztes.jahr + " war es im Durchschnitt <strong>" + fm(letztes.mitteltemperatur, 1) + " Grad</strong> warm."],
      ueber: "Wie viele sehr heiße Tage gab es?" },
    { h: "Es gibt mehr heiße Tage",
      p: ["Ein heißer Tag hat 30 Grad oder mehr.",
          "Früher gab es ungefähr <strong>" + fm(REF.heisse_tage, 1) + "</strong> heiße Tage im Jahr.",
          "Im Jahr " + letztes.jahr + " waren es " + fm(letztes.heisse_tage) + ".",
          offen ? "Im Jahr " + offen.jahr + " sind es bis jetzt schon <strong>" + fm(offen.heisse_tage) + "</strong>." : ""],
      ueber: "Und wie ist es mit der Kälte?" },
    { h: "Es gibt weniger Tage mit Frost",
      p: ["Frost heißt: Es ist kälter als 0 Grad.",
          "Früher gab es ungefähr <strong>" + fm(REF.frosttage, 0) + "</strong> Frost-Tage im Jahr.",
          "Im Jahr " + letztes.jahr + " waren es " + fm(letztes.frosttage) + ". Im Jahr " + frostMin.jahr + " waren es nur <strong>" + fm(frostMin.frosttage) + "</strong>."],
      ueber: "Der Stadtrat hat deshalb ein Ziel beschlossen." },
    { h: "Das Ziel: klima-neutral bis " + B.ziele.klimaneutral_stadt,
      p: ["Klima-neutral heißt: Die Stadt schadet dem Klima nicht mehr.",
          "Das hat der Stadtrat im Juni 2022 beschlossen.",
          "Dafür muss jedes Jahr weniger CO₂ in die Luft kommen. CO₂ ist ein Gas. Es macht die Erde wärmer.",
          "Bis jetzt geht es langsamer als nötig. Die Stadt schafft <strong>" + quote + " Prozent</strong> von dem, was jedes Jahr nötig ist."],
      ueber: "Wo kann man CO₂ sparen?" },
    { h: "Drei Bereiche: Wärme, Strom, Verkehr",
      p: ["Ingolstadt braucht Energie für 3 Bereiche.",
          "Am meisten für Wärme: <strong>" + anteil("Wärme") + " Prozent</strong>.",
          "Für Strom: " + anteil("Strom") + " Prozent. Für Verkehr: " + anteil("Verkehr") + " Prozent.",
          "Für die Wärme gibt es einen eigenen Plan: den <a href=\"waerme.html\">Wärme-Plan</a>."],
      ueber: "Beim Strom kann man gut zählen, was sich ändert." },
    { h: "Immer mehr Strom aus Sonne",
      p: ["Solar-Anlagen machen Strom aus Sonnen-Licht.",
          "In Ingolstadt gibt es heute <strong>" + fm(solarJetzt.bestand_anzahl) + "</strong> Solar-Anlagen.",
          "Zusammen haben sie eine Leistung von " + mw(solarJetzt.bestand_kw) + " Megawatt. Ende 2019 waren es " + mw(solar2019.bestand_kw) + " Megawatt."],
      ueber: "Wie schnell kommen neue Anlagen dazu?" },
    { h: "Es kommen mehr Anlagen dazu als früher",
      p: ["Im Jahr " + solarJetzt.jahr + " sind bis jetzt <strong>" + mw(solarJetzt.zubau_kw) + " Megawatt</strong> dazu-gekommen. Das ist mehr als in jedem Jahr davor.",
          pvZiel ? "Ein Bericht von der Stadt rechnet für das Jahr " + B.ziele.klimaneutral_stadt + " mit ungefähr " + mw(pvZiel, 0) + " Megawatt." : "",
          pvNoetig ? "Dafür müssten jedes Jahr ungefähr <strong>" + mw(pvNoetig, 0) + " Megawatt</strong> dazu-kommen. Das haben wir selbst ausgerechnet." : ""],
      ueber: "Der dritte Bereich ist der Verkehr." },
    { h: fm(LD.ladepunkte) + " Lade-Punkte für Elektro-Autos",
      p: ["An einem Lade-Punkt kann man ein Elektro-Auto laden.",
          "Im Jahr " + sprung.jahr + " sind besonders viele dazu-gekommen: " + fm(sprung.zubau) + ". Viele davon sind in Park-Häusern.",
          "In Ingolstadt gibt es " + fm(V.pkw_bestand) + " Autos. Bis zum Jahr 2035 sollen " + fm(V.e_fahrzeuge_ziel_2035) + " davon Elektro-Autos sein."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    "Es wird wärmer, die Stadt will bis " + B.ziele.klimaneutral_stadt + " klimaneutral sein. " +
    SCHRITTE.length + " Schritte vom Wetter über das Ziel bis zu dem, was sich zählen lässt.",
    ledeLeicht: "In Ingolstadt wird es wärmer. Die Stadt will dem Klima bis zum Jahr " + B.ziele.klimaneutral_stadt + " nicht mehr schaden. Hier steht in " + SCHRITTE.length + " Schritten, was man dazu zählen kann.",
  });
})();
