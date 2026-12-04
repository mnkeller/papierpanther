/* Zu beteiligungen-faden.html: die Unternehmen der Stadt als roter Faden.

   Neun Zeilen, je Alltagsbereich eine, zeigen erst das Jahresergebnis und
   dann die Kredite. Danach folgt der Weg des Verlusts von Bussen, Baedern
   und Eishallen: von der Verrechnung mit dem Energiegewinn bis zur Einlage
   aus dem Haushalt, erst fuer ein Jahr, dann als Reihe. Am Ende stehen alle
   Zahlungen der Stadt den Rueckfluessen gegenueber.

   Alle Zahlen aus data/beteiligungen.js (Beteiligungsbericht 2026,
   Berichtsjahr 2025, Betraege dort in TEUR). Eigene Rechnung ist nur der
   Saldo im letzten Schritt, wie auf beteiligungen.html. */
(function () {
  "use strict";

  var D = window.BETEILIGUNGEN_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, fm = FD.fm, E = D.eckdaten;

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", prim: "#003e59", plus: "#2f7080", e3: "#6ba0ac",
            minus: "#b6752f", rot: "#b00e2b" };
  function mio(teur, st) { return fm(teur / 1000, st == null ? 1 : st) + " Mio. €"; }
  function vz(teur) { return (teur > 0 ? "+" : teur < 0 ? "−" : "") + fm(Math.abs(teur) / 1000, 1); }

  var X0 = 20, BREIT = 600;
  var bereiche = D.bereiche.slice().sort(function (a, b) { return b.ergebnis_teur - a.ergebnis_teur; });
  function bereich(id) { return bereiche.filter(function (b) { return b.id === id; })[0]; }
  var plusB = bereiche.filter(function (b) { return b.ergebnis_teur > 0; });
  var kreditMax = Math.max.apply(null, bereiche.map(function (b) { return b.kredite_teur; }));
  var kreditTop = bereiche.slice().sort(function (a, b) { return b.kredite_teur - a.kredite_teur; });

  /* ---- Schritt 1 und 2: neun Zeilen ------------------------------------- */
  function szeneZeilen(art) {
    var m = [], AB = 50, PITCH = 36, NULLX = art === "ergebnis" ? 380 : 230;
    var s = art === "ergebnis" ? 9.2 / 1000 : (BREIT - 230 - 90) / kreditMax;
    bereiche.forEach(function (b, i) {
      var y = AB + i * PITCH, v = art === "ergebnis" ? b.ergebnis_teur : b.kredite_teur, w = Math.abs(v) * s;
      m.push(T("zn" + i, X0, y + 13, b.name, "d-klein"));
      m.push(R("zb" + i, v >= 0 ? NULLX : NULLX - w, y, Math.max(w, 1.5), 18, art === "kredite" ? F.prim : v >= 0 ? F.plus : F.minus));
      var lx = v >= 0 ? NULLX + w + 8 : NULLX - w - 8, xRef = NULLX + D.kernhaushalt.schulden_teur * s;
      /* Wert nicht auf die Vergleichslinie setzen. */
      if (art === "kredite" && lx < xRef + 4 && lx + 40 > xRef) lx = xRef + 8;
      m.push(T("zw" + i, lx, y + 14, art === "ergebnis" ? vz(v) : fm(v / 1000, 0), "d-wert", v >= 0 ? "start" : "end"));
    });
    m.push(L("z-null", NULLX, AB - 10, NULLX, AB + bereiche.length * PITCH - 8, F.grau));
    if (art === "kredite") {
      var xr = NULLX + D.kernhaushalt.schulden_teur * s;
      m.push(L("z-ref", xr, AB - 10, xr, AB + bereiche.length * PITCH - 8, F.rot, { dash: "4 4", sw: 1.6 }));
      m.push(T("z-ref-t", X0 + BREIT, AB + bereiche.length * PITCH + 14, "Schulden im Kernhaushalt: " + mio(D.kernhaushalt.schulden_teur, 0), "d-rot", "end"));
    }
    return m;
  }

  /* ---- Schritt 3: vom Verlust zur Einlage ------------------------------- */
  var W = D.waage, jahre = W.jahre, LETZT = jahre.filter(function (j) { return !j.prognose; }).pop(), PROG = jahre.filter(function (j) { return j.prognose; })[0];
  var U = LETZT.ueberleitung;
  function szeneTreppe() {
    var m = [], s = BREIT / 1000 / 31, AB = 54, PITCH = 62, x = LETZT.verlust;
    function stufe(i, name, von, bis, farbe, wert, cls) {
      var y = AB + i * PITCH;
      m.push(T("tn" + i, X0, y, name, cls || "d-klein"));
      m.push(R("tb" + i, X0 + von * s, y + 8, Math.max((bis - von) * s, 2), 24, farbe));
      m.push(T("tw" + i, X0 + von * s - 8 > X0 + 60 ? X0 + von * s - 8 : X0 + bis * s + 8, y + 25, wert, "d-wert", X0 + von * s - 8 > X0 + 60 ? "end" : "start"));
    }
    stufe(0, "Verlust von Bussen, Bädern, Eishallen und Glasfaser", 0, LETZT.verlust, F.minus, fm(LETZT.verlust / 1000, 1));
    m[m.length - 1] = T("tw0", X0 + 10, AB + 25, mio(LETZT.verlust), "d-hell");
    stufe(1, "abzüglich Gewinnanteil aus Strom, Gas und Wärme", x - U.gewinnanteil_inkb, x, F.plus, "−" + fm(U.gewinnanteil_inkb / 1000, 1)); x -= U.gewinnanteil_inkb;
    stufe(2, "abzüglich Steuerersparnis durch die Verrechnung", x - U.steuerersparnis, x, F.e3, "−" + fm(U.steuerersparnis / 1000, 1)); x -= U.steuerersparnis;
    if (U.ruecklage) { stufe(3, "abzüglich Veränderung der Rücklage", x - U.ruecklage, x, F.grau, "−" + fm(U.ruecklage / 1000, 1)); x -= U.ruecklage; }
    var y4 = AB + 4 * PITCH;
    m.push(T("tn4", X0, y4, "bleibt als Einlage, für die Geld aus dem Haushalt nötig ist", "d-wert"));
    m.push(R("tb4", X0, y4 + 8, LETZT.einlage * s, 24, F.rot));
    m.push(T("tw4", X0 + LETZT.einlage * s + 8, y4 + 25, mio(LETZT.einlage), "d-rot"));
    m.push(L("t-lot", X0 + LETZT.einlage * s, AB + 3 * PITCH + 34, X0 + LETZT.einlage * s, y4 - 15, F.grau, { dash: "3 3" }));
    return m;
  }

  /* ---- Schritt 4: sechs Jahre ------------------------------------------- */
  var einlagen = jahre.filter(function (j) { return !j.prognose; }).map(function (j) { return j.einlage; });
  var einMin = Math.min.apply(null, einlagen), einMax = Math.max.apply(null, einlagen);
  function szeneReihe() {
    var m = [], GRUND = 300, PX = 5.6 / 1000;
    m.push(L("r-grund", X0, GRUND, X0 + BREIT, GRUND, F.grau));
    jahre.forEach(function (j, i) {
      var x = 34 + i * 98, hv = j.verlust * PX, he = j.energie * PX, o = j.prognose ? 0.55 : 1;
      m.push(R("rv" + i, x, GRUND - hv, 34, hv, F.minus, { o: o }));
      m.push(R("re" + i, x + 37, GRUND - he, 34, he, F.plus, { o: o }));
      m.push(T("rvt" + i, x + 17, GRUND - hv - 6, fm(j.verlust / 1000, 0), "d-klein", "middle"));
      m.push(T("ret" + i, x + 54, GRUND - he - 6, fm(j.energie / 1000, 0), "d-klein", "middle"));
      m.push(T("rj" + i, x + 35, GRUND + 18, j.jahr, "d-klein", "middle"));
      m.push(R("ri" + i, x + 6, GRUND + 30, 58, 24, F.rot, { o: o, rx: 4 }));
      m.push(T("rit" + i, x + 35, GRUND + 47, fm(j.einlage / 1000, 1), "d-hell", "middle"));
    });
    m.push(R("rl1", X0, 34, 12, 12, F.minus)); m.push(T("rl1t", X0 + 18, 45, "Verlust", "d-klein"));
    m.push(R("rl2", X0 + 110, 34, 12, 12, F.plus)); m.push(T("rl2t", X0 + 128, 45, "Gewinn aus Energie", "d-klein"));
    m.push(R("rl3", X0 + 310, 34, 12, 12, F.rot)); m.push(T("rl3t", X0 + 328, 45, "Einlage aus dem Haushalt", "d-klein"));
    m.push(T("r-e", X0, GRUND + 76, "Alle Werte in Mio. €. Hell: Plan der Stadtwerke", "d-klein"));
    return m;
  }

  /* ---- Schritt 5 und 6: was die Stadt zahlt, was sie bekommt ------------ */
  var Z = D.zahlungen, EIN = D.einnahmen, saldo = Z.summe_teur - EIN.summe_teur;
  var ZF = [F.rot, F.minus, F.prim, F.plus, F.e3, F.grau, F.grau, F.grau, F.grau];
  function szeneGeld(mitEinnahmen) {
    var m = [], s = BREIT / Z.summe_teur, x = X0;
    m.push(T("g-z", X0, 46, "Die Stadt zahlt: " + mio(Z.summe_teur), "d-gross"));
    Z.posten.forEach(function (p, i) {
      var w = p.teur * s;
      m.push(R("gz" + i, x, 56, Math.max(w - 2, 1), 44, ZF[i], i > 4 ? { o: 0.75 } : null));
      x += w;
    });
    if (!mitEinnahmen) {
      Z.posten.slice(0, 5).forEach(function (p, i) {
        var y = 136 + i * 30;
        m.push(R("gzk" + i, X0, y - 12, 14, 14, ZF[i]));
        m.push(T("gzn" + i, X0 + 24, y, p.name, "d-klein"));
        m.push(T("gzw" + i, X0 + BREIT, y, mio(p.teur), "d-wert", "end"));
      });
      var rest = Z.posten.slice(5).reduce(function (a, p) { return a + p.teur; }, 0);
      m.push(R("gzk5", X0, 136 + 5 * 30 - 12, 14, 14, F.grau, { o: 0.75 }));
      m.push(T("gzn5", X0 + 24, 136 + 5 * 30, Z.posten.slice(5).length + " kleinere Posten", "d-klein"));
      m.push(T("gzw5", X0 + BREIT, 136 + 5 * 30, mio(rest), "d-wert", "end"));
    } else {
      var xe = X0;
      m.push(T("g-e", X0, 150, "Die Stadt bekommt: " + mio(EIN.summe_teur), "d-gross"));
      EIN.posten.forEach(function (p, i) {
        var w = p.teur * s, y = 236 + i * 28;
        m.push(R("ge" + i, xe, 160, Math.max(w - 2, 1), 44, [F.plus, F.e3, F.grau][i]));
        m.push(R("gek" + i, X0, y - 12, 14, 14, [F.plus, F.e3, F.grau][i]));
        m.push(T("gen" + i, X0 + 24, y, p.name, "d-klein"));
        m.push(T("gew" + i, X0 + BREIT, y, mio(p.teur), "d-wert", "end"));
        xe += w;
      });
      m.push(R("g-s", xe, 160, saldo * s, 44, "#ffffff", { stroke: F.rot, dash: "5 4", sw: 1.6 }));
      m.push(T("g-st", xe + saldo * s / 2, 187, "Differenz: " + mio(saldo), "d-rot", "middle"));
      m.push(T("g-a", X0, 236 + 3 * 28 + 8, "Ausgeschüttete Gewinne: " + mio(EIN.ausschuettungen_teur, 0), "d-wert"));
    }
    return m;
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var q = D.quelle.titel + " (Berichtsjahr 2025), S. ";
  var bus = bereich("bus"), frei = bereich("freizeit"), energie = bereich("energie"), gwg = bereich("wohnen");
  var faktor = E.kredite_teur / D.kernhaushalt.schulden_teur;
  var SCHRITTE = [
    { h: "Nur " + (plusB.length === 2 ? "zwei" : plusB.length) + " von neun Bereichen schließen im Plus",
      p: ["Der Stadt gehören " + E.unternehmen + " Unternehmen ganz oder teilweise, mit " + fm(E.beschaeftigte) + " Beschäftigten. Dieser Faden zeigt neun Bereiche aus dem Alltag.",
          "Strom, Gas und Wärme bringen <strong>" + mio(energie.ergebnis_teur) + "</strong> Gewinn. Die Busse schließen mit " + mio(Math.abs(bus.ergebnis_teur)) + " Verlust, Bäder und Eishallen mit " + mio(Math.abs(frei.ergebnis_teur)) + "."],
      ueber: "Die neun Zeilen bleiben stehen. Jetzt zeigen sie die Kredite.",
      titel: "Jahresergebnis je Bereich, in Mio. €",
      fuss: q + "13 und Einzelabschlüsse. Bei Stadtwerken und Kommunalbetrieben Geschäftsjahr 10/2024 bis 9/2025.",
      szene: function () { return szeneZeilen("ergebnis"); } },
    { h: "Die Unternehmen tragen rund das " + fm(faktor, 0) + "-Fache der Schulden im Haushalt",
      p: ["Zusammen haben die Unternehmen der Stadt Kredite von <strong>" + mio(E.kredite_teur, 0) + "</strong>. Im Kernhaushalt stehen " + mio(D.kernhaushalt.schulden_teur, 0) + " (Stand " + D.kernhaushalt.stand + ").",
          "Der größte Teil steckt in Wohnungen, Leitungen und Hallen, die über Mieten, Gebühren und Preise abbezahlt werden: " + kreditTop[0].name + " " + mio(kreditTop[0].kredite_teur, 0) + ", " + kreditTop[1].name + " " + mio(kreditTop[1].kredite_teur, 0) + ".",
          "Bei Bussen, Bädern und Eishallen geht das nicht. Ihre Kredite rechnet der Bericht der Verschuldung der Stadt zu: " + E.kredite_stadt_zugerechnet_mio + " Mio. €."],
      ueber: "Zurück zu den Verlusten. Wer gleicht sie aus?",
      titel: "Kredite je Bereich, in Mio. €",
      fuss: q + E._seite_kredite + " und " + E._seite_zugerechnet + ". Kernhaushalt: " + D.kernhaushalt._quelle + ".",
      szene: function () { return szeneZeilen("kredite"); } },
    { h: "Der Energiegewinn deckt gut die Hälfte des Verlusts",
      p: ["Busse, Bäder und Eishallen stehen unter dem Dach der Stadtwerke. Dort werden ihre Verluste mit den Gewinnen aus Strom, Gas und Wärme verrechnet. Das spart Steuern, " + LETZT.jahr + " waren es " + mio(U.steuerersparnis) + ".",
          "Vom Energiegewinn (" + mio(LETZT.energie) + ") gehen " + mio(U.mitgesellschafter) + " an den Mitgesellschafter. Zur Verrechnung bleiben " + mio(U.gewinnanteil_inkb) + ".",
          "Was fehlt, müssen die Kommunalbetriebe der Stadt einlegen: <strong>" + mio(LETZT.einlage) + "</strong>. Dafür brauchen sie Geld aus dem Haushalt."],
      ueber: "Das war ein Jahr. Wie sieht die Reihe aus?",
      titel: "Vom Verlust zur Einlage, Geschäftsjahr " + LETZT.jahr + ", in Mio. €",
      fuss: q + W._seite_ueberleitung + " bis " + W._seite_reihe + ".",
      szene: szeneTreppe },
    { h: "Die Einlage schwankt zwischen " + fm(einMin / 1000, 0) + " und " + fm(einMax / 1000, 0) + " Mio. €",
      p: ["In fünf Jahren lag der Gewinn aus der Energie zwischen " + fm(Math.min.apply(null, jahre.filter(function (j) { return !j.prognose; }).map(function (j) { return j.energie; })) / 1000, 0) + " und " + fm(Math.max.apply(null, jahre.filter(function (j) { return !j.prognose; }).map(function (j) { return j.energie; })) / 1000, 0) + " Mio. €, der Verlust zwischen " + fm(Math.min.apply(null, jahre.filter(function (j) { return !j.prognose; }).map(function (j) { return j.verlust; })) / 1000, 0) + " und " + fm(Math.max.apply(null, jahre.filter(function (j) { return !j.prognose; }).map(function (j) { return j.verlust; })) / 1000, 0) + " Mio. €.",
          "Für " + PROG.jahr + " rechnen die Stadtwerke mit <strong>" + mio(PROG.einlage) + "</strong> Einlage. " + PROG.stadt_hinweis.replace(/ \(S\. \d+\)/, "")],
      ueber: "Busse und Bäder sind nicht das Einzige, wofür die Stadt zahlt.",
      titel: "Verlust, Energiegewinn und Einlage je Geschäftsjahr",
      fuss: q + W._seite_reihe + ". " + PROG.jahr + " ist der Plan der Stadtwerke." + (jahre[2].freizeit_hinweis ? " 2022/23 mit einem Grundstücksverkauf an der Saturn-Arena." : ""),
      szene: szeneReihe },
    { h: mio(Z.summe_teur) + " an Unternehmen und Zweckverbände",
      p: ["Der größte Posten " + Z.jahr + " ist das Klinikum mit <strong>" + mio(Z.posten[0].teur) + "</strong>. " + Z.posten[0].hinweis.replace(/ \(S\. \d+\)/, ""),
          "Für Bäder, Eishallen und Busse flossen " + mio(Z.posten[1].teur) + ". " + Z.posten[1].hinweis.replace(/ \(S\. [^)]*\)/, "")],
      ueber: "Und was kommt von den Unternehmen zurück?",
      titel: "Zahlungen der Stadt an ihre Unternehmen, " + Z.jahr,
      fuss: q + Z._seite + ".",
      szene: function () { return szeneGeld(false); } },
    { h: "Zurück kommen " + mio(EIN.summe_teur) + ", ausgeschüttet wird nichts",
      p: ["Die Stadt bekommt Konzessionsabgaben, Gewerbesteuer und Zinsen. Gewinne hat " + Z.jahr + " keines der Unternehmen an die Stadt ausgeschüttet.",
          "Unter dem Strich sind das <strong>" + mio(saldo) + "</strong> zulasten des Haushalts. Die Zahl ist mit Vorsicht zu lesen: Der Bericht ordnet einzelne Zahlungen dem Jahr zu, für das sie gedacht sind, nicht dem Jahr, in dem das Geld floss."],
      ueber: "",
      titel: "Zahlungen und Einnahmen der Stadt, " + Z.jahr,
      fuss: q + EIN._seite + " und " + Z._seite + ". Differenz: eigene Rechnung.",
      szene: function () { return szeneGeld(true); } },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: plusB.length + " von 9 Bereichen machen Gewinn",
      p: ["Der Stadt gehören " + E.unternehmen + " Firmen. Manche gehören ihr ganz. Manche nur zum Teil.",
          "Hier sehen Sie 9 Bereiche aus dem Alltag.",
          "Strom, Gas und Wärme machen Gewinn: <strong>" + ls(mio(energie.ergebnis_teur)) + "</strong>.",
          "Die Busse machen Verlust: " + ls(mio(Math.abs(bus.ergebnis_teur))) + ". Die Bäder und Eis-Hallen auch: " + ls(mio(Math.abs(frei.ergebnis_teur))) + ".",
          "Verlust heißt: Es wird mehr Geld ausgegeben als eingenommen."],
      ueber: "Jetzt zeigt das Bild die Kredite." },
    { h: "Die Firmen haben mehr Schulden als die Stadt selbst",
      p: ["Alle Firmen von der Stadt haben zusammen Kredite von <strong>" + ls(mio(E.kredite_teur, 0)) + "</strong>. Ein Kredit ist geliehenes Geld.",
          "Die Stadt selbst hat " + ls(mio(D.kernhaushalt.schulden_teur, 0)) + " Schulden.",
          "Das meiste Geld steckt in Wohnungen, Leitungen und Hallen. Die Firmen zahlen es mit Mieten, Gebühren und Preisen zurück.",
          "Bei Bussen, Bädern und Eis-Hallen geht das nicht."],
      ueber: "Wer bezahlt die Verluste?" },
    { h: "Der Gewinn aus der Energie bezahlt nur einen Teil",
      p: ["Busse, Bäder und Eis-Hallen gehören zu den Stadtwerken. Die Stadtwerke verkaufen auch Strom, Gas und Wärme.",
          "Der Gewinn aus der Energie bezahlt einen Teil von den Verlusten.",
          "Den Rest muss die Stadt bezahlen. Im Geschäfts-Jahr " + LETZT.jahr + " waren das <strong>" + ls(mio(LETZT.einlage)) + "</strong>."],
      ueber: "Das war ein Jahr. Wie war es in anderen Jahren?" },
    { h: "Jedes Jahr zahlt die Stadt einen anderen Betrag",
      p: ["In den letzten Jahren waren es zwischen " + fm(einMin / 1000, 0) + " und " + fm(einMax / 1000, 0) + " Millionen Euro.",
          "Für das Geschäfts-Jahr " + PROG.jahr + " rechnen die Stadtwerke mit <strong>" + ls(mio(PROG.einlage)) + "</strong>."],
      ueber: "Die Stadt zahlt auch für andere Firmen." },
    { h: "Die Stadt zahlt " + ls(mio(Z.summe_teur)) + " an ihre Firmen",
      p: ["Am meisten Geld bekommt das Klinikum: <strong>" + ls(mio(Z.posten[0].teur)) + "</strong>. Das Klinikum ist das Kranken-Haus.",
          "Für Bäder, Eis-Hallen und Busse zahlt die Stadt " + ls(mio(Z.posten[1].teur)) + "."],
      ueber: "Und was bekommt die Stadt zurück?" },
    { h: "Die Stadt bekommt " + ls(mio(EIN.summe_teur)) + " zurück",
      p: ["Die Firmen zahlen Geld an die Stadt. Zum Beispiel Steuern und Zinsen.",
          "Gewinne hat im Jahr " + Z.jahr + " keine Firma an die Stadt gezahlt.",
          "Die Stadt zahlt also mehr, als sie bekommt. Der Unterschied ist <strong>" + ls(mio(saldo)) + "</strong>. Das haben wir selbst ausgerechnet."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    E.unternehmen + " Unternehmen gehören der Stadt ganz oder teilweise. " + SCHRITTE.length +
    " Schritte zeigen, welche sich selbst tragen und wo der Haushalt zuschießt.",
    ledeLeicht: "Der Stadt Ingolstadt gehören viele Firmen. Zum Beispiel die Busse und das Kranken-Haus. Hier steht in " + SCHRITTE.length + " Schritten, welche Firmen Gewinn machen und wo die Stadt Geld dazu-gibt.",
  });
})();
