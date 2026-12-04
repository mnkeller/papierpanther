/* Zu mobilitaet-faden.html: der Mobilitaetsplan als roter Faden.

   Vier Zeilen, je Verkehrsmittel eine, in fester Reihenfolge und Farbe. Sie
   zeigen erst den Anteil an den Wegen, dann an den Kilometern, dann die
   Zufriedenheit. Danach folgt die Frage, warum Bus und Bahn so kurz sind
   (Hindernisse, Stadtgebiete, Wuensche), ein Blick auf die Unfaelle, und am
   Ende kehren die vier Zeilen mit den frueheren Zielmarken zurueck.

   Alle Zahlen aus data/mobilitaet.js (Vorlage V0690/26 mit Anlagen). Die
   Auswertung je Stadtbezirk ist wegen kleiner Fallzahlen nicht im Faden. */
(function () {
  "use strict";

  var D = window.MOBILITAET_DATEN, FD = window.PP_FADEN;
  if (!D || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, fm = FD.fm;

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", auto: "#b6752f", fuss: "#2f7080", rad: "#6ba0ac",
            oev: "#003e59", rot: "#b00e2b" };
  function pz(n, st) { return fm(n, st || 0) + " %"; }
  function datum(iso) { var p = iso.split("-"); return p[2] + "." + p[1] + "." + p[0]; }

  var MITTEL = [
    { id: "auto", n: "Auto und Motorrad", f: F.auto },
    { id: "fuss", n: "Zu Fuß", f: F.fuss },
    { id: "rad", n: "Rad", f: F.rad },
    { id: "oev", n: "Bus und Bahn", f: F.oev },
  ];
  function reihe(id) { return D.modal.reihen.filter(function (r) { return r.id === id; })[0]; }
  var in23 = reihe("in23"), in17 = reihe("in17");
  function zufr(id) { return D.zufriedenheit.filter(function (z) { return z.id === id; })[0]; }
  var hind = D.oev.hindernisse, raeume = D.oev.teilraeume.slice().sort(function (a, b) { return b.gut - a.gut; });
  var wuensche = D.beteiligung.wuensche;
  var U = D.unfaelle, uJahr = Object.keys(U).filter(function (k) { return /^\d{4}$/.test(k); }).sort().pop();
  var ziele = {};
  D.alte_ziele.forEach(function (z) { if (z.bis === 2035) ziele[/Rad/.test(z.n) ? "rad" : /Bus/.test(z.n) ? "oev" : "auto"] = z; });
  var entscheidung = D.vorlage.beratung.filter(function (b) { return b.gremium === "Stadtrat"; }).pop();

  var X0 = 20, MAXB = 430;

  /* Zeilen mit Balken. geist = heller Balken dahinter, marke = Strich. */
  function zeilen(liste, max, o) {
    var m = [], s = MAXB / max, n = liste.length, schritt = Math.min(48, 336 / n), hoch = Math.min(18, schritt - 24);
    var oben = n <= 5 ? 96 : 60;
    liste.forEach(function (e, i) {
      var y = oben + i * schritt, w = o.wert(e) * s, ende = w;
      m.push(T("n" + i, X0, y, o.name(e), "d-klein"));
      if (o.geist) { m.push(R("g" + i, X0, y + 6, o.geist(e) * s, hoch, F.leer, { unten: true })); ende = Math.max(ende, o.geist(e) * s); }
      m.push(R("b" + i, X0, y + 6, w, hoch, o.farbe(e)));
      if (o.marke && o.marke(e) != null) {
        var x = X0 + o.marke(e) * s;
        m.push(L("k" + i, x, y + 2, x, y + 12 + hoch, F.text, { sw: 3 }));
        ende = Math.max(ende, o.marke(e) * s + 3);
      }
      /* Bei vielen Zeilen steht der Wert rechts in der Namenszeile, sonst hinter dem Balken. */
      if (n > 6) m.push(T("v" + i, 620, y, o.anzeige(e), "d-wert", "end"));
      else m.push(T("v" + i, X0 + ende + 9, y + 6 + hoch - 4, o.anzeige(e), "d-wert"));
    });
    if (o.legende) {
      var yl = oben + n * schritt + 22;
      if (o.legende.geist) {
        m.push(R("leg-g", X0, yl - 11, 22, 12, F.leer));
        m.push(T("leg-g-t", X0 + 30, yl, o.legende.geist, "d-klein"));
      }
      if (o.legende.marke) {
        m.push(L("leg-k", X0 + 11, yl + 11, X0 + 11, yl + 27, F.text, { sw: 3 }));
        m.push(T("leg-k-t", X0 + 30, yl + 23, o.legende.marke, "d-klein"));
      }
    }
    return m;
  }
  function mName(e) { return e.n; }
  function mFarbe(e) { return e.f; }

  function szeneWege() {
    return zeilen(MITTEL, 100, { name: mName, farbe: mFarbe,
      wert: function (e) { return in23[e.id]; }, anzeige: function (e) { return pz(in23[e.id]); } });
  }
  function szeneKm() {
    var km = D.modal.km_anteil;
    return zeilen(MITTEL, 100, { name: mName, farbe: mFarbe,
      wert: function (e) { return km[e.id]; }, geist: function (e) { return in23[e.id]; },
      anzeige: function (e) { return pz(km[e.id]) + " der Kilometer"; },
      legende: { geist: "Anteil an den Wegen (wie im Schritt davor)" } });
  }
  function szeneZufrieden() {
    return zeilen(MITTEL, 100, { name: mName, farbe: mFarbe,
      wert: function (e) { return zufr(e.id)["in"]; }, marke: function (e) { return zufr(e.id).staedte; },
      anzeige: function (e) { return pz(zufr(e.id)["in"]) + " zufrieden"; },
      legende: { marke: "vergleichbare Großstädte" } });
  }
  function szeneHindernisse() {
    return zeilen(hind, 60, { name: mName, farbe: function () { return F.oev; },
      wert: function (e) { return e.w; }, anzeige: function (e) { return pz(e.w); } });
  }
  function szeneRaeume() {
    return zeilen(raeume, 60, { farbe: function () { return F.oev; },
      name: function (e) { return e.n + (e.klein ? " (wenige Befragte)" : ""); },
      wert: function (e) { return e.gut; },
      anzeige: function (e) { return pz(e.gut) + " gut  ·  " + pz(e.schlecht) + " schlecht"; } });
  }
  function wFarbe(e) { return /ÖPNV/.test(e.n) ? F.oev : /Rad/.test(e.n) ? F.rad : /Geh|Fuß/.test(e.n) ? F.fuss : F.grau; }
  function szeneWuensche() {
    return zeilen(wuensche, wuensche[0].w * 1.15, { name: mName, farbe: wFarbe,
      wert: function (e) { return e.w; }, anzeige: function (e) { return fm(e.w); } });
  }
  var radVerletzt = U.rad_scooter_anteil_verletzte;
  function szeneUnfaelle() {
    var zwei = [
      { n: "Anteil des Rads an allen Wegen", w: in23.rad, f: F.rad },
      { n: "Anteil von Rad und E-Scooter an den Verletzten", w: radVerletzt, f: F.rot },
    ];
    return zeilen(zwei, 100, { name: mName, farbe: mFarbe, wert: function (e) { return e.w; }, anzeige: function (e) { return pz(e.w); } });
  }
  function szeneZiele() {
    return zeilen(MITTEL, 100, { name: mName, farbe: mFarbe,
      wert: function (e) { return in23[e.id]; },
      marke: function (e) { return ziele[e.id] ? parseFloat(String(ziele[e.id].ziel).replace(",", ".")) : null; },
      anzeige: function (e) { return pz(in23[e.id]) + (ziele[e.id] ? "  ·  Ziel " + ziele[e.id].ziel + " %" : ""); },
      legende: { marke: "Ziel für 2035 aus dem Klimaschutzkonzept 2022" } });
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var MiD = "Befragung „Mobilität in Deutschland“ 2023, " + fm(D.modal.stichprobe.personen) + " Befragte in Ingolstadt.";
  var besterRaum = raeume[0], top4Oev = wuensche.slice(0, 4).every(function (w) { return /ÖPNV/.test(w.n); });
  var SCHRITTE = [
    { h: in23.oev + " von 100 Wegen mit Bus und Bahn",
      p: ["Wer in Ingolstadt wohnt, legt <strong>" + in23.auto + " von 100 Wegen</strong> mit Auto oder Motorrad zurück, " + in23.fuss + " zu Fuß, " + in23.rad + " mit dem Rad.",
          "In vergleichbaren Großstädten kommen Bus und Bahn auf " + reihe("staedte").oev + " von 100 Wegen."],
      ueber: "Jeder Weg zählt hier gleich, ob 300 Meter oder 30 Kilometer. Und nach Strecke?",
      titel: "Anteil an allen Wegen, 2023",
      fuss: MiD + " Einpendler sind nicht befragt.",
      szene: szeneWege },
    { h: "Nach Kilometern führt das Auto noch deutlicher",
      p: ["Auf das Auto entfallen <strong>" + pz(D.modal.km_anteil.auto) + "</strong> aller zurückgelegten Kilometer, auf Bus und Bahn " + pz(D.modal.km_anteil.oev) + ".",
          "Zu Fuß sind es " + pz(in23.fuss) + " der Wege, aber nur " + pz(D.modal.km_anteil.fuss) + " der Kilometer: viele kurze Wege."],
      ueber: "Wie zufrieden sind die Menschen mit dem, was sie nutzen?",
      titel: "Anteil an den zurückgelegten Kilometern, 2023",
      fuss: MiD,
      szene: szeneKm },
    { h: "Am wenigsten zufrieden mit Bus und Bahn",
      p: ["Mit dem Zu-Fuß-Gehen sind " + pz(zufr("fuss")["in"]) + " zufrieden, mit dem Radverkehr " + pz(zufr("rad")["in"]) + ". Beides liegt klar über vergleichbaren Großstädten.",
          "Bei Bus und Bahn sind es <strong>" + pz(zufr("oev")["in"]) + "</strong>, weniger als in vergleichbaren Großstädten (" + pz(zufr("oev").staedte) + ")."],
      ueber: "Der kürzeste Balken. Was hält vom Einsteigen ab?",
      titel: "Zufriedenheit mit dem Verkehrsmittel",
      fuss: MiD,
      szene: szeneZufrieden },
    { h: "Was gegen Bus und Bahn spricht",
      p: ["Am häufigsten genannt: <strong>„" + hind[0].n + "“</strong> (" + pz(hind[0].w) + "), „" + hind[1].n + "“ (" + pz(hind[1].w) + ") und „" + hind[2].n + "“ (" + pz(hind[2].w) + ").",
          pz(D.oev.nie) + " der Befragten nutzen Bus und Bahn nie. Sicherheit und Erscheinungsbild nennen nur " + pz(hind[hind.length - 1].w) + "."],
      ueber: "Gilt das überall in der Stadt gleich?",
      titel: "Gründe, Bus und Bahn nicht zu nutzen",
      fuss: MiD + " Mehrfachnennungen.",
      szene: szeneHindernisse },
    { h: "Südlich der Donau am besten bewertet",
      p: ["Im Gebiet „" + besterRaum.n + "“ bewerten <strong>" + pz(besterRaum.gut) + "</strong> das Angebot als gut, " + pz(besterRaum.schlecht) + " als schlecht.",
          "Die Gesamtnote für Bus und Bahn liegt bei " + fm(D.oev.note, 1) + ". Von " + fm(D.oev.haltepunkte) + " Haltepunkten sind " + pz(D.oev.barrierefrei_prozent) + " barrierefrei."],
      ueber: "Was wünschen sich die Menschen selbst?",
      titel: "Bewertung von Bus und Bahn nach Stadtgebiet",
      fuss: MiD + " In zwei Gebieten ist die Zahl der Befragten klein.",
      szene: szeneRaeume },
    { h: top4Oev ? "Die vier häufigsten Wünsche betreffen Bus und Bahn" : "Was sich die Menschen wünschen",
      p: ["An der Online-Befragung der Stadt haben " + fm(D.beteiligung.teilnehmende) + " Menschen teilgenommen. Am häufigsten: <strong>" + wuensche[0].n + "</strong> (" + fm(wuensche[0].w) + " Nennungen) und " + wuensche[1].n.charAt(0).toLowerCase() + wuensche[1].n.slice(1) + " (" + fm(wuensche[1].w) + ").",
          "Verbindungen, Preise und Fahrzeit standen auch bei den Hindernissen oben."],
      ueber: "Danach folgt das Rad: ein besseres Radwegenetz und die Trennung vom Autoverkehr.",
      titel: "Wünsche aus der Online-Befragung, Zahl der Nennungen",
      fuss: "Online-Befragung zum Mobilitätsplan, " + fm(D.beteiligung.n_frage) + " Antworten auf diese Frage. Nicht repräsentativ.",
      szene: szeneWuensche },
    { h: "Fast die Hälfte der Verletzten war mit Rad oder Scooter unterwegs",
      p: [uJahr + " zählte die Polizei " + fm(U[uJahr].unfaelle) + " Unfälle mit " + fm(U[uJahr].verletzte) + " Verletzten. <strong>" + pz(radVerletzt) + "</strong> der Verletzten fuhren Rad oder E-Scooter.",
          "Von " + fm(D.fuss_rad.radnetz_km) + " Kilometern Radnetz teilen sich " + fm(D.fuss_rad.radnetz_gemeinsam_km) + " Kilometer den Weg mit Fußgängern."],
      ueber: "Zurück zu den vier Zeilen vom Anfang. Was sollte aus ihnen werden?",
      titel: "Rad: Anteil an den Wegen und an den Verletzten",
      fuss: "Analysebericht zum Mobilitätsplan. Die beiden Werte haben verschiedene Grundlagen: Wege nur der Einwohner, Verletzte aller Beteiligten.",
      szene: szeneUnfaelle },
    { h: "Frühere Ziele und Stand heute",
      p: ["Das Klimaschutzkonzept von 2022 nennt für 2035: Rad " + ziele.rad.ziel + " %, Bus und Bahn " + ziele.oev.ziel + " %, Auto " + ziele.auto.ziel + " %.",
          "Gegenüber 2017 ging der Anteil des Rads von " + in17.rad + " auf " + in23.rad + " zurück, der von Bus und Bahn von " + in17.oev + " auf " + in23.oev + ". Die Befragungen sind nur bedingt vergleichbar.",
          "Das neue Zielkonzept nennt 20 Unterziele, aber keine Zahlen und keine Jahre."],
      ueber: "",
      titel: "Anteil an allen Wegen 2023 und Ziel 2035",
      fuss: MiD + " Ziele: Klimaschutzkonzept 2022.",
      szene: szeneZiele },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: "Die meisten Wege fährt man mit dem Auto",
      p: ["Menschen aus Ingolstadt wurden gefragt: Wie sind Sie unterwegs?",
          "Von 100 Wegen sind: <strong>" + in23.auto + " mit dem Auto oder Motorrad</strong>, " + in23.fuss + " zu Fuß, " + in23.rad + " mit dem Rad und " + in23.oev + " mit Bus und Bahn."],
      ueber: "Hier zählt jeder Weg gleich. Egal ob er kurz oder lang ist." },
    { h: "Bei den Kilometern ist das Auto noch weiter vorn",
      p: ["Jetzt zählen die Kilometer.",
          "Mit dem Auto fahren die Menschen <strong>" + ls(pz(D.modal.km_anteil.auto)) + "</strong> von allen Kilometern. Mit Bus und Bahn sind es " + ls(pz(D.modal.km_anteil.oev)) + ".",
          "Zu Fuß gehen die Menschen viele Wege. Aber die Wege sind kurz."],
      ueber: "Wie zufrieden sind die Menschen?" },
    { h: "Mit Bus und Bahn sind die wenigsten zufrieden",
      p: ["Zufrieden mit dem Gehen zu Fuß: " + ls(pz(zufr("fuss")["in"])) + ".",
          "Zufrieden mit dem Rad-Fahren: " + ls(pz(zufr("rad")["in"])) + ".",
          "Zufrieden mit Bus und Bahn: <strong>" + ls(pz(zufr("oev")["in"])) + "</strong>. In anderen großen Städten sind es " + ls(pz(zufr("oev").staedte)) + "."],
      ueber: "Warum fahren Menschen nicht mit Bus und Bahn?" },
    { h: "Was spricht gegen Bus und Bahn?",
      p: ["Die Menschen nennen am häufigsten diese Gründe:",
          "„" + hind[0].n + "“ (" + ls(pz(hind[0].w)) + "), „" + hind[1].n + "“ (" + ls(pz(hind[1].w)) + ") und „" + hind[2].n + "“ (" + ls(pz(hind[2].w)) + ").",
          ls(pz(D.oev.nie)) + " von den Befragten fahren nie mit Bus und Bahn."],
      ueber: "Ist das überall in der Stadt gleich?" },
    { h: "Nicht überall in der Stadt ist es gleich",
      p: ["Im Gebiet „" + besterRaum.n + "“ sagen <strong>" + ls(pz(besterRaum.gut)) + "</strong>: Bus und Bahn sind gut. " + ls(pz(besterRaum.schlecht)) + " sagen: Bus und Bahn sind schlecht.",
          "In Ingolstadt gibt es " + fm(D.oev.haltepunkte) + " Halte-Punkte. " + ls(pz(D.oev.barrierefrei_prozent)) + " davon sind barriere-frei. Das heißt: Auch Menschen mit Rollstuhl können dort gut einsteigen."],
      ueber: "Was wünschen sich die Menschen?" },
    { h: "Was wünschen sich die Menschen?",
      p: ["Die Stadt hat im Internet gefragt. " + fm(D.beteiligung.teilnehmende) + " Menschen haben mit-gemacht.",
          "Am häufigsten war dieser Wunsch: <strong>" + wuensche[0].n + "</strong>.",
          "Wichtig: Bei dieser Umfrage konnte jeder mit-machen. Sie zeigt nicht die Meinung von allen Menschen in Ingolstadt."],
      ueber: "Viele wünschen sich auch bessere Rad-Wege." },
    { h: "Viele Verletzte waren mit dem Rad unterwegs",
      p: ["Im Jahr " + uJahr + " gab es " + fm(U[uJahr].unfaelle) + " Unfälle mit " + fm(U[uJahr].verletzte) + " Verletzten.",
          "<strong>" + ls(pz(radVerletzt)) + "</strong> von den Verletzten waren mit dem Rad oder dem E-Scooter unterwegs.",
          "Mit dem Rad fahren die Menschen aber nur " + in23.rad + " von 100 Wegen."],
      ueber: "Was soll sich ändern?" },
    { h: "Die Ziele für das Jahr 2035",
      p: ["Die Stadt hat im Jahr 2022 Ziele aufgeschrieben.",
          "Im Jahr 2035 sollen es von allen Wegen sein: Rad " + ziele.rad.ziel + " Prozent, Bus und Bahn " + ziele.oev.ziel + " Prozent, Auto " + ziele.auto.ziel + " Prozent.",
          "Im neuen Plan stehen 20 Ziele. Aber dort stehen keine Zahlen und keine Jahre."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    "Der Stadtrat soll " + (entscheidung ? "am " + datum(entscheidung.datum) + " " : "") + "über die Ziele des Mobilitätsplans 2040+ entscheiden. " +
    SCHRITTE.length + " Schritte zeigen, wie Ingolstadt heute unterwegs ist und wo es hakt.",
    ledeLeicht: "Die Stadt macht einen neuen Plan für den Verkehr. Hier steht in " + SCHRITTE.length + " Schritten, wie die Menschen in Ingolstadt heute unterwegs sind.",
  });
})();
