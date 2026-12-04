/* Zu hsk-faden.html: der Sparplan als roter Faden.

   Die vier Saeulen des Sparziels (2026 bis 2029) bleiben ueber drei Schritte
   stehen: erst leer, dann gefuellt mit den Massnahmen des Katalogs, dann mit
   der Fuellung 2026 geteilt in "wirkt nur 2026" und "wirkt weiter". Danach
   die Frage, warum der Rest so schwer zu fuellen ist, und was ohne Sparen
   aus den Schulden wird.

   Alle Zahlen aus data/hsk.js (Konzept in der Fassung vom 28.10.2026).
   Selbst gerechnet ist nur die Teilung in Schritt 3: Massnahmen mit Betrag
   2026 und ohne Betrag 2027 gelten als einmalig. */
(function () {
  "use strict";

  var D = window.HSK_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, P = FD.P, fm = FD.fm;
  var B = D.bericht, KZ = B.konsolidierungsziel, M = D.massnahmen;

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", prim: "#003e59", hell: "#6ba0ac", rot: "#b00e2b",
            a1: "#96551f", a2: "#b6752f", a3: "#cf9a55", a4: "#ddb989", fest: "#b9b2a4" };
  function mio(teur, st) { return fm(teur / 1000, st == null ? 1 : st); }
  function mioE(teur, st) { return mio(teur, st) + " Mio. €"; }

  /* ---- Zahlen ------------------------------------------------------------ */
  var jahre = KZ.jahre;
  var ziel = KZ.kzv.map(Math.abs), offen = KZ.differenz_gesamt.map(Math.abs);
  var mass = jahre.map(function (j, i) { return ziel[i] - offen[i]; });
  var j0 = jahre[0], j1 = jahre[1];
  var einmalig = M.verwaltungshaushalt.filter(function (m) { return (m.teur[j0] || 0) > 0 && !(m.teur[j1] || 0); });
  var einmalSumme = einmalig.reduce(function (s, m) { return s + m.teur[j0]; }, 0);
  var einmalNamen = einmalig.slice().sort(function (a, b) { return b.teur[j0] - a.teur[j0]; })
    .map(function (m) { return m.art + " (" + mio(m.teur[j0]) + ")"; });
  var ausg = B.ausgaben_2026, beweglich = ausg.posten.filter(function (p) { return p.beeinflussbar; });
  var bewSumme = beweglich.reduce(function (s, p) { return s + p.teur; }, 0);
  var fwSumme = D.freiwillige_leistungen.summe_euro[j0] / 1000;
  var fwTop = D.freiwillige_leistungen.posten.slice().sort(function (a, b) { return (b.euro[j0] || 0) - (a.euro[j0] || 0); })
    .slice(0, 4).map(function (p) { return { n: p.name, teur: p.euro[j0] / 1000 }; });
  var fwRest = fwSumme - fwTop.reduce(function (s, p) { return s + p.teur; }, 0);
  var zielSchnitt = Math.abs(KZ.durchschnitt_kzv);
  var SZ = B.schulden.szenarien;
  function verlauf(s) {
    var stand = s.start_stand;
    return s.neu.map(function (n) { stand += n; return stand / 1e6; });
  }
  var trend = verlauf(SZ.trend), kons = verlauf(SZ.konsolidierung), szJahre = SZ.trend.jahre;

  var X0 = 20, BREIT = 600, BASIS = 380, HOCH = 250;

  /* Schritt 1 bis 3: das Sparziel je Jahr und was es fuellt. */
  function sx(i) { return 62 + i * 142; }
  var KS = HOCH / (Math.max.apply(null, ziel) / 1000 * 1.14);
  function szeneZiel(stufe) {
    var m = [];
    jahre.forEach(function (j, i) {
      var hZ = ziel[i] / 1000 * KS, hM = mass[i] / 1000 * KS, x = sx(i);
      m.push(R("ziel-" + j, x, BASIS - hZ, 92, hZ, F.leer));
      m.push(T("zv-" + j, x + 46, BASIS - hZ - 9, mio(ziel[i]), "d-wert", "middle"));
      m.push(T("zj-" + j, x + 46, BASIS + 20, j, "d-klein", "middle"));
      if (stufe < 1) return;
      var hE = stufe > 1 && i === 0 ? einmalSumme / 1000 * KS : 0, hD = hM - hE;
      m.push(R("mass-" + j, x, BASIS - hD, 92, hD, F.prim));
      m.push(T("mv-" + j, x + 46, BASIS - hD + 19, mio(hD / KS * 1000), "d-hell", "middle"));
      if (hE) {
        m.push(R("einmal-" + j, x, BASIS - hM, 92, hE - 2, F.hell));
        m.push(T("ev-" + j, x + 46, BASIS - hM + 19, mio(einmalSumme), "d-hell", "middle"));
      }
      m.push(T("of-" + j, x + 46, BASIS - hM - (hZ - hM) / 2 + 5, "offen " + mio(offen[i]), "d-rot", "middle"));
    });
    if (stufe > 0) {
      m.push(R("leg-m", X0, 44, 14, 14, F.prim));
      m.push(T("leg-m-t", X0 + 22, 56, stufe > 1 ? "wirkt weiter" : "Maßnahmen im Katalog", "d-klein"));
    }
    if (stufe > 1) {
      m.push(R("leg-e", X0 + 150, 44, 14, 14, F.hell));
      m.push(T("leg-e-t", X0 + 172, 56, "wirkt nur " + j0, "d-klein"));
    }
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }

  /* Schritt 4: wo sich ueberhaupt kuerzen laesst. */
  function szeneAusgaben() {
    var s = BREIT / ausg.summe_teur, m = [], x = X0, farben = [F.a1, F.a2, F.a3];
    m.push(T("au-l", X0, 116, "Laufende Ausgaben " + j0 + ": " + mioE(ausg.summe_teur), "d-gross"));
    beweglich.forEach(function (p, i) {
      var w = p.teur * s;
      m.push(R("au-" + i, x, 130, w - 2, 70, farben[i % 3]));
      m.push(T("au-n-" + i, x + 9, 162, p.kurz, "d-hell"));
      m.push(T("au-w-" + i, x + 9, 181, mio(p.teur), "d-hell"));
      x += w;
    });
    m.push(R("au-fest", x, 130, X0 + BREIT - x, 70, F.fest));
    m.push(T("au-fest-n", x + 9, 162, "Soziales, Umlagen u. a.", "d-wert"));
    m.push(T("au-fest-w", x + 9, 181, mio(ausg.summe_teur - bewSumme), "d-wert"));
    m.push(L("au-kl", X0, 218, X0 + bewSumme * s - 2, 218, F.rot, { sw: 3 }));
    m.push(T("au-kl-t", X0, 240, "Hier setzt das Konzept an: " + mioE(bewSumme), "d-rot"));
    m.push(T("au-kl-t2", X0, 260, "Für das Sparziel müssten davon " + fm(KZ.kuerzung_beeinflussbar_prozent, 0) + " % wegfallen.", "d-klein"));
    return m;
  }

  /* Schritt 5: freiwillige Leistungen neben dem Sparziel. */
  function szeneFreiwillig() {
    var s = BREIT / Math.max(fwSumme, zielSchnitt), m = [], x = X0, farben = [F.a1, F.a2, F.a3, F.a4];
    m.push(T("fw-l", X0, 80, "Alle freiwilligen Leistungen " + j0 + ": " + mioE(fwSumme), "d-gross"));
    fwTop.forEach(function (p, i) {
      var w = p.teur * s, y = 172 + i * 26;
      m.push(R("fw-" + i, x, 94, w - 2, 50, farben[i]));
      m.push(R("fwk-" + i, X0, y - 12, 14, 14, farben[i]));
      m.push(T("fwn-" + i, X0 + 24, y, p.n, "d-klein"));
      m.push(T("fww-" + i, X0 + BREIT, y, mioE(p.teur), "d-wert", "end"));
      x += w;
    });
    m.push(R("fw-rest", x, 94, X0 + fwSumme * s - x, 50, F.leer));
    m.push(T("fw-rest-t", x + 9, 124, "über 200 weitere Posten: " + mio(fwRest), "d-wert"));
    m.push(T("sz-l", X0, 306, "Sparziel im Schnitt je Jahr: " + mioE(zielSchnitt), "d-gross"));
    m.push(R("sz", X0, 320, zielSchnitt * s, 50, "none", { stroke: F.rot, dash: "5 4", sw: 2 }));
    return m;
  }

  /* Schritt 6: Schulden mit und ohne Sparen. */
  function szeneSchulden() {
    var m = [], n = szJahre.length, schritt = (BREIT - 150) / (n - 1), k = HOCH / (trend[n - 1] * 1.08), pT = [], pK = [];
    szJahre.forEach(function (j, i) {
      var x = X0 + 10 + i * schritt;
      pT.push(x, BASIS - trend[i] * k); pK.push(x, BASIS - kons[i] * k);
      if (i % 5 === 0) m.push(T("sj-" + j, x, BASIS + 20, j, "d-klein", "middle"));
    });
    m.push(P("trend", pT, F.rot));
    m.push(P("kons", pK, F.prim));
    var xe = pT[pT.length - 2] + 10;
    m.push(T("trend-t", xe, pT[pT.length - 1] + 1, fm(trend[n - 1], 0) + " Mio. €", "d-rot"));
    m.push(T("trend-t2", xe, pT[pT.length - 1] + 21, "ohne Sparen", "d-klein"));
    m.push(T("kons-t", xe, pK[pK.length - 1] + 1, fm(kons[n - 1], 0) + " Mio. €", "d-wert"));
    m.push(T("kons-t2", xe, pK[pK.length - 1] + 21, "mit Sparplan", "d-klein"));
    m.push(T("start-t", X0 + 10, pT[1] + 24, "Ende " + j0 + ": " + fm(trend[0], 0), "d-klein"));
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var iMax = offen.indexOf(Math.max.apply(null, offen));
  var SCHRITTE = [
    { h: mioE(zielSchnitt) + " im Jahr",
      p: ["So viel muss die Stadt im Schnitt der Jahre " + j0 + " bis " + jahre[jahre.length - 1] + " einsparen oder mehr einnehmen. Das Ziel wächst: von <strong>" +
          mioE(ziel[0]) + "</strong> auf <strong>" + mioE(ziel[ziel.length - 1]) + "</strong>.",
          "Es setzt sich aus der Lücke im laufenden Haushalt und einer Reserve von " + mioE(Math.abs(KZ.reserve[0]), 0) + " zusammen."],
      ueber: "Vier leere Säulen. Was steht schon drin?",
      titel: "Sparziel je Jahr, in Mio. €",
      fuss: "Haushaltssicherungskonzept, Fassung vom " + B.stand + ", S. " + KZ._seite + ".",
      szene: function () { return szeneZiel(0); } },
    { h: "Der Katalog füllt die Säulen nur zum Teil",
      p: ["Für " + j0 + " listet das Konzept Maßnahmen über <strong>" + mioE(mass[0]) + "</strong> auf. Für " + j1 + " sind es " + mioE(mass[1]) + ".",
          "Offen bleiben " + j0 + " noch " + mioE(offen[0]) + ", " + jahre[iMax] + " sind es <strong>" + mioE(offen[iMax]) + "</strong>. Viele Beträge sind Schätzungen der Verwaltung, nicht alle Maßnahmen sind beschlossen."],
      ueber: "Warum ist die erste Säule so viel voller als die zweite?",
      titel: "Sparziel und Maßnahmen im Katalog, in Mio. €",
      fuss: "Konzept S. " + KZ._seite + " und Maßnahmenkatalog (Anlage 1).",
      szene: function () { return szeneZiel(1); } },
    { h: mioE(einmalSumme) + " wirken nur " + j0,
      p: ["Von den " + mioE(mass[0]) + " für " + j0 + " haben Maßnahmen über <strong>" + mioE(einmalSumme) + "</strong> im Folgejahr keinen Betrag mehr: " + einmalNamen.join(", ") + ".",
          "Was weiterwirkt, sind " + mioE(mass[0] - einmalSumme) + ". Das entspricht etwa der Säule " + j1 + "."],
      ueber: "Die rote Lücke bleibt. Warum lässt sie sich nicht einfach wegkürzen?",
      titel: "Maßnahmen " + j0 + ": einmalig und dauerhaft, in Mio. €",
      fuss: "Eigene Auswertung des Katalogs (Anlage 1): einmalig heißt Betrag " + j0 + ", aber keiner " + j1 + ".",
      szene: function () { return szeneZiel(2); } },
    { h: "Kürzen lässt sich nur ein Teil",
      p: ["Von " + mioE(ausg.summe_teur) + " laufenden Ausgaben zählt das Konzept drei Blöcke als beeinflussbar: Personal, Sachkosten und Zuschüsse, zusammen <strong>" + mioE(bewSumme) + "</strong>.",
          "Rund " + ausg.anteil_pflichtaufgaben_prozent + " % der Ausgaben sind Pflichtaufgaben. Beim Personal plant die Stadt mit " + B.personal.abbau_vzae_pro_jahr + " Vollzeitstellen weniger im Jahr."],
      ueber: "Bleibt das, was die Stadt freiwillig leistet.",
      titel: "Laufende Ausgaben " + j0 + ", in Mio. €",
      fuss: "Konzept S. " + ausg._seite + " bis " + ausg._seite_pflicht + ".",
      szene: szeneAusgaben },
    { h: "Freiwillig sind " + mioE(fwSumme),
      p: ["Das ist kaum mehr als das Sparziel von " + mioE(zielSchnitt) + " im Jahr. Die größten Posten: " + fwTop.slice(0, 3).map(function (p) { return p.n; }).join(", ") + ".",
          "Das Konzept listet " + D.freiwillige_leistungen.posten.length + " freiwillige Leistungen einzeln auf."],
      ueber: "Und wenn nicht gespart wird?",
      titel: "Freiwillige Leistungen und Sparziel, in Mio. €",
      fuss: "Konzept S. " + B.freiwillige_summen._seite + " und Anlage 5, Verwaltungshaushalt " + j0 + ".",
      szene: szeneFreiwillig },
    { h: "Zwei Wege bis " + szJahre[szJahre.length - 1],
      p: ["Ohne Sparen rechnet das Konzept für " + szJahre[szJahre.length - 1] + " mit <strong>" + fm(trend[trend.length - 1], 0) + " Mio. €</strong> Schulden. Mit dem Sparplan wären es <strong>" + fm(kons[kons.length - 1], 0) + " Mio. €</strong>.",
          "Im September " + j0 + " lagen die Schulden bei " + mioE(B.schulden.bestand_teur, 0) + "."],
      ueber: "",
      titel: "Schulden des Kernhaushalts bis " + szJahre[szJahre.length - 1] + ", in Mio. €",
      fuss: "Konzept S. " + SZ.trend._seite + " (Trend) und S. " + SZ.konsolidierung._seite + " (Konsolidierung). Stand je Jahresende, aus den geplanten neuen Krediten summiert.",
      szene: szeneSchulden },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: ls(mioE(zielSchnitt)) + " im Jahr sparen",
      p: ["Die Stadt hat zu wenig Geld. Deshalb gibt es einen Spar-Plan.",
          "Die Stadt muss jedes Jahr ungefähr so viel sparen oder mehr einnehmen: <strong>" + ls(mioE(zielSchnitt)) + "</strong>.",
          "Das gilt für die Jahre " + j0 + " bis " + jahre[jahre.length - 1] + ". Der Betrag wird jedes Jahr größer."],
      ueber: "Das Bild zeigt für jedes Jahr eine leere Säule. Was ist schon geplant?" },
    { h: "Die Spar-Ideen reichen nur für einen Teil",
      p: ["Im Spar-Plan steht eine Liste mit Spar-Ideen.",
          "Für das Jahr " + j0 + " bringen diese Ideen <strong>" + ls(mioE(mass[0])) + "</strong>. Für das Jahr " + j1 + " sind es " + ls(mioE(mass[1])) + ".",
          "Es fehlt noch Geld. Im Jahr " + jahre[iMax] + " fehlt am meisten: <strong>" + ls(mioE(offen[iMax])) + "</strong>.",
          "Viele Beträge sind geschätzt. Und nicht alle Ideen sind schon beschlossen."],
      ueber: "Warum ist die erste Säule voller als die zweite?" },
    { h: "Manche Ideen helfen nur ein Mal",
      p: ["Manche Spar-Ideen bringen nur im Jahr " + j0 + " Geld. Zusammen sind das <strong>" + ls(mioE(einmalSumme)) + "</strong>.",
          "Im Jahr danach bringen sie nichts mehr.",
          "Diese Ideen helfen auch später: zusammen " + ls(mioE(mass[0] - einmalSumme)) + "."],
      ueber: "Warum kann die Stadt nicht einfach mehr streichen?" },
    { h: "Die Stadt kann nur bei einem Teil sparen",
      p: ["Viele Aufgaben muss die Stadt machen. Das steht im Gesetz. Das sind ungefähr " + ausg.anteil_pflichtaufgaben_prozent + " Prozent von den Ausgaben.",
          "Sparen kann die Stadt bei 3 Dingen: bei den Mitarbeitern, bei Sach-Kosten und bei Zuschüssen. Zusammen sind das <strong>" + ls(mioE(bewSumme)) + "</strong>.",
          "Die Stadt will jedes Jahr " + B.personal.abbau_vzae_pro_jahr + " Stellen weniger haben."],
      ueber: "Und was macht die Stadt freiwillig?" },
    { h: "Freiwillig gibt die Stadt " + ls(mioE(fwSumme)) + " aus",
      p: ["Freiwillig heißt: Die Stadt muss das nicht machen. Sie macht es trotzdem.",
          "Die größten Beträge sind für: " + fwTop.slice(0, 3).map(function (p) { return p.n; }).join(", ") + ".",
          "Zum Vergleich: Die Stadt muss im Jahr " + ls(mioE(zielSchnitt)) + " sparen."],
      ueber: "Und was passiert, wenn die Stadt nicht spart?" },
    { h: "Zwei Wege bis zum Jahr " + szJahre[szJahre.length - 1],
      p: ["Die Stadt hat 2 Wege ausgerechnet.",
          "Ohne Sparen hat die Stadt im Jahr " + szJahre[szJahre.length - 1] + " so viele Schulden: <strong>" + fm(trend[trend.length - 1], 0) + " Millionen Euro</strong>.",
          "Mit dem Spar-Plan sind es <strong>" + fm(kons[kons.length - 1], 0) + " Millionen Euro</strong>."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    "Die Stadt muss von " + j0 + " bis " + jahre[jahre.length - 1] + " im Schnitt " + mioE(zielSchnitt) + " im Jahr einsparen. " +
    SCHRITTE.length + " Schritte zeigen, wie weit die Maßnahmen reichen und warum der Rest schwer ist.",
    ledeLeicht: "Die Stadt Ingolstadt muss sparen. Hier steht in " + SCHRITTE.length + " Schritten, wie viel sie sparen muss und warum das schwer ist.",
  });
})();
