/* Zu wohnen-faden.html: Wohnen als roter Faden.

   Ab Schritt 2 stehen sieben Zeilen, je Eigentuemergruppe eine. Sie bleiben
   stehen und wechseln nur die Messgroesse: Anzahl Wohnungen, Miete je m²,
   Leerstand, kurzfristig vermietbarer Leerstand. Im letzten Schritt werden
   aus den Zeilen acht Staedte, die Darstellung bleibt dieselbe.

   Alle Zahlen aus data/wohnen.js (Zensus 2022). "Bund oder Land" (43
   Wohnungen) ist nicht gezeigt; der Wert taugt laut Datenhinweis nicht zum
   Vergleich. */
(function () {
  "use strict";

  var D = window.WOHNEN_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, fm = FD.fm;
  var Z = D.zensus, N = Z.nutzung[2022], H = Z.haushalte[2022];

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", prim: "#003e59", e1: "#14505c", e2: "#2f7080",
            e3: "#6ba0ac", rot: "#b00e2b", stadt: "#b6752f" };
  function pz(n, st) { return fm(n, st == null ? 1 : st) + " %"; }
  function euro(n) { return fm(n, 2) + " €"; }

  var gruppen = Z.eigentum.filter(function (e) { return e.id !== "bund_land"; })
    .sort(function (a, b) { return b.wohnungen - a.wohnungen; });
  var klein = Z.eigentum.filter(function (e) { return e.id === "bund_land"; })[0];
  function gruppe(id) { return gruppen.filter(function (e) { return e.id === id; })[0]; }
  var kommunal = gruppe("kommunal");
  function extrem(feld, hoch) {
    return gruppen.reduce(function (a, b) { return (hoch ? b[feld] > a[feld] : b[feld] < a[feld]) ? b : a; });
  }
  var staedte = Z.vergleich.slice().sort(function (a, b) { return b.leer_marktaktiv - a.leer_marktaktiv; });
  var platz = staedte.map(function (s) { return s.stadt; }).indexOf("Ingolstadt") + 1;
  var mietAnteil = H.miete / H.gesamt * 100;

  var X0 = 20, BREIT = 600, MAXB = 470;

  /* Schritt 1: alle Wohnungen in einem Balken. */
  function szeneNutzung() {
    var s = BREIT / N.gesamt, m = [], x = X0;
    var teile = [
      { k: "miet", n: "vermietet", w: N.vermietet, f: F.e1 },
      { k: "selbst", n: "von Eigentümern selbst bewohnt", w: N.eigentuemer, f: F.e3 },
      { k: "leer", n: "leer", w: N.leer, f: F.rot },
      { k: "ferien", n: "Ferien- und Freizeitwohnungen", w: N.ferien, f: F.grau },
    ];
    m.push(T("nu-l", X0, 96, fm(N.gesamt) + " Wohnungen", "d-gross"));
    teile.forEach(function (t, i) {
      var w = t.w * s, y = 228 + i * 34;
      m.push(R("nu-" + t.k, x, 110, Math.max(w - 2, 1.5), 70, t.f));
      m.push(R("nuk-" + t.k, X0, y - 12, 14, 14, t.f));
      m.push(T("nun-" + t.k, X0 + 24, y, t.n, "d-klein"));
      m.push(T("nuw-" + t.k, X0 + BREIT, y, fm(t.w) + "  ·  " + pz(t.w / N.gesamt * 100), "d-wert", "end"));
      x += w;
    });
    return m;
  }

  /* Schritt 2 bis 6: Zeilen mit Balken. geist = heller Balken dahinter. */
  function zeilen(liste, name, wert, anzeige, max, opt) {
    var m = [], s = MAXB / max;
    liste.forEach(function (e, i) {
      var y = 62 + i * 44, w = wert(e) * s;
      m.push(T("n" + i, X0, y, name(e), opt.stark && opt.stark(e) ? "d-wert" : "d-klein"));
      if (opt.geist) m.push(R("g" + i, X0, y + 7, opt.geist(e) * s, 17, F.leer, { unten: true }));
      m.push(R("b" + i, X0, y + 7, w, 17, opt.farbe ? opt.farbe(e) : F.e2));
      m.push(T("v" + i, X0 + (opt.geist ? Math.max(w, opt.geist(e) * s) : w) + 9, y + 21, anzeige(e), "d-wert"));
    });
    if (opt.ref) {
      var x = X0 + opt.ref.wert * s;
      m.push(L("ref", x, 44, x, 62 + liste.length * 44 - 12, F.grau, { dash: "4 4" }));
      m.push(T("ref-t", x, 36, opt.ref.text, "d-klein", "middle"));
    }
    return m;
  }
  function eName(e) { return e.n; }
  function szeneAnzahl() {
    return zeilen(gruppen, eName, function (e) { return e.wohnungen; }, function (e) { return fm(e.wohnungen); },
      gruppen[0].wohnungen, {});
  }
  function szeneMiete() {
    return zeilen(gruppen, eName, function (e) { return e.miete; }, function (e) { return euro(e.miete); }, 12,
      { ref: { wert: Z.gesamt.miete, text: "alle: " + euro(Z.gesamt.miete) } });
  }
  function szeneLeer() {
    return zeilen(gruppen, eName, function (e) { return e.leer_quote; }, function (e) { return pz(e.leer_quote); }, 10.5, {});
  }
  function szeneMarkt() {
    return zeilen(gruppen, eName, function (e) { return e.leer_marktaktiv; },
      function (e) { return pz(e.leer_marktaktiv) + "  von " + pz(e.leer_quote); }, 10.5,
      { geist: function (e) { return e.leer_quote; } });
  }
  function szeneStaedte() {
    return zeilen(staedte, function (s) { return s.stadt; }, function (s) { return s.leer_marktaktiv; },
      function (s) { return pz(s.leer_marktaktiv) + "  von " + pz(s.leer); }, 10.5,
      { geist: function (s) { return s.leer; },
        farbe: function (s) { return s.stadt === "Ingolstadt" ? F.prim : F.e3; },
        stark: function (s) { return s.stadt === "Ingolstadt"; } });
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var mietHoch = extrem("miete", true), mietTief = extrem("miete", false);
  var leerHoch = extrem("leer_quote", true);
  var quelle = "Zensus 2022, Stichtag " + Z.stichtag + ".";
  var ohne = klein ? " „" + klein.n + "“ (" + fm(klein.wohnungen) + " Wohnungen) ist nicht gezeigt." : "";

  var SCHRITTE = [
    { h: fm(N.vermietet) + " Wohnungen sind vermietet",
      p: ["Am " + Z.stichtag + " gab es in Ingolstadt " + fm(N.gesamt) + " Wohnungen. In " + fm(N.eigentuemer) + " wohnten die Eigentümer selbst, <strong>" + fm(N.leer) + "</strong> standen leer.",
          "Auf Haushalte gerechnet wohnen <strong>" + pz(mietAnteil) + "</strong> zur Miete."],
      ueber: "Ein Balken, alle Wohnungen. Wem gehören sie?",
      titel: "Wie die Wohnungen genutzt werden",
      fuss: quelle,
      szene: szeneNutzung },
    { h: "Sieben Gruppen von Eigentümern",
      p: ["Die meisten Wohnungen gehören Privatpersonen (" + fm(gruppen[0].wohnungen) + ") und Eigentümergemeinschaften (" + fm(gruppen[1].wohnungen) + ").",
          "Der Stadt und ihrer Wohnungsgesellschaft gehören <strong>" + fm(kommunal.wohnungen) + "</strong>, vor allem über die GWG."],
      ueber: "Die sieben Zeilen bleiben stehen. Jetzt zeigen sie die Miete.",
      titel: "Wohnungen nach Eigentümer",
      fuss: quelle + ohne,
      szene: szeneAnzahl },
    { h: "Wer vermietet, bestimmt den Preis mit",
      p: ["Im Schnitt aller laufenden Mietverträge zahlt man " + euro(Z.gesamt.miete) + " je Quadratmeter, netto kalt.",
          "Am höchsten liegt die Miete in der Gruppe „" + mietHoch.n + "“ (<strong>" + euro(mietHoch.miete) + "</strong>), am niedrigsten in der Gruppe „" + mietTief.n +
          "“ (" + euro(mietTief.miete) + "). Bei den kommunalen Wohnungen sind es <strong>" + euro(kommunal.miete) + "</strong>."],
      ueber: "Und wo stehen Wohnungen leer?",
      titel: "Durchschnittliche Nettokaltmiete je m² nach Eigentümer",
      fuss: quelle + " Laufende Mietverträge, keine Angebotsmieten." + ohne,
      szene: szeneMiete },
    { h: "Leerstand: von " + pz(extrem("leer_quote", false).leer_quote) + " bis " + pz(leerHoch.leer_quote),
      p: ["Insgesamt standen " + fm(N.leer) + " Wohnungen leer, das sind " + pz(N.leer / N.gesamt * 100) + ".",
          "Bei den kommunalen Wohnungen waren es <strong>" + pz(kommunal.leer_quote) + "</strong>. Am höchsten ist die Quote in der Gruppe „" + leerHoch.n +
          "“ (" + fm(leerHoch.leer) + " von " + fm(leerHoch.wohnungen) + " Wohnungen)."],
      ueber: "Leer heißt nicht frei. Wie viel davon wäre zu haben?",
      titel: "Anteil leerstehender Wohnungen nach Eigentümer",
      fuss: quelle + " Als leer zählt jede Wohnung, in der am Stichtag niemand wohnte." + ohne,
      szene: szeneLeer },
    { h: "Kurzfristig vermietbar sind " + pz(Z.gesamt.leer_marktaktiv),
      p: ["Der Zensus weist eine zweite Zahl aus: Wohnungen, die kurzfristig vermietet werden könnten. Wohnungen, die wegen Sanierung oder Abriss leer stehen, zählen nicht mit.",
          "Der helle Balken ist der gesamte Leerstand, der dunkle der kurzfristig vermietbare."],
      ueber: "Ist das viel? Dieselbe Darstellung für acht bayerische Großstädte:",
      titel: "Leerstand gesamt und kurzfristig vermietbar",
      fuss: quelle + " Kurzfristig vermietbar: nur Häuser ab drei Wohnungen." + ohne,
      szene: szeneMarkt },
    { h: "Ingolstadt auf Platz " + platz + " von " + staedte.length,
      p: ["Beim kurzfristig vermietbaren Leerstand liegt Ingolstadt mit <strong>" + pz(Z.gesamt.leer_marktaktiv) + "</strong> " +
          (platz === 1 ? "an der Spitze" : "hinter " + staedte.slice(0, platz - 1).map(function (s) { return s.stadt + " (" + pz(s.leer_marktaktiv) + ")"; }).join(" und ")) + ".",
          "Seit dem Zensus ist die Zahl der Wohnungen laut Verwaltung von rund " + fm(D.fortschreibung.wohnungen_2022) + " auf rund " + fm(D.fortschreibung.wohnungen_2025) + " gestiegen. Wie viele davon leer stehen, zählt niemand."],
      ueber: "",
      titel: "Leerstand in bayerischen Großstädten",
      fuss: quelle + " Sortiert nach kurzfristig vermietbarem Leerstand.",
      szene: szeneStaedte },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: fm(N.vermietet) + " Wohnungen sind vermietet",
      p: ["In Ingolstadt gibt es " + fm(N.gesamt) + " Wohnungen.",
          "In " + fm(N.eigentuemer) + " Wohnungen wohnen die Besitzer selbst.",
          "<strong>" + fm(N.leer) + "</strong> Wohnungen sind leer.",
          "Ungefähr " + Math.round(mietAnteil / 10) + " von 10 Haushalten wohnen zur Miete."],
      ueber: "Wem gehören die Wohnungen?" },
    { h: "Wem gehören die Wohnungen?",
      p: ["Die meisten Wohnungen gehören einzelnen Menschen: " + fm(gruppen[0].wohnungen) + ".",
          fm(gruppen[1].wohnungen) + " Wohnungen gehören Eigentümer-Gemeinschaften. Das sind Häuser mit mehreren Besitzern.",
          "<strong>" + fm(kommunal.wohnungen) + "</strong> Wohnungen gehören der Stadt und ihrer Wohnungs-Firma. Die Firma heißt GWG."],
      ueber: "Jetzt zeigt das Bild die Miete." },
    { h: "Die Miete ist nicht überall gleich",
      p: ["Im Durchschnitt kostet ein Quadrat-Meter " + ls(euro(Z.gesamt.miete)) + " im Monat. Das ist die Miete ohne Heizung und Wasser.",
          "Bei den Wohnungen von der Stadt sind es <strong>" + ls(euro(kommunal.miete)) + "</strong>.",
          "Am höchsten ist die Miete in der Gruppe „" + mietHoch.n + "“: " + ls(euro(mietHoch.miete)) + ". Am niedrigsten in der Gruppe „" + mietTief.n + "“: " + ls(euro(mietTief.miete)) + "."],
      ueber: "Wo stehen Wohnungen leer?" },
    { h: "Leere Wohnungen",
      p: [fm(N.leer) + " Wohnungen waren leer. Das sind " + ls(pz(N.leer / N.gesamt * 100)) + " von allen Wohnungen.",
          "Bei den Wohnungen von der Stadt waren <strong>" + ls(pz(kommunal.leer_quote)) + "</strong> leer.",
          "Leer heißt: Am Tag der Zählung hat dort niemand gewohnt."],
      ueber: "Leer heißt nicht: Man kann die Wohnung mieten." },
    { h: "Nicht jede leere Wohnung kann man mieten",
      p: ["Manche Wohnungen sind leer, weil sie repariert oder abgerissen werden.",
          "Gleich mieten kann man <strong>" + ls(pz(Z.gesamt.leer_marktaktiv)) + "</strong> von allen Wohnungen.",
          "Im Bild: Der helle Balken zeigt alle leeren Wohnungen. Der dunkle Balken zeigt die Wohnungen, die man gleich mieten kann."],
      ueber: "Wie ist das in anderen Städten?" },
    { h: "Ingolstadt und andere Städte",
      p: ["Das Bild zeigt " + staedte.length + " große Städte in Bayern.",
          "Ganz oben steht die Stadt mit dem höchsten Wert. Ingolstadt ist auf Platz " + platz + ".",
          "Die Zahlen sind aus dem Jahr 2022. Neuere Zahlen zu leeren Wohnungen gibt es nicht."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    pz(mietAnteil) + " der Haushalte in Ingolstadt wohnen zur Miete. " + SCHRITTE.length +
    " Schritte von der Zahl der Wohnungen über ihre Eigentümer bis zum Leerstand.",
    ledeLeicht: "Die meisten Menschen in Ingolstadt wohnen zur Miete. Hier steht in " + SCHRITTE.length + " Schritten, wem die Wohnungen gehören und wie viele leer sind.",
  });
})();
