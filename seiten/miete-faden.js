/* Zu miete-faden.html: die Miete als roter Faden.

   Der Faden baut eine Mietgrenze Schritt fuer Schritt auf: Basismiete nach
   Groesse, Fortschreibung, Zu- und Abschlaege, dann eine Beispielwohnung auf
   einer Euro-Achse, auf der nacheinander Spanne, Mietpreisbremse und
   Kappungsgrenze erscheinen. Am Ende steht die einzige Ausnahme, die sich
   zaehlen laesst: der Neubau.

   Alle Zahlen aus data/miete.js. Gerechnet wird wie im Rechner auf
   miete.html: Basismiete x (1 + Summe der Prozente). Die Beispielwohnung und
   ihre heutige Miete im Schritt zur Kappungsgrenze sind frei gewaehlt. */
(function () {
  "use strict";

  var D = window.MIETE_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, P = FD.P, fm = FD.fm;
  var MS = D.mietspiegel, BR = D.bremse, IN = D.ausnahmen_zahlen.ingolstadt;

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", prim: "#003e59", plus: "#2f7080", minus: "#b6752f",
            band: "#cfe0e4", rot: "#b00e2b" };
  function euro(n) { return fm(n, 2) + " €"; }
  function pm(n, st) { return (n > 0 ? "+" : n < 0 ? "−" : "±") + fm(Math.abs(n), st || 0) + " %"; }
  function kurz(s) { return s.split(" (")[0]; }
  function finde(liste, id) { return liste.filter(function (e) { return e.id === id; })[0]; }
  function basismiete(f) {
    for (var i = 0; i < MS.basismiete.length; i++) if (f >= MS.basismiete[i][0] && f <= MS.basismiete[i][1]) return MS.basismiete[i][2];
    return null;
  }

  /* ---- Beispielwohnung (frei gewaehlt) ---------------------------------- */
  var BSP = { flaeche: 65, baujahr: "b1980", merkmale: ["sanitaer", "ebk"], heute: 7.0 };
  var bj = finde(MS.baujahr, BSP.baujahr);
  var posten = [{ n: "Baujahr " + bj.n.replace(/ – /, "–"), wert: bj.wert }].concat(
    BSP.merkmale.map(function (id) { var m = finde(MS.merkmale, id); return { n: kurz(m.n), wert: m.wert }; }));
  var summe = posten.reduce(function (s, p) { return s + p.wert; }, 0);
  var basis = basismiete(BSP.flaeche);
  var ovm = Math.round(basis * (1 + summe / 100) * 100) / 100;
  var unten = ovm * (1 + MS.spanne.unten / 100), oben = ovm * (1 + MS.spanne.oben / 100);
  var grenze = ovm * (1 + BR.aufschlag / 100), grenzeMax = oben * (1 + BR.aufschlag / 100);
  var kappung = BSP.heute * (1 + BR.kappung / 100), bremstKappung = kappung < ovm;

  /* ---- Schritt 1 und 2: Basismiete nach Groesse ------------------------- */
  var KX0 = 52, KX1 = 610, KY0 = 372, KPX = 25;                 /* 25 px je Euro, Achse ab 0 */
  function kx(f) { return KX0 + (f - MS.flaeche_min) / (MS.flaeche_max - MS.flaeche_min) * (KX1 - KX0); }
  function ky(v) { return KY0 - v * KPX; }
  function kurve(faktor) {
    var pts = [];
    MS.basismiete.forEach(function (z) { pts.push(kx((z[0] + z[1]) / 2), ky(z[2] * faktor)); });
    return pts;
  }
  var erste = MS.basismiete[0], letzte = MS.basismiete[MS.basismiete.length - 1];
  var tief = MS.basismiete.reduce(function (a, b) { return b[2] < a[2] ? b : a; });
  function szeneKurve(mitAlt) {
    var m = [];
    [0, 4, 8, 12].forEach(function (v) {
      m.push(L("kg" + v, KX0, ky(v), KX1, ky(v), F.leer));
      m.push(T("kgt" + v, KX0 - 8, ky(v) + 4, v + " €", "d-klein", "end"));
    });
    [25, 50, 75, 100, 125, 160].forEach(function (f) { m.push(T("kxt" + f, kx(f), KY0 + 28, f + " m²", "d-klein", "middle")); });
    if (mitAlt) {
      m.push(P("alt", kurve(1 / MS.fortschreibung.faktor), F.grau, { sw: 2, dash: "5 5" }));
      m.push(T("alt-t", kx(110), ky(tief[2] / MS.fortschreibung.faktor) + 22, "Stand der Befragung, Dezember 2022", "d-klein", "middle"));
      m.push(T("neu-t", kx(110), ky(tief[2]) - 14, "seit November 2025: " + pm(MS.fortschreibung.prozent, 2), "d-wert", "middle"));
    }
    m.push(P("kurve", kurve(1), F.prim));
    m.push(T("k-a", kx(erste[0]) + 10, ky(erste[2]) - 4, erste[0] + " m²: " + euro(erste[2]), "d-wert"));
    if (!mitAlt) m.push(T("k-t", kx((tief[0] + tief[1]) / 2), ky(tief[2]) - 14, tief[0] + " bis " + tief[1] + " m²: " + euro(tief[2]), "d-wert", "middle"));
    return m;
  }

  /* ---- Schritt 3: Baujahr ----------------------------------------------- */
  function jahrKurz(n) {
    var j = n.match(/\d{4}/g);
    if (/^bis/.test(n)) return "bis " + j[0];
    if (/später/.test(n)) return "ab " + j[0];
    return j[0] + "–" + j[1].slice(2);
  }
  function szeneBaujahr() {
    var m = [], NULL = 262, PX = 4.6;
    m.push(L("bj-null", 20, NULL, 620, NULL, F.grau));
    MS.baujahr.forEach(function (b, i) {
      var x = 22 + i * 50, h = Math.abs(b.wert) * PX, bsp = b.id === BSP.baujahr;
      if (b.wert !== 0) m.push(R("bj" + i, x, b.wert > 0 ? NULL - h : NULL, 36, h, b.wert > 0 ? F.plus : F.minus));
      m.push(T("bjw" + i, x + 18, b.wert >= 0 ? NULL - h - 7 : NULL + h + 18, pm(b.wert).replace(/\u00a0%/, ""), "d-wert", "middle"));
      m.push(T("bjn" + i, x + 18, i % 2 ? 372 : 350, jahrKurz(b.n), bsp ? "d-wert" : "d-klein", "middle"));
    });
    m.push(T("bj-hin", 22, 404, "Fett: das Baujahr der Beispielwohnung in den nächsten Schritten", "d-klein"));
    return m;
  }

  /* ---- Schritt 4: Lage, Haustyp, Ausstattung ---------------------------- */
  var merkmale = MS.lage.concat(MS.haustyp).concat(MS.merkmale).filter(function (e) { return e.wert !== 0; })
    .sort(function (a, b) { return b.wert - a.wert; });
  function szeneMerkmale() {
    var m = [], NULL = 452, PX = 4.6, ab = 46, pitch = Math.min(26, 340 / merkmale.length);
    m.push(L("me-null", NULL, ab - 14, NULL, ab + merkmale.length * pitch - 8, F.grau));
    merkmale.forEach(function (e, i) {
      var y = ab + i * pitch, w = Math.abs(e.wert) * PX, bsp = BSP.merkmale.indexOf(e.id) >= 0;
      m.push(T("men" + i, 20, y, kurz(e.n), bsp ? "d-wert" : "d-klein"));
      m.push(R("me" + i, e.wert > 0 ? NULL : NULL - w, y - 11, w, 13, e.wert > 0 ? F.plus : F.minus));
      m.push(T("mew" + i, e.wert > 0 ? NULL + w + 7 : NULL - w - 7, y, pm(e.wert), "d-wert", e.wert > 0 ? "start" : "end"));
    });
    return m;
  }

  /* ---- Schritt 5 bis 8: eine Wohnung auf der Euro-Achse ----------------- */
  var AX0 = 40, AX1 = 600, AMIN = 6, AMAX = 12, AY = 320;
  function ax(v) { return AX0 + (v - AMIN) / (AMAX - AMIN) * (AX1 - AX0); }
  function szeneAchse(stufe) {
    var m = [], v;
    m.push(T("w-kopf", 20, 56, BSP.flaeche + " m², Basismiete " + euro(basis) + " je m²", "d-gross"));
    posten.forEach(function (p, i) {
      m.push(T("w-p" + i, 20, 84 + i * 21, p.n, "d-klein"));
      m.push(T("w-pw" + i, 300, 84 + i * 21, pm(p.wert), "d-wert", "end"));
    });
    var ys = 84 + posten.length * 21;
    m.push(L("w-strich", 20, ys - 13, 300, ys - 13, F.grau));
    m.push(T("w-sum", 20, ys + 4, "Summe", "d-wert"));
    m.push(T("w-sumw", 300, ys + 4, pm(summe), "d-wert", "end"));
    m.push(T("w-erg", 330, ys + 4, euro(basis) + " × " + fm(1 + summe / 100, 2) + " = " + euro(ovm), "d-wert"));

    m.push(L("a-linie", AX0, AY, AX1, AY, F.text));
    for (v = AMIN; v <= AMAX; v++) {
      m.push(L("a-t" + v, ax(v), AY, ax(v), AY + 5, F.text));
      m.push(T("a-tt" + v, ax(v), AY + 20, v + " €", "d-klein", "middle"));
    }
    if (stufe === 0) {
      m.push(L("m-basis", ax(basis), 258, ax(basis), AY, F.grau, { sw: 3 }));
      m.push(T("m-basis-t", ax(basis) + 4, 250, "Basismiete " + euro(basis), "d-klein", "end"));
    }
    if (stufe >= 1) {
      m.push(R("m-band", ax(unten), AY - 30, ax(oben) - ax(unten), 30, F.band, { rx: 2 }));
      m.push(T("m-band-u", ax(unten), AY + 42, euro(unten), "d-wert"));
      m.push(T("m-band-o", ax(oben), AY + 42, euro(oben), "d-wert", "end"));
      m.push(T("m-band-t", (ax(unten) + ax(oben)) / 2, AY + 42, "Spanne " + pm(MS.spanne.unten) + " bis " + pm(MS.spanne.oben), "d-klein", "middle"));
    }
    m.push(L("m-ovm", ax(ovm), 210, ax(ovm), AY, F.prim, { sw: 4 }));
    m.push(T("m-ovm-t", ax(ovm), 201, "ortsübliche Vergleichsmiete " + euro(ovm), "d-wert", "middle"));
    if (stufe === 2) {
      m.push(L("m-gr", ax(grenze), 238, ax(grenze), AY, F.rot, { sw: 4 }));
      m.push(T("m-gr-t", ax(grenze) - 4, 230, "neuer Vertrag: höchstens " + euro(grenze), "d-rot"));
      m.push(L("m-grmax", ax(grenzeMax), 278, ax(grenzeMax), AY, F.rot, { sw: 2, dash: "4 4" }));
      m.push(T("m-grmax-t", AX1, 270, euro(grenzeMax) + " am oberen Rand", "d-klein", "end"));
    }
    if (stufe === 3) {
      m.push(L("m-heute", ax(BSP.heute), 278, ax(BSP.heute), AY, F.grau, { sw: 3 }));
      m.push(T("m-heute-t", ax(BSP.heute) + 4, 270, "heute " + euro(BSP.heute), "d-klein", "end"));
      m.push(L("m-kap", ax(kappung), 238, ax(kappung), AY, F.rot, { sw: 4 }));
      m.push(T("m-kap-t", ax(kappung) + 4, 230, "höchstens " + euro(kappung), "d-rot", "end"));
    }
    return m;
  }

  /* ---- Schritt 9: Neubau ------------------------------------------------- */
  var neu = IN.fertig.reduce(function (a, z) { return a + z[1]; }, 0);
  var von = IN.fertig[0][0], bis = IN.fertig[IN.fertig.length - 1][0];
  function szeneNeubau() {
    var m = [], B = 600, wNeu = neu / IN.bestand * B, GRUND = 372, max = Math.max.apply(null, IN.fertig.map(function (z) { return z[1]; }));
    m.push(R("nb-alle", 20, 44, B, 24, F.leer, { unten: true }));
    m.push(R("nb-neu", 20, 44, wNeu, 24, F.rot));
    m.push(T("nb-neu-t", 20, 88, fm(neu) + " fertiggestellt " + von + " bis " + bis, "d-wert"));
    m.push(T("nb-alle-t", 20 + B, 88, "alle Wohnungen: " + fm(IN.bestand), "d-klein", "end"));
    IN.fertig.forEach(function (z, i) {
      var x = 30 + i * 59, h = z[1] / max * 200;
      m.push(R("nb" + z[0], x, GRUND - h, 40, h, F.rot, { o: 0.85 }));
      m.push(T("nbw" + z[0], x + 20, GRUND - h - 7, fm(z[1]), "d-wert", "middle"));
      m.push(T("nbj" + z[0], x + 20, GRUND + 18, String(z[0]), "d-klein", "middle"));
    });
    return m;
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var qMS = "Qualifizierter Mietspiegel Ingolstadt, gültig " + MS.gueltig_ab + " bis " + MS.gueltig_bis + ".";
  var qBsp = qMS + " Beispielwohnung frei gewählt, gerechnet wie im Rechner. Keine Rechtsberatung.";
  var bjMax = MS.baujahr.reduce(function (a, b) { return b.wert > a.wert ? b : a; });
  var bjMin = MS.baujahr.reduce(function (a, b) { return b.wert < a.wert ? b : a; });
  var bjNull = MS.baujahr.filter(function (b) { return b.wert === 0; })[0];
  var mMax = merkmale[0], mMin = merkmale[merkmale.length - 1];
  var neuerMS = D.stadtrat.filter(function (s) { return /Neuer Mietspiegel/.test(s.n); })[0];

  var SCHRITTE = [
    { h: "Kleine Wohnungen kosten je Quadratmeter mehr",
      p: ["Der Mietspiegel beginnt mit der Basismiete. Sie hängt nur von der Größe ab: <strong>" + euro(erste[2]) + "</strong> je Quadratmeter bei " + erste[0] + " m², " + euro(tief[2]) + " bei " + tief[0] + " bis " + tief[1] + " m².",
          "Grundlage sind Angaben von Mieterhaushalten. Gezählt werden nur Mieten, die in den sechs Jahren davor neu vereinbart oder geändert wurden (§ 558 Abs. 2 BGB)."],
      ueber: "Wann wurden diese Mieten erhoben?",
      titel: "Basismiete je m² nach Wohnungsgröße",
      fuss: qMS + " Nettokaltmiete.",
      szene: function () { return szeneKurve(false); } },
    { h: "Die Werte sind hochgerechnet, nicht neu erhoben",
      p: ["Die Befragung lief von " + MS.erhebung_zeitraum + ". " + fm(MS.haushalte_angeschrieben) + " Haushalte wurden angeschrieben.",
          "2025 hat die Stadt nicht neu befragt. Alle Werte wurden mit dem Verbraucherpreisindex angehoben: <strong>" + pm(MS.fortschreibung.prozent, 2) + "</strong> (" + MS.fortschreibung.zeitraum + ")."].concat(neuerMS ? ["Ein neuer Mietspiegel mit neuer Befragung soll beauftragt werden; die Befragung ist für das 2. Quartal 2027 vorgesehen (Stadtentwicklungsausschuss, 15.10.2026)."] : []),
      ueber: "Die Größe ist nur der Anfang. Als Nächstes zählt das Baujahr.",
      titel: "Basismiete vor und nach der Fortschreibung 2025",
      fuss: qMS + " Gestrichelte Linie aus den heutigen Werten zurückgerechnet (÷ " + fm(MS.fortschreibung.faktor, 4) + ").",
      szene: function () { return szeneKurve(true); } },
    { h: "Baujahr: von " + pm(bjMin.wert) + " bis " + pm(bjMax.wert),
      p: ["Auf die Basismiete kommen Zu- und Abschläge in Prozent. Bezugspunkt sind die Baujahre " + bjNull.n.replace(/ – /, " bis ") + ".",
          "Neuer heißt nicht immer teurer: Häuser " + bjMin.n.replace(/ – /, " bis ") + " liegen bei " + pm(bjMin.wert) + ", Häuser " + MS.baujahr[0].n + " bei " + pm(MS.baujahr[0].wert) + ". Ab 2016 sind es <strong>" + pm(bjMax.wert) + "</strong>."],
      ueber: "Dazu kommen Lage, Haustyp und Ausstattung.",
      titel: "Zu- und Abschlag nach Baujahr, in Prozent",
      fuss: qMS,
      szene: szeneBaujahr },
    { h: "Lage und Ausstattung verschieben den Wert weiter",
      p: ["Am meisten bringt: " + kurz(mMax.n) + " (" + pm(mMax.wert) + "). Am meisten kostet: " + kurz(mMin.n) + " (" + pm(mMin.wert) + ").",
          "Alle Prozente einer Wohnung werden zusammengezählt und dann auf die Basismiete angewendet."],
      ueber: "Wie das zusammen aussieht, zeigt eine Beispielwohnung.",
      titel: "Zu- und Abschläge für Lage, Haustyp und Ausstattung",
      fuss: qMS + " Fett: Merkmale der Beispielwohnung. Normale Wohnlage und Mehrfamilienhaus sind der Bezugspunkt (±0 %).",
      szene: szeneMerkmale },
    { h: "Eine Beispielwohnung: " + euro(ovm) + " je Quadratmeter",
      p: [BSP.flaeche + " m², " + posten.map(function (p) { return p.n; }).join(", ") + ", normale Wohnlage, Mehrfamilienhaus.",
          "Die Prozente ergeben zusammen " + pm(summe) + ". Aus " + euro(basis) + " Basismiete werden <strong>" + euro(ovm) + "</strong>. Das ist die ortsübliche Vergleichsmiete, für die ganze Wohnung " + fm(ovm * BSP.flaeche, 0) + " € im Monat."],
      ueber: "Ein Punkt auf der Achse. Genau genommen ist es aber kein Punkt.",
      titel: "Von der Basismiete zur Vergleichsmiete, in € je m²",
      fuss: qBsp,
      szene: function () { return szeneAchse(0); } },
    { h: "Die Vergleichsmiete ist eine Spanne",
      p: ["Der Mietspiegel nennt um jeden Wert eine Spanne von " + pm(MS.spanne.unten) + " bis " + pm(MS.spanne.oben) + ". Für die Beispielwohnung reicht sie von <strong>" + euro(unten) + " bis " + euro(oben) + "</strong>.",
          "Wo eine Wohnung in der Spanne liegt, hängt von Merkmalen ab, die die Tabellen nicht erfassen."],
      ueber: "An diesem Wert hängen zwei gesetzliche Grenzen. Die erste gilt für neue Verträge.",
      titel: "Vergleichsmiete und Spanne, in € je m²",
      fuss: qBsp,
      szene: function () { return szeneAchse(1); } },
    { h: "Neuer Vertrag: höchstens " + BR.aufschlag + " % darüber",
      p: ["Bei einer Neuvermietung darf die Miete höchstens " + BR.aufschlag + " % über der ortsüblichen Vergleichsmiete liegen. Das ist die Mietpreisbremse. Hier: <strong>" + euro(grenze) + "</strong>.",
          "Die gestrichelte Linie zeigt die Grenze, wenn der Vermieter den Wert bis an den oberen Rand der Spanne schiebt. Ob das zulässig ist, entscheidet im Streitfall ein Gericht.",
          "In Ingolstadt gilt die Bremse, weil die Stadt in der Bayerischen Mieterschutzverordnung steht, derzeit bis " + BR.laeuft_bis + "."],
      ueber: "Und wer schon in der Wohnung wohnt?",
      titel: "Mietpreisbremse bei Neuvermietung, in € je m²",
      fuss: qBsp,
      szene: function () { return szeneAchse(2); } },
    { h: "Laufender Vertrag: zwei Grenzen zugleich",
      p: ["Im laufenden Vertrag darf die Miete bis zur Vergleichsmiete steigen, in Ingolstadt aber um höchstens <strong>" + BR.kappung + " % in " + BR.kappung_jahre + " Jahren</strong>. Das ist die Kappungsgrenze.",
          "Angenommen, die Beispielwohnung kostet heute " + euro(BSP.heute) + " je m². Dann sind in " + BR.kappung_jahre + " Jahren höchstens " + euro(kappung) + " möglich. " +
          (bremstKappung ? "Hier bremst die Kappungsgrenze, nicht der Mietspiegel." : "Hier bremst der Mietspiegel, nicht die Kappungsgrenze.")],
      ueber: "Die Bremse für neue Verträge hat Ausnahmen. Nur eine lässt sich zählen.",
      titel: "Kappungsgrenze im laufenden Vertrag, in € je m²",
      fuss: qBsp + " Die heutige Miete ist eine Annahme.",
      szene: function () { return szeneAchse(3); } },
    { h: "Etwa jede siebte Wohnung ist als Neubau ausgenommen",
      p: ["Wohnungen, die nach dem 1. Oktober 2014 zum ersten Mal genutzt und vermietet wurden, sind von der Mietpreisbremse ausgenommen, auch bei jeder späteren Vermietung.",
          "Von " + von + " bis " + bis + " wurden in Ingolstadt <strong>" + fm(neu) + "</strong> Wohnungen fertig, bei " + fm(IN.bestand) + " Wohnungen insgesamt. Mitgezählt sind auch selbst genutzte Eigenheime.",
          "Für die anderen Ausnahmen (höhere Vormiete, umfassende Modernisierung, Kurzzeitvermietung) gibt es für Ingolstadt keine Zahlen. Der helle Teil des Balkens heißt also nicht, dass dort die Bremse greift."],
      ueber: "",
      titel: "Fertiggestellte Wohnungen je Jahr und Anteil am Bestand",
      fuss: IN.quelle + ". Bestand zum " + IN.bestand_stand + ".",
      szene: szeneNeubau },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: "Kleine Wohnungen kosten mehr pro Quadrat-Meter",
      p: ["Der Miet-Spiegel ist eine Tabelle von der Stadt. Dort steht: So viel Miete ist in Ingolstadt üblich.",
          "Am Anfang steht die Basis-Miete. Sie hängt nur von der Größe ab.",
          "Bei " + erste[0] + " Quadrat-Metern sind es <strong>" + ls(euro(erste[2])) + "</strong> pro Quadrat-Meter. Bei " + tief[0] + " bis " + tief[1] + " Quadrat-Metern sind es " + ls(euro(tief[2])) + "."],
      ueber: "Wie alt sind diese Zahlen?" },
    { h: "Die Zahlen sind hoch-gerechnet",
      p: ["Die Stadt hat Mieter gefragt: Wie viel Miete zahlen Sie? Das war " + MS.erhebung_zeitraum + ".",
          "Im Jahr 2025 hat die Stadt nicht neu gefragt. Sie hat alle Werte erhöht: um <strong>" + ls(pm(MS.fortschreibung.prozent, 2)).replace("+", "") + "</strong>. So viel sind die Preise in dieser Zeit gestiegen.",
          neuerMS ? "Im Jahr 2027 soll es eine neue Befragung geben. So ist es geplant." : ""],
      ueber: "Die Größe ist nur der Anfang. Auch das Bau-Jahr zählt." },
    { h: "Das Bau-Jahr ändert die Miete",
      p: ["Für das Bau-Jahr gibt es einen Zuschlag oder einen Abschlag.",
          "Zuschlag heißt: Die Miete ist höher. Abschlag heißt: Die Miete ist niedriger.",
          "Für Häuser ab dem Jahr 2016 ist der Zuschlag am größten: <strong>" + ls(pm(bjMax.wert)) + "</strong>."],
      ueber: "Dazu kommen die Lage und die Ausstattung." },
    { h: "Auch Lage und Ausstattung zählen",
      p: ["Lage heißt: Wo ist die Wohnung? Ausstattung heißt: Was gibt es in der Wohnung?",
          "Der größte Zuschlag: " + kurz(mMax.n) + " (" + ls(pm(mMax.wert)) + ").",
          "Der größte Abschlag: " + kurz(mMin.n) + " (" + ls(pm(mMin.wert)) + ").",
          "Alle Zuschläge und Abschläge werden zusammen-gezählt."],
      ueber: "Ein Beispiel zeigt, wie das geht." },
    { h: "Ein Beispiel: " + ls(euro(ovm)) + " pro Quadrat-Meter",
      p: ["Unsere Beispiel-Wohnung hat " + BSP.flaeche + " Quadrat-Meter.",
          "Die Basis-Miete ist " + ls(euro(basis)) + ". Mit allen Zuschlägen und Abschlägen sind es <strong>" + ls(euro(ovm)) + "</strong> pro Quadrat-Meter.",
          "Für die ganze Wohnung sind das " + fm(ovm * BSP.flaeche, 0) + " Euro im Monat. Das ist die orts-übliche Miete. Das heißt: So viel ist in Ingolstadt üblich."],
      ueber: "Genau genommen ist das kein fester Wert." },
    { h: "Die übliche Miete hat eine Spanne",
      p: ["Spanne heißt: Die übliche Miete kann etwas höher oder niedriger sein.",
          "Für die Beispiel-Wohnung sind das <strong>" + ls(euro(unten)) + " bis " + ls(euro(oben)) + "</strong> pro Quadrat-Meter."],
      ueber: "Für die Miete gibt es 2 Grenzen im Gesetz." },
    { h: "Neuer Miet-Vertrag: höchstens " + BR.aufschlag + " Prozent mehr",
      p: ["Sie ziehen in eine andere Wohnung? Dann darf die Miete höchstens " + BR.aufschlag + " Prozent über der üblichen Miete sein. Das heißt Miet-Preis-Bremse.",
          "Für die Beispiel-Wohnung sind das <strong>" + ls(euro(grenze)) + "</strong> pro Quadrat-Meter.",
          "Die Miet-Preis-Bremse gilt in Ingolstadt bis " + BR.laeuft_bis + ".",
          "Es gibt Ausnahmen. Im Streit entscheidet ein Gericht."],
      ueber: "Und wenn Sie schon in der Wohnung wohnen?" },
    { h: "Alter Miet-Vertrag: Die Miete darf nur langsam steigen",
      p: ["Sie wohnen schon in der Wohnung? Dann darf die Miete bis zur üblichen Miete steigen.",
          "Aber: Sie darf in " + BR.kappung_jahre + " Jahren höchstens um <strong>" + BR.kappung + " Prozent</strong> steigen.",
          "Ein Beispiel: Die Miete ist heute " + ls(euro(BSP.heute)) + " pro Quadrat-Meter. Dann darf sie in " + BR.kappung_jahre + " Jahren höchstens " + ls(euro(kappung)) + " sein."],
      ueber: "Für manche Wohnungen gilt die Miet-Preis-Bremse nicht." },
    { h: "Für neue Wohnungen gilt die Miet-Preis-Bremse nicht",
      p: ["Die Wohnung wurde nach dem 1. Oktober 2014 zum ersten Mal vermietet? Dann gilt die Miet-Preis-Bremse nicht.",
          "Von " + von + " bis " + bis + " wurden in Ingolstadt <strong>" + fm(neu) + "</strong> Wohnungen fertig gebaut. Insgesamt gibt es " + fm(IN.bestand) + " Wohnungen.",
          "Es gibt noch andere Ausnahmen. Dafür gibt es keine Zahlen."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    "Der Mietspiegel gilt bis " + MS.gueltig_bis + ". " + SCHRITTE.length + " Schritte zeigen, wie aus einer Tabelle eine Grenze für die Miete wird.",
    ledeLeicht: "Der Miet-Spiegel zeigt: So viel Miete ist in Ingolstadt üblich. Hier steht in " + SCHRITTE.length + " Schritten, wie man das ausrechnet. Diese Seite ist keine Rechts-Beratung.",
  });
})();
