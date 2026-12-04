/* Zu waerme-faden.html: der Waermeplan als roter Faden.

   Ein Streifen von 100 Prozent bleibt stehen und wird immer neu geteilt:
   wofuer die Waerme gebraucht wird, womit heute geheizt wird, womit 2035
   geheizt werden soll, in welchem Gebiet die Adressen liegen. Dazwischen
   stehen die Annahmen des Zielbilds, die Stadtbezirke, die Heizung heute
   je Gebiet, die Quellen der Fernwaerme und am Ende die Stufen nach
   § 43 GModG.

   Zahlen aus data/waerme.js (Abschlussbericht 28.05.2024, eigene
   Adresszaehlung) und data/baublock.js (Energie-Atlas Bayern, LfU). Die
   Stufen nach § 43 GModG stehen wie auf waerme.html fest im Text
   (Rechtsstand dort geprueft am 14.11.2026). */
(function () {
  "use strict";

  var D = window.WAERME, BB = window.BAUBLOCK, FD = window.PP_FADEN;
  if (!D || !BB || !FD) return;
  var R = FD.R, T = FD.T, L = FD.L, fm = FD.fm, B = D.bericht, A = D.adressen;

  var F = { text: "#16232b", grau: "#8f8779", leer: "#e4e0d8", prim: "#003e59", e2: "#2f7080", e3: "#6ba0ac",
            gas: "#b6752f", oel: "#5b4636", netz: "#c2410c", netz2: "#e3a07f", holz: "#84a03c", rot: "#b00e2b" };
  function pz(n, st) { return fm(n, st || 0) + " %"; }
  function datum(iso) { var p = iso.split("-"); return p[2] + "." + p[1] + "." + p[0]; }

  var X0 = 20, BREIT = 600;

  /* ---- Der Streifen: 100 Prozent, immer neu geteilt --------------------- */
  function streifen(teile, summe, o) {
    o = o || {};
    var m = [], x = X0, s = BREIT / summe;
    if (o.kopf) m.push(T("st-kopf", X0, 52, o.kopf, "d-gross"));
    teile.forEach(function (t, i) {
      var w = t.w * s, y = 172 + i * 31;
      m.push(R("st" + i, x, 68, Math.max(w - 2, 1.5), 60, t.f));
      m.push(R("stk" + i, X0, y - 12, 14, 14, t.f));
      m.push(T("stn" + i, X0 + 24, y, t.n, "d-klein"));
      m.push(T("stw" + i, X0 + BREIT, y, t.anzeige, "d-wert", "end"));
      x += w;
    });
    return m;
  }

  /* 1 Wofuer */
  var SEK = B.waermebedarf_sektoren_prozent;
  function szeneSektoren() {
    return streifen([
      { n: "Wohnungen", w: SEK.wohnen, f: F.prim, anzeige: pz(SEK.wohnen, 1) },
      { n: "Industrie", w: SEK.industrie, f: F.e2, anzeige: pz(SEK.industrie, 1) },
      { n: "Gewerbe, Handel, Dienstleistungen", w: SEK.gewerbe, f: F.e3, anzeige: pz(SEK.gewerbe, 1) },
      { n: "Öffentliche Gebäude", w: SEK.oeffentlich, f: F.grau, anzeige: pz(SEK.oeffentlich, 1) },
    ], 100, { kopf: fm(B.waermebedarf_gwh.wert) + " Gigawattstunden Wärme im Jahr" });
  }
  /* 2 Womit heute */
  var ET = B.energietraeger_prozent, fossil = ET.filter(function (e) { return e.fossil; }).reduce(function (a, e) { return a + e.wert; }, 0);
  function etFarbe(e) { return /Erdgas/.test(e.name) ? F.gas : /Heizöl/.test(e.name) ? F.oel : /Fernwärme/.test(e.name) ? F.netz : /Holz/.test(e.name) ? F.holz : F.e2; }
  function szeneHeute() {
    return streifen(ET.map(function (e) { return { n: e.name + (e.fossil ? " (fossil)" : ""), w: e.wert, f: etFarbe(e), anzeige: pz(e.wert, 1) }; }),
      100, { kopf: pz(fossil, 1) + " der Energie aus Erdgas und Heizöl" });
  }
  /* 3 Womit 2035 */
  var ZIEL = B.ziel_2035_prozent;
  function zFarbe(e) { return /Luft/.test(e.name) ? F.e2 : /Erd-W/.test(e.name) ? F.e3 : /Biomasse/.test(e.name) ? F.holz : /Wärmenetz/.test(e.name) ? F.netz : F.grau; }
  var wp = ZIEL.filter(function (e) { return /pumpe/i.test(e.name); }).reduce(function (a, e) { return a + e.wert; }, 0);
  function szeneZiel() {
    return streifen(ZIEL.map(function (e) { return { n: e.name, w: e.wert, f: zFarbe(e), anzeige: pz(e.wert, 1) }; }),
      100, { kopf: "Zielbild 2035: " + pz(wp, 1) + " der Gebäude mit Wärmepumpe" });
  }
  /* 5 Adressen nach Gebiet */
  var KL = {
    netz: { n: "Wärmenetz-Gebiet", f: F.netz },
    netz_spaeter: { n: "Wärmenetz-Gebiet, später", f: F.netz2 },
    gas_wp: { n: "Prüfgebiet Gas oder Wärmepumpe", f: F.e3 },
    einzel: { n: "Einzelversorgung", f: F.e2 },
    ohne: { n: "außerhalb aller Flächen", f: F.grau },
  };
  var netzAnteil = (A.je_klasse.netz + A.je_klasse.netz_spaeter) / A.gesamt * 100;
  function szeneAdressen() {
    return streifen(D.klassen.map(function (k) {
      var w = A.je_klasse[k];
      return { n: KL[k].n, w: w, f: KL[k].f, anzeige: fm(w) + "  ·  " + pz(w / A.gesamt * 100) };
    }), A.gesamt, { kopf: fm(A.gesamt) + " Hausadressen" });
  }

  /* ---- 4 Annahmen des Zielbilds ----------------------------------------- */
  var AQ = B.fernwaerme_anschlussquote;
  function szeneAnnahmen() {
    var m = [], s1 = 260 / B.sanierungsrate_angenommen_prozent.wert, s2 = BREIT / 100;
    m.push(T("an1", X0, 50, "Gebäude, die jedes Jahr saniert werden", "d-wert"));
    m.push(R("an1a", X0, 60, B.sanierungsrate_angenommen_prozent.wert * s1, 18, F.prim));
    m.push(T("an1at", X0 + B.sanierungsrate_angenommen_prozent.wert * s1 + 9, 74, "angenommen: " + pz(B.sanierungsrate_angenommen_prozent.wert), "d-wert"));
    m.push(R("an1b", X0, 84, B.sanierungsrate_bund_prozent.wert * s1, 18, F.grau));
    m.push(T("an1bt", X0 + B.sanierungsrate_bund_prozent.wert * s1 + 9, 98, "bundesweit derzeit: " + pz(B.sanierungsrate_bund_prozent.wert, 1), "d-klein"));

    m.push(T("an2", X0, 164, "Gebäude am Netz in den Wärmenetz-Gebieten", "d-wert"));
    m.push(R("an2a", X0, 174, B.ziel_anschlussquote_prozent.wert * s2, 18, F.netz));
    m.push(T("an2at", X0 + B.ziel_anschlussquote_prozent.wert * s2 + 9, 188, "angenommen: " + pz(B.ziel_anschlussquote_prozent.wert), "d-wert"));
    m.push(R("an2b", X0, 198, AQ.von * s2, 18, F.grau));
    m.push(R("an2c", X0 + AQ.von * s2, 198, (AQ.bis - AQ.von) * s2, 18, F.grau, { o: 0.45 }));
    m.push(T("an2bt", X0 + AQ.bis * s2 + 9, 212, "heute: " + AQ.von + " bis " + pz(AQ.bis), "d-klein"));

    m.push(T("an3", X0, 278, "Treibhausgase der Wärmeversorgung bis 2035", "d-wert"));
    m.push(R("an3a", X0, 288, B.thg_minderung_2035_prozent.wert * s2 - 2, 26, F.prim));
    m.push(R("an3b", X0 + B.thg_minderung_2035_prozent.wert * s2, 288, (100 - B.thg_minderung_2035_prozent.wert) * s2, 26, F.gas));
    m.push(T("an3at", X0 + 10, 306, "−" + pz(B.thg_minderung_2035_prozent.wert), "d-hell"));
    m.push(T("an3bt", X0 + BREIT, 334, "bleiben: " + pz(100 - B.thg_minderung_2035_prozent.wert), "d-klein", "end"));
    return m;
  }

  /* ---- 6 Stadtbezirke --------------------------------------------------- */
  function bzNetz(b) { return (b.je_klasse.netz + b.je_klasse.netz_spaeter) / b.adressen * 100; }
  var bezirke = D.bezirke.slice().sort(function (a, b) { return bzNetz(b) - bzNetz(a) || b.adressen - a.adressen; });
  var ohneNetz = bezirke.filter(function (b) { return b.je_klasse.netz + b.je_klasse.netz_spaeter === 0; });
  function szeneBezirke() {
    var m = [], XB = 222, WB = 340, sf = FD.schrift ? FD.schrift() : 1;
    bezirke.forEach(function (b, i) {
      var y = 48 + i * 28, x = XB;
      m.push(T("bzn" + i, X0, y + 12, b.name, "d-klein"));
      D.klassen.forEach(function (k) {
        var w = b.je_klasse[k] / b.adressen * WB;
        if (w > 0) m.push(R("bz" + i + k, x, y, Math.max(w - 1, 1), 16, KL[k].f, { rx: 2 }));
        x += w;
      });
      m.push(T("bzw" + i, XB + WB + 10, y + 13, pz(bzNetz(b), bzNetz(b) > 0 && bzNetz(b) < 1 ? 1 : 0), "d-wert"));
    });
    var yl = 48 + bezirke.length * 28 + 20, xl = X0;
    [["netz", "Wärmenetz"], ["netz_spaeter", "später"], ["gas_wp", "Prüfgebiet"], ["einzel", "Einzelversorgung"]].forEach(function (e) {
      m.push(R("bzl" + e[0], xl, yl - 11, 12, 12, KL[e[0]].f));
      m.push(T("bzlt" + e[0], xl + 18, yl, e[1], "d-klein"));
      xl += 34 + e[1].length * 6.6 * sf;
    });
    m.push(T("bzl-w", 636, 34, "Wärmenetz", "d-klein", "end"));
    return m;
  }

  /* ---- 7 Heizung heute je Gebiet (Baubloecke) --------------------------- */
  var TR = [{ i: 0, n: "Gas", f: F.gas }, { i: 1, n: "Fernwärme", f: F.netz }, { i: 2, n: "Heizöl", f: F.oel }];
  function blockAnteil(k, i) { return BB.je_klasse[k].wohnungen_je_traeger[i] / BB.je_klasse[k].wohnungen * 100; }
  function szeneBloecke() {
    var m = [];
    ["netz", "netz_spaeter", "gas_wp", "einzel"].forEach(function (k, z) {
      var kl = BB.je_klasse[k], y = 46 + z * 76, x = X0, rest = kl.wohnungen;
      m.push(T("bl" + k, X0, y, KL[k].n, "d-wert"));
      m.push(T("blw" + k, X0 + BREIT, y, fm(kl.wohnungen) + " Wohnungen", "d-klein", "end"));
      TR.forEach(function (t) {
        var n = kl.wohnungen_je_traeger[t.i], w = n / kl.wohnungen * BREIT;
        rest -= n;
        if (w > 0) m.push(R("bl" + k + t.i, x, y + 9, Math.max(w - 2, 1), 26, t.f));
        if (w > t.n.length * 7 + 52) m.push(T("blt" + k + t.i, x + 8, y + 27, t.n + " " + pz(n / kl.wohnungen * 100), "d-hell"));
        x += w;
      });
      if (rest > 0) m.push(R("bl" + k + "r", x, y + 9, Math.max(rest / kl.wohnungen * BREIT, 1), 26, F.leer));
    });
    var yl = 46 + 4 * 76 + 6, xl = X0;
    TR.concat([{ n: "übrige", f: F.leer }]).forEach(function (t, i) {
      m.push(R("bll" + i, xl, yl - 11, 12, 12, t.f));
      m.push(T("bllt" + i, xl + 18, yl, t.n, "d-klein"));
      xl += 36 + t.n.length * 6.6 * (FD.schrift ? FD.schrift() : 1);
    });
    return m;
  }

  /* ---- 8 Woher die Fernwaerme kommt ------------------------------------- */
  var FW = B.fernwaerme_2035_prozent, fwSumme = FW.reduce(function (a, e) { return a + e.wert; }, 0);
  var FWF = [F.netz, F.e2, F.grau, F.holz];
  function szeneFernwaerme() {
    var m = [], x = X0, ab = B.fernwaerme_abwaerme_prozent.wert;
    m.push(T("fw-h", X0, 50, "Heute", "d-wert"));
    m.push(R("fw-h0", X0, 60, ab / 100 * BREIT - 2, 40, F.netz));
    m.push(R("fw-h1", X0 + ab / 100 * BREIT, 60, (100 - ab) / 100 * BREIT, 40, F.leer));
    m.push(T("fw-h0t", X0 + 10, 85, "über " + pz(ab) + " Abwärme aus Raffinerie und Müllverwertung", "d-hell"));
    m.push(T("fw-z", X0, 146, "Zielbild 2035", "d-wert"));
    FW.forEach(function (e, i) {
      var w = e.wert / fwSumme * BREIT, y = 232 + i * 30;
      m.push(R("fw" + i, x, 156, Math.max(w - 2, 1.5), 40, FWF[i]));
      m.push(R("fwk" + i, X0, y - 12, 14, 14, FWF[i]));
      m.push(T("fwn" + i, X0 + 24, y, e.name, "d-klein"));
      m.push(T("fww" + i, X0 + BREIT, y, pz(e.wert, 1), "d-wert", "end"));
      x += w;
    });
    return m;
  }

  /* ---- 9 § 43 GModG: Stufen fuer neue Gas- und Oelheizungen ------------- */
  var STUFEN = [[2029, 10], [2030, 15], [2035, 30], [2040, 60]];   /* wie auf waerme.html, Stand 14.11.2026 */
  function szeneStufen() {
    var m = [], GRUND = 350, PX = 2.9, J0 = 2026, J1 = 2042, XA = 62, XE = 600;
    function jx(j) { return XA + (j - J0) / (J1 - J0) * (XE - XA); }
    [0, 50, 100].forEach(function (v) {
      m.push(L("sg" + v, XA, GRUND - v * PX, XE, GRUND - v * PX, F.leer));
      m.push(T("sgt" + v, XA - 8, GRUND - v * PX + 4, pz(v), "d-klein", "end"));
    });
    STUFEN.forEach(function (s, i) {
      var bis = i + 1 < STUFEN.length ? STUFEN[i + 1][0] : J1, h = s[1] * PX;
      m.push(R("sf" + s[0], jx(s[0]), GRUND - h, jx(bis) - jx(s[0]) - 2, h, F.e2, { rx: 0 }));
      m.push(i === 0 ? T("sfw" + s[0], jx(s[0]) - 6, GRUND - h + 13, pz(s[1]), "d-wert", "end") : T("sfw" + s[0], jx(s[0]) + 4, GRUND - h - 7, pz(s[1]), "d-wert"));
      m.push(T("sfj" + s[0], jx(s[0]), GRUND + 18, "ab " + s[0], "d-klein", i === 0 ? "end" : "start"));
    });
    m.push(T("sf-t", XA, 44, "Mindestanteil klimafreundlicher Brennstoffe", "d-gross"));
    return m;
  }

  /* ---- Schritte ---------------------------------------------------------- */
  var qB = "Energienutzungsplan Ingolstadt, Abschlussbericht vom " + datum(B.datum) + ", S. ";
  var top = bezirke[0], besch = D.beschluss;
  var fluss = FW.filter(function (e) { return /Fluss/.test(e.name); })[0];
  var SCHRITTE = [
    { h: "Knapp die Hälfte der Wärme geht in Wohnungen",
      p: ["Ingolstadt braucht laut Bericht rund <strong>" + fm(B.waermebedarf_gwh.wert) + " Gigawattstunden</strong> Wärme im Jahr. " + pz(SEK.wohnen, 1) + " davon in Wohnungen, " + pz(SEK.industrie, 1) + " in der Industrie.",
          "Mehr als " + pz(B.anteil_vor_1979_prozent.wert) + " der " + fm(B.gebaeude.wert) + " Gebäude wurden vor 1979 gebaut, also vor der ersten Wärmeschutzverordnung."],
      ueber: "Derselbe Streifen, neu geteilt: Womit wird diese Wärme erzeugt?",
      titel: "Wofür Ingolstadt Wärme braucht",
      fuss: qB + B.waermebedarf_sektoren_prozent.s + ".",
      szene: szeneSektoren },
    { h: "Fast alles kommt aus Erdgas und Heizöl",
      p: ["<strong>" + pz(ET[0].wert, 1) + "</strong> der Energie fürs Heizen ist Erdgas, " + pz(ET[1].wert, 1) + " Heizöl. Fernwärme kommt auf " + pz(ET[2].wert, 1) + ".",
          "Strom für Wärmepumpen und Direktheizungen liegt bei " + pz(ET[4].wert, 1) + "."],
      ueber: "Und womit soll 2035 geheizt werden?",
      titel: "Womit Ingolstadt heute heizt (Anteil an der Endenergie)",
      fuss: qB + B.energietraeger_s + ". Einschließlich Audi.",
      szene: szeneHeute },
    { h: "Das Zielbild 2035 dreht das Verhältnis um",
      p: ["Im Zielbild des Berichts heizen <strong>" + pz(wp, 1) + "</strong> der Gebäude mit einer Wärmepumpe, " + pz(ZIEL[1].wert, 1) + " mit Biomasse, " + pz(ZIEL[3].wert, 1) + " über ein Wärmenetz.",
          "Dieser Streifen zählt Gebäude, der davor zählte Energie. Direkt vergleichen lassen sich die beiden nicht."],
      ueber: "Ein Rechenmodell, keine Vorhersage. Was nimmt es an?",
      titel: "Womit die Gebäude 2035 heizen sollen (Anteil der Gebäude)",
      fuss: qB + B.ziel_s + " bis " + (B.ziel_s + 1) + ".",
      szene: szeneZiel },
    { h: "Der Bericht nennt das Zielbild selbst einen „Extremfall“",
      p: ["Es nimmt an, dass jedes Jahr " + pz(B.sanierungsrate_angenommen_prozent.wert) + " der Gebäude saniert werden und dass in den Wärmenetz-Gebieten " + pz(B.ziel_anschlussquote_prozent.wert) + " der Gebäude ans Netz gehen.",
          "Selbst dann sinken die Treibhausgase der Wärmeversorgung bis 2035 um etwa <strong>" + pz(B.thg_minderung_2035_prozent.wert) + "</strong>, nicht um 100."],
      ueber: "So viel zur ganzen Stadt. Was sieht der Plan für die einzelne Adresse vor?",
      titel: "Annahmen und Ergebnis des Zielbilds 2035",
      fuss: qB + B.ziel_anschlussquote_prozent.s + " bis " + B.sanierungsrate_bund_prozent.s + " und " + B.fernwaerme_anschlussquote.s + ".",
      szene: szeneAnnahmen },
    { h: "Jede fünfte Adresse liegt in einem Wärmenetz-Gebiet",
      p: ["Der Plan teilt die Stadt in Gebiete. <strong>" + pz(netzAnteil) + "</strong> der Adressen liegen dort, wo er ein Wärmenetz vorsieht, " + fm(A.je_klasse.netz_spaeter) + " davon erst später.",
          pz(A.je_klasse.gas_wp / A.gesamt * 100) + " liegen in einem Prüfgebiet: Dort liegt eine Gasleitung. Ein Wärmenetz ist nicht vorgesehen; was aus dem Gasnetz wird, ist offen."],
      ueber: "Der Streifen teilt sich in zwölf: einer je Stadtbezirk.",
      titel: "Hausadressen nach Gebiet des Wärmeplans",
      fuss: "Eigene Zählung, keine Zahl der Stadt: Hausnummern aus OpenStreetMap (Stand " + datum(A.stand) + "), den Flächen der Stadt zugeordnet.",
      szene: szeneAdressen },
    { h: "Von " + pz(bzNetz(top)) + " in " + top.name + " bis gar kein Wärmenetz in " + ohneNetz.length + " Bezirken",
      p: ["In " + bezirke.slice(0, 3).map(function (b) { return b.name + " (" + pz(bzNetz(b)) + ")"; }).join(", ") + " ist der Anteil der Adressen in einem Wärmenetz-Gebiet am höchsten.",
          "In " + ohneNetz.map(function (b) { return b.name; }).join(", ") + " sieht der Plan kein Wärmenetz vor."],
      ueber: "Ein Gebiet im Plan ist noch kein Anschluss. Womit wird dort heute geheizt?",
      titel: "Anteil der Adressen je Gebiet, nach Stadtbezirk",
      fuss: "Eigene Zählung wie im Schritt davor. Zahl rechts: Wärmenetz-Gebiete zusammen.",
      szene: szeneBezirke },
    { h: "Auch im Wärmenetz-Gebiet überwiegt heute Gas",
      p: ["In den Wärmenetz-Gebieten liegen <strong>" + pz(blockAnteil("netz", 0)) + "</strong> der Wohnungen in Baublöcken, in denen Gas überwiegt, " + pz(blockAnteil("netz", 1)) + " in Blöcken mit überwiegend Fernwärme.",
          "In den Gebieten mit Einzelversorgung überwiegt Heizöl (" + pz(blockAnteil("einzel", 2)) + ")."],
      ueber: "Wenn mehr Häuser ans Netz sollen: Woher kommt die Fernwärme?",
      titel: "Wohnungen nach dem überwiegenden Energieträger ihres Baublocks",
      fuss: BB.quelle.namensnennung + " (" + BB.quelle.lizenz + "). Grundlage Zensus 2022. Jede Wohnung zählt mit dem Energieträger, der in ihrem Baublock überwiegt.",
      szene: szeneBloecke },
    { h: "Die Fernwärme hängt an Raffinerie und Müllverwertung",
      p: ["Heute stammt sie zu über " + pz(B.fernwaerme_abwaerme_prozent.wert) + " aus der Abwärme der Raffinerie und der Müllverwertung.",
          "Im Zielbild 2035 sind es noch <strong>" + pz(FW[0].wert, 1) + "</strong>. " + pz(fluss.wert, 1) + " sollen Großwärmepumpen aus der Donau liefern. Dazu läuft eine Machbarkeitsstudie der Stadtwerke; das rechnerische Potenzial liegt laut Verwaltung bei rund 175 Gigawattstunden im Jahr."],
      ueber: "Bleibt die Frage, was der Plan für den Heizungstausch bedeutet.",
      titel: "Woher die Fernwärme kommt",
      fuss: qB + B.fernwaerme_abwaerme_prozent.s + " und " + B.fernwaerme_2035_s + ". Flusswärme: Antwort der Verwaltung im Stadtrat, 03.06.2025.",
      szene: szeneFernwaerme },
    { h: "Der Plan löst keine Pflicht aus. Das Gesetz gilt überall gleich",
      p: ["Der Wärmeplan ist nicht bindend: keine Anschlusszusage, kein Termin, kein Anschlusszwang. Der Stadtrat hat ihn am " + datum(besch.datum) + " beschlossen (" + besch.ergebnis.charAt(0).toLowerCase() + besch.ergebnis.slice(1).replace(" beschlossen", "") + "); genannt wurden Kosten von etwa " + fm(besch.kosten_genannt_mio) + " Mio. €.",
          "Seit dem 29.07.2026 gilt § 43 GModG: Wer eine neue Gas- oder Ölheizung in ein bestehendes Haus einbaut, muss ab 2029 einen steigenden Anteil klimafreundlicher Brennstoffe nutzen. Das gilt unabhängig vom Gebiet des Wärmeplans.",
          "Die 65-Prozent-Regel des früheren Gebäudeenergiegesetzes gibt es nicht mehr."],
      ueber: "",
      titel: "§ 43 GModG: Stufen für neue Gas- und Ölheizungen im Bestand",
      fuss: "Gebäudemodernisierungsgesetz, § 43. Rechtsstand 14.11.2026, keine Rechtsberatung.",
      szene: szeneStufen },
  ];

  /* ---- Einfache Sprache: je Schritt Ueberschrift, Absaetze, Ueberleitung. ---- */
  var ls = FD.ls;
  var LEICHT = [
    { h: "Fast die Hälfte von der Wärme ist für Wohnungen",
      p: ["Ingolstadt braucht viel Wärme.",
          ls(pz(SEK.wohnen, 1)) + " von der Wärme brauchen die Wohnungen. " + ls(pz(SEK.industrie, 1)) + " braucht die Industrie. Industrie sind große Fabriken.",
          "Viele Häuser sind alt. Mehr als " + ls(pz(B.anteil_vor_1979_prozent.wert)) + " von den Häusern wurden vor dem Jahr 1979 gebaut."],
      ueber: "Womit wird heute geheizt?" },
    { h: "Fast die ganze Wärme kommt aus Gas und Öl",
      p: ["<strong>" + ls(pz(ET[0].wert, 1)) + "</strong> von der Energie zum Heizen ist Erd-Gas.",
          ls(pz(ET[1].wert, 1)) + " ist Heiz-Öl.",
          ls(pz(ET[2].wert, 1)) + " ist Fern-Wärme. Fern-Wärme kommt durch Rohre in der Straße ins Haus."],
      ueber: "Womit soll im Jahr 2035 geheizt werden?" },
    { h: "Das Ziel für 2035: viel mehr Wärme-Pumpen",
      p: ["Im Wärme-Plan steht ein Ziel für das Jahr 2035.",
          "<strong>" + ls(pz(wp, 1)) + "</strong> von den Häusern sollen dann mit einer Wärme-Pumpe heizen. Eine Wärme-Pumpe heizt mit Strom und mit Wärme aus der Luft oder aus dem Boden.",
          ls(pz(ZIEL[1].wert, 1)) + " sollen mit Bio-Masse heizen. Das ist zum Beispiel Holz.",
          ls(pz(ZIEL[3].wert, 1)) + " sollen Wärme aus einem Wärme-Netz bekommen. Das ist zum Beispiel Fern-Wärme."],
      ueber: "Das ist eine Rechnung. Niemand weiß, ob es so kommt." },
    { h: "Der Bericht sagt selbst: Das ist ein Extrem-Fall",
      p: ["Für das Ziel muss sehr viel passieren.",
          "Jedes Jahr müssen " + ls(pz(B.sanierungsrate_angenommen_prozent.wert)) + " von den Häusern saniert werden. Sanieren heißt: Das Haus wird umgebaut. Danach braucht es weniger Wärme.",
          "Auch dann gibt es noch schädliche Gase vom Heizen. Aber es sind ungefähr <strong>" + ls(pz(B.thg_minderung_2035_prozent.wert)) + "</strong> weniger."],
      ueber: "Was steht im Plan für eine einzelne Adresse?" },
    { h: "Ungefähr 1 von 5 Adressen liegt in einem Wärme-Netz-Gebiet",
      p: ["Der Plan teilt die Stadt in Gebiete.",
          "<strong>" + ls(pz(netzAnteil)) + "</strong> von den Adressen liegen in einem Gebiet, wo es ein Wärme-Netz geben soll.",
          ls(pz(A.je_klasse.gas_wp / A.gesamt * 100)) + " von den Adressen liegen in einem Prüf-Gebiet. Dort liegt eine Gas-Leitung. Was mit der Gas-Leitung passiert, ist noch nicht klar.",
          "Diese Zahlen haben wir selbst gezählt. Sie sind nicht von der Stadt."],
      ueber: "Wie ist das in den Stadt-Teilen?" },
    { h: "Jeder Stadt-Teil ist anders",
      p: ["In diesen Stadt-Teilen ist der Anteil von Adressen in einem Wärme-Netz-Gebiet am höchsten: " + bezirke.slice(0, 3).map(function (b) { return b.name + " (" + ls(pz(bzNetz(b))) + ")"; }).join(", ") + ".",
          "In diesen Stadt-Teilen soll es kein Wärme-Netz geben: " + ohneNetz.map(function (b) { return b.name; }).join(", ") + "."],
      ueber: "Ein Gebiet im Plan heißt noch nicht: Das Haus bekommt einen Anschluss." },
    { h: "Auch in den Wärme-Netz-Gebieten wird heute meistens mit Gas geheizt",
      p: ["Ein Häuser-Block sind mehrere Häuser zwischen den Straßen.",
          "In den Wärme-Netz-Gebieten liegen <strong>" + ls(pz(blockAnteil("netz", 0))) + "</strong> von den Wohnungen in Häuser-Blöcken, wo meistens mit Gas geheizt wird.",
          ls(pz(blockAnteil("netz", 1))) + " liegen in Häuser-Blöcken, wo meistens mit Fern-Wärme geheizt wird."],
      ueber: "Woher kommt die Fern-Wärme?" },
    { h: "Woher kommt die Fern-Wärme?",
      p: ["Heute kommt die Fern-Wärme fast ganz aus 2 Anlagen: aus der Raffinerie und aus der Müll-Verwertung. Dort entsteht Wärme, die sonst übrig bleibt.",
          "Im Jahr 2035 soll ein Teil von der Fern-Wärme aus der Donau kommen: " + ls(pz(fluss.wert, 1)) + ". Dafür braucht man große Wärme-Pumpen.",
          "Die Stadtwerke prüfen gerade, ob das geht."],
      ueber: "Was heißt der Plan für Ihre Heizung?" },
    { h: "Der Plan ist keine Pflicht",
      p: ["Der Wärme-Plan ist nur ein Plan. Niemand muss sein Haus an ein Wärme-Netz anschließen. Der Plan verspricht auch keinen Anschluss.",
          "Für neue Heizungen gilt ein Gesetz. Es gilt überall gleich. Egal in welchem Gebiet Ihr Haus liegt.",
          "Das Gesetz sagt: Sie bauen eine neue Gas-Heizung oder Öl-Heizung in ein altes Haus ein? Dann müssen Sie ab dem Jahr 2029 zu einem Teil klima-freundlichen Brenn-Stoff nehmen. Der Teil wird später größer.",
          "Diese Seite ist keine Rechts-Beratung."],
      ueber: "" },
  ];
  SCHRITTE.forEach(function (s, i) { s.l = LEICHT[i]; });

  FD.start(SCHRITTE, {
    lede:
    pz(fossil, 1) + " der Energie fürs Heizen kommen heute aus Erdgas und Heizöl. " + SCHRITTE.length +
    " Schritte zeigen, was der Wärmeplan daraus machen will und was er für eine Adresse bedeutet.",
    ledeLeicht: "Die meiste Wärme in Ingolstadt kommt heute aus Gas und Öl. Die Stadt hat dazu einen Plan gemacht: den Wärme-Plan. Hier steht in " + SCHRITTE.length + " Schritten, was im Plan steht.",
  });
})();
