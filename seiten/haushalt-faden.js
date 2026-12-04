/* Zu haushalt-faden.html: der Haushalt als roter Faden.

   Eine Buehne, ein Diagramm. Jeder Schritt beschreibt das Diagramm als Liste
   von Marken (Rechteck, Text, Linie, Linienzug), jede mit einem Schluessel.
   Beim Wechsel wandern Marken mit gleichem Schluessel an ihren neuen Platz,
   neue blenden ein, alte aus. So wird aus dem Balken "Gewerbesteuer" in
   Schritt 2 die Saeule 2026 in Schritt 3, und aus den Schulden in Mio. Euro
   in Schritt 6 die Schulden je Einwohner in Schritt 7.

   Alle Zahlen kommen aus data/haushalt.js; nur der Durchschnitt der
   Gewerbesteuer 2012 bis 2024 steht in data/hsk.js (Konzept S. 58). */
(function () {
  "use strict";

  var D = window.HAUSHALT_DATEN, HSK = window.HSK_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;

  var JAHR = D.aktuelles_jahr;
  var HG = D.jahre[JAHR].hauptgruppen;
  var VB = D.vorbericht_aktuell;
  var VV = D.verwaltungs_vermoegenshaushalt_aktuell;
  var ZR = D.zeitreihe;

  var F = { e1: "#14505c", e2: "#2f7080", e3: "#6ba0ac", e4: "#a9c7ce", e5: "#8fb5be",
            a1: "#96551f", a4: "#ddb989", rot: "#b00e2b", text: "#16232b", grau: "#8f8779" };

  var fm = FD.fm;
  function mio(n) { return fm(n / 1e6, 1); }
  function mioE(n) { return mio(n) + " Mio.\u00a0€"; }
  function vz(n) { return (n > 0 ? "+" : n < 0 ? "−" : "±") + fm(Math.abs(n) / 1e6, 1); }
  function nachJahr(liste, jahr) { return liste.filter(function (e) { return e.jahr === jahr; })[0]; }

  /* ---- Zahlen ---------------------------------------------------------- */
  var einn = D.jahre[JAHR].summe_einnahmen, ausg = D.jahre[JAHR].summe_ausgaben, luecke = ausg - einn;
  var steuern = HG["0"].ansatz, personal = HG["4"].ansatz;
  function unter(code) {
    var u = HG["0"].untergruppen.filter(function (x) { return x.code === code; })[0];
    return u ? u.ansatz : 0;
  }
  var est = unter("010"), gew = unter("003"), ust = unter("012"), grst = unter("001");
  var steuerRest = steuern - est - gew - ust - grst;
  var gewReihe = ZR.map(function (z) { return { jahr: z.jahr, art: z.art, wert: z.posten["003"], personal: z.hauptgruppen["4"] }; });
  var gewHoch = gewReihe.reduce(function (a, b) { return b.wert > a.wert ? b : a; });
  var gewSchnitt = HSK && HSK.bericht.steuern.gewerbesteuer_schnitt_2012_2024_mio * 1e6;
  var planErg = D.plan_ergebnis.map(function (p) {
    return { jahr: p.jahr, plan: p.plan.posten["003"], erg: p.ergebnis.posten["003"] };
  });
  var persA = gewReihe[0], persB = gewReihe[gewReihe.length - 1];
  var persPlus = Math.round((persB.personal / persA.personal - 1) * 100);
  var schuldJahre = VB.schulden_kernhaushalt.map(function (s) {
    return { jahr: s.jahr, art: s.art, schulden: s.stand, ruecklage: (nachJahr(VB.ruecklage, s.jahr) || {}).stand || 0 };
  });
  var sjA = schuldJahre[0], sjB = schuldJahre[schuldJahre.length - 1];
  var kopf = VB.schulden_je_einwohner.filter(function (e) { return e.jahr >= sjA.jahr; });
  var kopfLetzt = kopf[kopf.length - 1];
  var kopfVergleich = VB.schulden_je_einwohner.filter(function (e) { return e.kreisfreie_staedte; }).pop();

  var R = FD.R, T = FD.T, L = FD.L, P = FD.P;

  var X0 = 20, BREIT = 600, BASIS = 380, HOCH = 250;

  /* Schritt 1: Einnahmen gegen Ausgaben. */
  function szeneBilanz() {
    var s = BREIT / (ausg / 1e6), m = [];
    var wS = steuern / 1e6 * s, wE = einn / 1e6 * s, wP = personal / 1e6 * s, wL = luecke / 1e6 * s;
    m.push(T("lab-e", X0, 96, "Einnahmen " + mioE(einn), "d-gross"));
    m.push(R("steuern", X0, 110, wS, 64, F.e1));
    m.push(T("steuern-t1", X0 + 10, 138, "Steuern, Zuweisungen", "d-hell"));
    m.push(T("steuern-t2", X0 + 10, 157, mioE(steuern), "d-hell"));
    m.push(R("e-rest", X0 + wS, 110, wE - wS, 64, F.e3));
    m.push(T("e-rest-t1", X0 + wS + 10, 138, "Alle übrigen Einnahmen", "d-hell"));
    m.push(T("e-rest-t2", X0 + wS + 10, 157, mioE(einn - steuern), "d-hell"));
    m.push(R("luecke", X0 + wE, 110, wL, 64, "none", { stroke: F.rot, dash: "5 4", sw: 2 }));
    m.push(T("luecke-t", X0 + BREIT, 96, mioE(luecke) + " fehlen", "d-rot", "end"));
    m.push(T("lab-a", X0, 266, "Ausgaben " + mioE(ausg), "d-gross"));
    m.push(R("personal", X0, 280, wP, 64, F.a1));
    m.push(T("personal-t1", X0 + 10, 308, "Personal", "d-hell"));
    m.push(T("personal-t2", X0 + 10, 327, mioE(personal), "d-hell"));
    m.push(R("a-rest", X0 + wP, 280, BREIT - wP, 64, F.a4));
    m.push(T("a-rest-t1", X0 + wP + 10, 308, "Alles andere", "d-wert"));
    m.push(T("a-rest-t2", X0 + wP + 10, 327, mioE(ausg - personal), "d-wert"));
    return m;
  }

  /* Schritt 2: der Steuerbalken, aufgefaltet. */
  function szeneSteuern() {
    var s = BREIT / (steuern / 1e6), m = [], x = X0;
    var teile = [
      { k: "est", n: "Einkommensteuer (Anteil der Stadt)", w: est, f: F.e2 },
      { k: "gew-" + JAHR, n: "Gewerbesteuer", w: gew, f: F.e1, stark: true },
      { k: "zuw", n: "Zuweisungen vom Land und Sonstiges", w: steuerRest, f: F.e4 },
      { k: "ust", n: "Umsatzsteuer (Anteil der Stadt)", w: ust, f: F.e3 },
      { k: "grst", n: "Grundsteuer B", w: grst, f: F.e5 },
    ];
    m.push(T("lab-e", X0, 96, "Steuern und Zuweisungen " + mioE(steuern), "d-gross"));
    m.push(R("steuern", X0, 110, BREIT, 64, F.e1, { o: 0.1 }));
    teile.forEach(function (t, i) {
      var w = t.w / 1e6 * s;
      m.push(R(t.k, x, 110, w - 2, 64, t.f));
      x += w;
      var y = 222 + i * 36;
      m.push(R("leg-" + t.k, X0, y - 12, 14, 14, t.f));
      m.push(T("legn-" + t.k, X0 + 24, y, t.n, t.stark ? "d-wert" : "d-klein"));
      m.push(T("legw-" + t.k, X0 + BREIT, y, mioE(t.w), "d-wert", "end"));
    });
    return m;
  }

  /* Schritt 3 bis 5: Gewerbesteuer je Jahr als Saeulen. */
  var K = HOCH / 240;
  function sx(i) { return 36 + i * 100; }
  function saeulen(o, oPlan, mitWert) {
    var m = [];
    gewReihe.forEach(function (g, i) {
      var h = g.wert / 1e6 * K, plan = g.art !== "ergebnis";
      m.push(R("gew-" + g.jahr, sx(i), BASIS - h, 58, h, F.e1, { o: plan ? oPlan : o }));
      if (mitWert) m.push(T("gv-" + g.jahr, sx(i) + 29, BASIS - h - 8, mio(g.wert), "d-wert", "middle"));
      m.push(T("gj-" + g.jahr, sx(i) + 29, BASIS + 20, String(g.jahr), "d-klein", "middle"));
      if (plan) m.push(T("gp-" + g.jahr, sx(i) + 29, BASIS + 41, "(Plan)", "d-klein", "middle"));
    });
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }
  function szeneGewerbe() {
    var m = saeulen(1, 0.5, true);
    if (gewSchnitt) {
      var y = BASIS - gewSchnitt / 1e6 * K;
      m.push(L("schnitt", X0, y, X0 + BREIT, y, F.text, { dash: "4 4" }));
      m.push(T("schnitt-t", X0 + BREIT, y - 7, "Schnitt 2012–2024: " + mioE(gewSchnitt), "d-klein", "end"));
    }
    return m;
  }
  function szenePlan() {
    var m = saeulen(1, 0.5, true);
    m.push(L("pl-leg", X0, 60, X0 + 30, 60, F.text, { sw: 3 }));
    m.push(T("pl-leg-t", X0 + 38, 64, "so war es geplant", "d-klein"));
    planErg.forEach(function (p) {
      var i = gewReihe.map(function (g) { return g.jahr; }).indexOf(p.jahr);
      if (i < 0) return;
      var yP = BASIS - p.plan / 1e6 * K, yE = BASIS - p.erg / 1e6 * K;
      m.push(L("pl-" + p.jahr, sx(i) - 7, yP, sx(i) + 65, yP, F.text, { sw: 3 }));
      m.push(T("pd-" + p.jahr, sx(i) + 29, Math.max(yE, yP) + 20, vz(p.erg - p.plan), "d-hell", "middle"));
      /* Der Wert rueckt ueber den Planstrich, wenn der hoeher liegt. */
      m.forEach(function (x) { if (x.k === "gv-" + p.jahr) x.y = Math.min(yE, yP) - 9; });
    });
    return m;
  }
  function szenePersonal() {
    var m = saeulen(0.3, 0.18, false), pts = [];
    gewReihe.forEach(function (g, i) { pts.push(sx(i) + 29, BASIS - g.personal / 1e6 * K); });
    m.push(P("pers-linie", pts, F.a1));
    m.push(T("pers-a", pts[0], pts[1] - 12, "Personal " + mio(persA.personal), "d-wert", "middle"));
    m.push(T("pers-b", pts[pts.length - 2] + 29, pts[pts.length - 1] - 12, "Personal " + mio(persB.personal), "d-wert", "end"));
    var last = gewReihe.length - 1;
    m.push(T("gew-b", sx(last) + 58, BASIS - gewReihe[last].wert / 1e6 * K - 8, "Gewerbesteuer " + mio(gewReihe[last].wert), "d-klein", "end"));
    return m;
  }

  /* Schritt 6: Ruecklage und Schulden. */
  function szeneSchulden() {
    var m = [], max = 0;
    schuldJahre.forEach(function (s) { max = Math.max(max, s.schulden, s.ruecklage); });
    var k = HOCH / (max / 1e6 * 1.08);
    m.push(R("leg-rl", X0, 50, 14, 14, F.e2));
    m.push(T("leg-rl-t", X0 + 22, 62, "Rücklage (Erspartes)", "d-klein"));
    m.push(R("leg-sc", X0 + 190, 50, 14, 14, F.rot));
    m.push(T("leg-sc-t", X0 + 212, 62, "Schulden", "d-klein"));
    schuldJahre.forEach(function (s, i) {
      var gx = 50 + i * 150, hR = s.ruecklage / 1e6 * k, hS = s.schulden / 1e6 * k, o = s.art === "plan" ? 0.6 : 1;
      m.push(R("rl-" + s.jahr, gx, BASIS - hR, 52, hR, F.e2, { o: o }));
      m.push(T("rv-" + s.jahr, gx + 26, BASIS - hR - 8, mio(s.ruecklage), "d-wert", "middle"));
      m.push(R("sc-" + s.jahr, gx + 58, BASIS - hS, 52, hS, F.rot, { o: o }));
      m.push(T("sv-" + s.jahr, gx + 84, BASIS - hS - 8, mio(s.schulden), "d-wert", "middle"));
      m.push(T("sj-" + s.jahr, gx + 55, BASIS + 20, String(s.jahr), "d-klein", "middle"));
      if (s.art !== "ergebnis") m.push(T("sp-" + s.jahr, gx + 55, BASIS + 41, s.art === "plan" ? "(Plan)" : "(vorläufig)", "d-klein", "middle"));
    });
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }

  /* Schritt 7: dieselben Schulden, geteilt durch die Einwohner. */
  function szeneKopf() {
    var m = [], max = kopfLetzt.ingolstadt * 1.08, k = HOCH / max, n = kopf.length;
    var schritt = (BREIT - 20) / n;
    kopf.forEach(function (e, i) {
      var x = X0 + 14 + i * schritt, h = e.ingolstadt * k;
      m.push(R("sc-" + e.jahr, x, BASIS - h, 54, h, F.rot, { o: e.art === "plan" ? 0.6 : 1 }));
      m.push(T("sv-" + e.jahr, x + 27, BASIS - h - 8, fm(e.ingolstadt) + " €", "d-wert", "middle"));
      m.push(T("sj-" + e.jahr, x + 27, BASIS + 20, String(e.jahr), "d-klein", "middle"));
      if (e.art === "plan") m.push(T("sp-" + e.jahr, x + 27, BASIS + 41, "(Plan)", "d-klein", "middle"));
    });
    if (kopfVergleich) {
      var y = BASIS - kopfVergleich.kreisfreie_staedte * k;
      m.push(L("vgl", X0, y, X0 + 250, y, F.text, { dash: "4 4" }));
      m.push(T("vgl-t0", X0, y - 28, "Kreisfreie Städte in Bayern", "d-klein"));
      m.push(T("vgl-t", X0, y - 8, kopfVergleich.jahr + ": " + fm(kopfVergleich.kreisfreie_staedte) + "\u00a0€", "d-klein"));
    }
    m.push(L("achse", X0, BASIS, X0 + BREIT, BASIS, F.grau));
    return m;
  }

  /* ---- Schritte: Text links, Szene rechts ------------------------------ */
  var planSatz = planErg.map(function (p) {
    return p.jahr + " waren " + mio(p.plan) + " geplant und es kamen " + mio(p.erg);
  }).join(", ") + " Mio.\u00a0€.";

  var SCHRITTE = [
    { h: mioE(luecke) + " fehlen",
      p: ["Für " + JAHR + " plant die Stadt Ausgaben von <strong>" + mioE(ausg) + "</strong>. Dem stehen Einnahmen von <strong>" + mioE(einn) + "</strong> gegenüber.",
          "Dabei sind " + mioE(VV.kreditaufnahme_investitionen) + " neue Kredite für Investitionen schon als Einnahme eingerechnet."],
      ueber: "Der größte Einnahmeblock sind Steuern und Zuweisungen. Dort beginnt die Erklärung.",
      titel: "Einnahmen und Ausgaben " + JAHR,
      fuss: "Haushaltsplan " + JAHR + ", Gruppierungsübersicht. Planzahlen.",
      szene: szeneBilanz },
    { h: "Was im Steuerblock steckt",
      p: ["Von den " + mioE(steuern) + " kommt am meisten aus dem städtischen Anteil an der Einkommensteuer: <strong>" + mioE(est) + "</strong>.",
          "Die Gewerbesteuer, die Unternehmen direkt an die Stadt zahlen, bringt <strong>" + mioE(gew) + "</strong>."],
      ueber: "Das war nicht immer so. Folgen Sie dem Balken der Gewerbesteuer.",
      titel: "Steuern und Zuweisungen " + JAHR + ", aufgeteilt",
      fuss: "Haushaltsplan " + JAHR + ", Hauptgruppe 0. Planzahlen.",
      szene: szeneSteuern },
    { h: "Die Gewerbesteuer ist eingebrochen",
      p: [gewHoch.jahr + " nahm die Stadt <strong>" + mioE(gewHoch.wert) + "</strong> Gewerbesteuer ein. Für " + JAHR + " plant sie mit <strong>" + mioE(gew) + "</strong>." +
          (gewSchnitt ? " Im Schnitt der Jahre 2012 bis 2024 waren es " + mioE(gewSchnitt) + "." : "")],
      ueber: "Lässt sich so eine Einnahme überhaupt planen?",
      titel: "Gewerbesteuer je Jahr, in Mio. €",
      fuss: "Bis 2024 Rechnungsergebnisse, 2025 und 2026 Haushaltsansatz. Durchschnitt: Haushaltssicherungskonzept, S. 58.",
      szene: szeneGewerbe },
    { h: "Geplant und tatsächlich",
      p: ["Die Gewerbesteuer schwankt stärker als jede andere große Einnahme. " + planSatz],
      ueber: "Die Einnahmen schwanken. Und die Ausgaben?",
      titel: "Gewerbesteuer: Plan und Ergebnis, in Mio. €",
      fuss: "Abweichung des Ergebnisses vom Plan. Für 2025 und 2026 liegt noch kein Ergebnis vor.",
      szene: szenePlan },
    { h: "Die Ausgaben wachsen stetig",
      p: ["Der größte Ausgabenposten ist das Personal. Er stieg von " + mioE(persA.personal) + " (" + persA.jahr + ") auf <strong>" + mioE(persB.personal) + "</strong> (" + persB.jahr + ", Plan). Das sind plus " + persPlus + " %.",
          "Die Linie kennt keine Ausschläge, die Säulen schon."],
      ueber: "Was passiert, wenn Einnahmen fallen und Ausgaben steigen?",
      titel: "Personalausgaben und Gewerbesteuer, in Mio. €",
      fuss: "Bis 2024 Rechnungsergebnisse, 2025 und 2026 Haushaltsansatz.",
      szene: szenePersonal },
    { h: "Erst das Ersparte, dann Kredite",
      p: ["Ende " + sjA.jahr + " hatte die Stadt <strong>" + mioE(sjA.ruecklage) + "</strong> Rücklage und " + (sjA.schulden ? mioE(sjA.schulden) : "keine") + " Schulden im Kernhaushalt.",
          "Ende " + sjB.jahr + " soll die Rücklage bei " + mioE(sjB.ruecklage) + " liegen, dem gesetzlichen Minimum. Die Schulden steigen nach Plan auf <strong>" + mioE(sjB.schulden) + "</strong>."],
      ueber: "Die roten Säulen bleiben stehen. Geteilt durch alle, die hier wohnen:",
      titel: "Rücklage und Schulden zum Jahresende, in Mio. €",
      fuss: "Vorbericht zum Haushalt " + JAHR + ". Schulden der städtischen Unternehmen sind nicht enthalten.",
      szene: szeneSchulden },
    { h: fm(kopfLetzt.ingolstadt) + "\u00a0€ je Einwohner bis " + kopfLetzt.jahr,
      p: ["Bis " + sjA.jahr + " war Ingolstadt im Kernhaushalt schuldenfrei. Nach der Finanzplanung sind es " + kopfLetzt.jahr + " <strong>" + fm(kopfLetzt.ingolstadt) + "\u00a0€</strong> je Einwohner." +
          (kopfVergleich ? " Die kreisfreien Städte in Bayern lagen " + kopfVergleich.jahr + " im Schnitt bei " + fm(kopfVergleich.kreisfreie_staedte) + "\u00a0€." : "")],
      ueber: "",
      titel: "Schulden des Kernhaushalts je Einwohner",
      fuss: "Bis 2023 amtliche Statistik, danach von der Stadt gerechnet mit " + fm(VB.einwohner.anzahl) + " Einwohnern. Vergleichswerte nur bis " + (kopfVergleich ? kopfVergleich.jahr : "2023") + ".",
      szene: szeneKopf },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: "Es fehlen " + ls(mioE(luecke)),
      p: ["Die Stadt will im Jahr " + JAHR + " so viel Geld ausgeben: <strong>" + ls(mioE(ausg)) + "</strong>.",
          "Die Stadt bekommt aber nur so viel Geld: <strong>" + ls(mioE(einn)) + "</strong>.",
          "Dabei sind neue Kredite schon mit-gezählt. Ein Kredit ist geliehenes Geld. Die neuen Kredite sind " + ls(mioE(VV.kreditaufnahme_investitionen)) + "."],
      ueber: "Das meiste Geld bekommt die Stadt aus Steuern. Damit fängt die Erklärung an." },
    { h: "Woher kommen die Steuern?",
      p: ["Am meisten Geld kommt aus der Einkommen-Steuer: <strong>" + ls(mioE(est)) + "</strong>. Diese Steuer zahlen Menschen von ihrem Lohn. Die Stadt bekommt einen Teil davon.",
          "Die Gewerbe-Steuer zahlen Firmen direkt an die Stadt. Sie bringt <strong>" + ls(mioE(gew)) + "</strong>."],
      ueber: "Früher war die Gewerbe-Steuer viel höher." },
    { h: "Die Gewerbe-Steuer ist stark gesunken",
      p: ["Im Jahr " + gewHoch.jahr + " hat die Stadt <strong>" + ls(mioE(gewHoch.wert)) + "</strong> Gewerbe-Steuer bekommen.",
          "Für das Jahr " + JAHR + " rechnet die Stadt nur noch mit <strong>" + ls(mioE(gew)) + "</strong>."],
      ueber: "Kann man diese Steuer gut planen?" },
    { h: "Der Plan stimmt oft nicht",
      p: ["Die Gewerbe-Steuer ist jedes Jahr anders. Mal kommt mehr Geld als geplant. Mal kommt weniger.",
          "Das Bild zeigt für jedes Jahr: So viel war geplant. Und so viel kam wirklich."],
      ueber: "Und wie ist es bei den Ausgaben?" },
    { h: "Die Ausgaben werden jedes Jahr mehr",
      p: ["Am meisten Geld gibt die Stadt für ihre Mitarbeiter aus.",
          "Im Jahr " + persA.jahr + " waren es " + ls(mioE(persA.personal)) + ".",
          "Im Jahr " + persB.jahr + " sollen es <strong>" + ls(mioE(persB.personal)) + "</strong> sein."],
      ueber: "Was passiert, wenn weniger Geld kommt und mehr Geld gebraucht wird?" },
    { h: "Erst das Ersparte. Dann Kredite.",
      p: ["Ende " + sjA.jahr + " hatte die Stadt <strong>" + ls(mioE(sjA.ruecklage)) + "</strong> gespart." + (sjA.schulden ? " Und sie hatte " + ls(mioE(sjA.schulden)) + " Schulden." : " Und sie hatte keine Schulden."),
          "Ende " + sjB.jahr + " sollen nur noch " + ls(mioE(sjB.ruecklage)) + " gespart sein. Weniger darf es nach dem Gesetz nicht sein.",
          "Die Schulden sollen dann so hoch sein: <strong>" + ls(mioE(sjB.schulden)) + "</strong>.",
          "Hier zählen nur die Schulden von der Stadt selbst. Die Schulden von den Firmen der Stadt zählen nicht mit."],
      ueber: "Wie viel ist das für jeden Menschen in Ingolstadt?" },
    { h: fm(kopfLetzt.ingolstadt) + " Euro Schulden für jeden Einwohner",
      p: ["Bis zum Jahr " + sjA.jahr + " hatte die Stadt keine Schulden.",
          "Im Jahr " + kopfLetzt.jahr + " sollen es <strong>" + fm(kopfLetzt.ingolstadt) + " Euro</strong> für jeden Einwohner sein. So plant es die Stadt.",
          kopfVergleich ? "Zum Vergleich: Die kreis-freien Städte in Bayern hatten im Jahr " + kopfVergleich.jahr + " im Durchschnitt " + fm(kopfVergleich.kreisfreie_staedte) + " Euro. Kreis-freie Städte sind größere Städte wie Ingolstadt." : ""],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    "Ingolstadt plant " + JAHR + " mit " + mioE(ausg) + " Ausgaben und " + mioE(einn) + " Einnahmen. " +
    "Wie es dazu kam, zeigen " + SCHRITTE.length + " Schritte, die aufeinander aufbauen.",
    ledeLeicht: "Die Stadt Ingolstadt gibt mehr Geld aus, als sie bekommt. Hier steht in " + SCHRITTE.length + " Schritten, warum das so ist.",
  });
})();
