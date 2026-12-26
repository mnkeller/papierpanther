/* Skript der Seite hsk.html.
   Stand frueher direkt in der HTML-Datei. Ausgelagert, damit die Seite keine
   Inline-Skripte mehr braucht und die Content-Security-Policy ohne
   'unsafe-inline' auskommt (siehe README, Abschnitt Sicherheit). */
(function () {
  "use strict";
  var H = window.PP_HILFEN;
  var zahl = H.zahl, svgEl = H.svgEl, esc = H.esc;
  var D = window.HSK_DATEN;
  if (!D) {
    document.querySelectorAll(".ladehinweis").forEach(function (el) {
      el.textContent = "Die Daten zum Haushaltssicherungskonzept konnten nicht geladen werden.";
    });
    return;
  }
  var B = D.bericht;
  var M = D.massnahmen;
  var Q = D.quellen;
  var KZV = B.konsolidierungsziel;
  var JAHRE = KZV.jahre;

  /* ---------------- Formatierung ---------------- */
  // TEUR -> "20,7 Mio. €"; unter 1 Mio. in Euro, auf Hunderter gerundet
  // (die Tabellen der Stadt haben eine Nachkommastelle in TEUR).
  function geld(teur, stellen) {
    var a = Math.abs(teur);
    if (a >= 999.95) return zahl(teur / 1000, stellen === undefined ? 1 : stellen) + " Mio. €";
    if (a === 0) return "0 €";
    return zahl(Math.round(teur * 10) * 100, 0) + " €";
  }
  function mio(teur, stellen) { return zahl(teur / 1000, stellen === undefined ? 1 : stellen); }
  function datumDe(iso) {
    if (/^\d{4}$/.test(iso)) return iso;
    if (!/^\d/.test(iso)) return iso;          // "offen": Ziel ohne Jahr
    var t = iso.split("-");
    var monate = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August",
      "September", "Oktober", "November", "Dezember"];
    if (t.length === 2) return monate[+t[1] - 1] + " " + t[0];
    return +t[2] + ". " + monate[+t[1] - 1] + " " + t[0];
  }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function svgText(x, y, inhalt, klasse, anker) {
    var t = svgEl("text", { x: x, y: y, class: klasse || "" });
    if (anker) t.setAttribute("text-anchor", anker);
    t.textContent = inhalt;
    return t;
  }
  function svgTitel(inhalt) { var t = svgEl("title", {}); t.textContent = inhalt; return t; }
  function extern(href, text) {
    return "<a href=\"" + esc(href) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + text +
      "<span class=\"sr-only\"> (öffnet in neuem Tab)</span></a>";
  }
  function legende(eintraege) {
    var div = el("div", { class: "legende" });
    eintraege.forEach(function (e) {
      var span = el("span");
      var i = el("i", e.klasse ? { class: e.klasse } : {});
      if (e.farbe) i.style.backgroundColor = e.farbe;
      span.appendChild(i);
      span.appendChild(document.createTextNode(e.text));
      div.appendChild(span);
    });
    return div;
  }
  function heute() { return new Date().toISOString().slice(0, 10); }
  // Aufklappbarer Hinweis mit Tooltip. Der Zustand (offen/zu) bleibt beim Neuzeichnen erhalten.
  var infoOffen = {};
  function infoHinweis(id, frage, kurz, html) {
    var d = el("details", { class: "info", id: id });
    if (infoOffen[id]) d.open = true;
    var sum = el("summary", { title: kurz }, "<i class=\"info-i\" aria-hidden=\"true\">i</i>" + esc(frage));
    d.appendChild(sum);
    d.appendChild(el("div", { class: "info-kasten" }, html));
    d.addEventListener("toggle", function () { infoOffen[id] = d.open; });
    return d;
  }
  function klinikumHinweis(id) {
    var K = B.klinikum;
    return infoHinweis(id, t("Warum das Klinikum extra?", "Warum das Klinikum?"),
      t("Die Stadt zahlt einen Teil des Klinikum-Defizits. Das HSK weist das Sparziel deshalb auch ohne diesen Zuschuss aus. " +
          "Bezahlen muss die Stadt ihn trotzdem.",
        "Die Stadt gibt dem Klinikum viel Geld. Darum wird es auch einmal heraus-gerechnet."),
      t("<p>Die Stadt trägt über eine Umlage an den Krankenhauszweckverband einen Teil des Betriebsdefizits des Klinikums " +
          "Ingolstadt. Bis 2023 waren das höchstens " + zahl(K.zuschuss_bis_2023_max_mio, 1) + " Mio. € im Jahr, 2025 schon " +
          zahl(K.zuschuss_2025_mio, 1) + " Mio. €, für 2026 sind " + geld(KZV.klinikum[0]) + " eingeplant.</p>" +
          "<p>Diese Belastung hängt laut HSK wesentlich an der Krankenhausfinanzierung in Deutschland: Dass kommunale Träger " +
          "hohe laufende Verluste ihrer Kliniken ausgleichen müssen, ist kein Ingolstädter Sonderfall. Das HSK weist deshalb " +
          "zusätzlich ein <em>bereinigtes</em> Sparziel ohne diesen Zuschuss aus. So wird sichtbar, welcher Teil der Lücke aus dem " +
          "übrigen städtischen Haushalt stammt.</p>" +
          "<p><strong>Herausrechnen heißt nicht wegsparen.</strong> Die Stadt muss den Zuschuss weiter zahlen; er bleibt in der " +
          "Planung vollständig enthalten. Das Klinikum hat bereits Teilbereiche geschlossen, prüft sein Leistungsangebot und " +
          "einen Zusammenschluss mit den Kliniken der Landkreise. Quelle: HSK Seiten " + K._seite + " und 41.</p>",
        "<p>Die Stadt gibt dem Klinikum jedes Jahr Geld. Früher war das wenig. Heute sind es etwa 20 Millionen Euro im Jahr.</p>" +
          "<p>Viele Kranken-Häuser in Deutschland haben zu wenig Geld. Das liegt an den Regeln für alle Kranken-Häuser.</p>" +
          "<p>Darum rechnet die Stadt das Klinikum auch einmal heraus. Dann sieht man: So viel fehlt ohne das Klinikum. " +
          "Bezahlen muss die Stadt das Geld trotzdem.</p>"));
  }

  /* ---------------- Einfache Sprache ---------------- */
  var LS_KEY_LEICHT = "papierpanther-leichte-sprache";
  var leicht = false;
  try { leicht = localStorage.getItem(LS_KEY_LEICHT) === "1"; } catch (err) { /* Storage kann gesperrt sein */ }
  function t(normal, leichtText) { return leicht ? leichtText : normal; }

  /* ---------------- Abgeleitete Zahlen ---------------- */
  var VW = M.verwaltungshaushalt;
  var SUMME = M.summe_verwaltungshaushalt;
  function wert(m, j) { return m.teur[j] || 0; }
  function summeVon(liste, j) { return liste.reduce(function (s, m) { return s + wert(m, j); }, 0); }
  var EINMALIG = VW.filter(function (m) { return m.bereich === "einmalig"; });
  var FW = D.freiwillige_leistungen;
  var AUS = B.ausgaben_2026;
  var ST = B.steuern;
  var PERS = B.personal;

  var BEREICHE = [
    { id: "alle", n: "Alle", l: "Alle" },
    { id: "steuern", n: "Steuern und Gebühren", l: "Steuern und Gebühren" },
    { id: "bildung", n: "Kultur, Bildung, Betreuung", l: "Kultur und Schule" },
    { id: "soziales", n: "Soziales und Treffpunkte", l: "Hilfe und Treff-Punkte" },
    { id: "strasse", n: "Straßen und Stadtbild", l: "Straßen" },
    { id: "verwaltung", n: "Verwaltung und Stadtrat", l: "Verwaltung" },
    { id: "personal", n: "Personal der Stadt", l: "Mitarbeiter der Stadt" },
    { id: "einmalig", n: "Einmaleffekte und Hilfen", l: "Geld nur für ein Jahr" },
  ];
  var STATUS = {
    beschlossen: { n: "beschlossen", l: "beschlossen" },
    beratung: { n: "in Beratung", l: "noch nicht entschieden" },
    verwaltung: { n: "setzt die Verwaltung um", l: "macht die Verwaltung" },
    geplant: { n: "geplant", l: "geplant" },
    erwartet: { n: "Erwartung", l: "geschätzt" },
    offen: { n: "offen", l: "offen" },
  };

  /* ---------------- Statische Texte ---------------- */
  var TEXTE = {
    "hinweis": {
      n: "<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Alle Zahlen stammen " +
        "aus dem Haushaltssicherungskonzept der Stadtverwaltung (Stand " + B.stand + ") und seinen Anlagen. " +
        "Verbindlich ist das Originaldokument, das unten verlinkt ist. Dies ist ein Prototyp.",
      l: "<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Die Zahlen kommen aus " +
        "einem Papier der Stadt. Unten auf der Seite ist der Link zu dem Papier. Die Seite ist noch ein Test.",
    },
    "h1": { n: "Der Sparplan", l: "Der Spar-Plan der Stadt" },
    "lede": {
      n: "Ingolstadt gibt mehr aus, als regelmäßig hereinkommt. Das Haushaltssicherungskonzept, kurz HSK, soll das " +
        "ändern. Hier steht, was die Stadt vorhat und wie weit das reicht.",
      l: "Die Stadt Ingolstadt hat zu wenig Geld. Darum hat sie einen Spar-Plan gemacht. " +
        "Hier steht, was in dem Plan steht.",
    },
    "fragen-h2": { n: "Mehr zum Sparplan", l: "Mehr zum Spar-Plan" },
    "was-ist-ein-hsk-h2": { n: "Was ist ein Haushaltssicherungskonzept?", l: "Was ist ein Spar-Plan?" },
    "zeitleiste-h2": { n: "Wie kam es dazu?", l: "Wie kam es zum Spar-Plan?" },
    "zl-p": {
      n: "Gespart wird in Ingolstadt nicht erst seit dem HSK. Ein Klick auf einen Eintrag zeigt, was passiert ist.",
      l: "Die Stadt spart schon länger. Klicken Sie auf einen Punkt. Dann sehen Sie mehr.",
    },
    "jahre-h2": { n: "Wie groß ist die Lücke bis 2029?", l: "Wie viel Geld fehlt bis 2029?" },
    "luecke-p": {
      n: "Das Sparziel heißt im HSK <em>Konsolidierungszielvolumen</em>. Es ist der geplante Fehlbetrag im " +
        "laufenden Haushalt plus eine Reserve von 4 Mio. € im Jahr für Unvorhergesehenes. Die Balken zeigen, " +
        "wie viel davon die Maßnahmen im Katalog bisher abdecken.",
      l: "So viel Geld muss die Stadt jedes Jahr sparen. Oder mehr einnehmen. " +
        "Der blaue Teil ist schon geplant. Der rote Teil fehlt noch.",
    },
    "schalter-klinikum": { n: "Klinikum-Defizit herausrechnen", l: "Ohne das Geld für das Klinikum" },
    "schalter-dauerhaft": { n: "Nur dauerhafte Maßnahmen", l: "Nur Spar-Ideen, die lange wirken" },
    "rechenweg-h3": { n: "So rechnet das HSK", l: "So wird gerechnet" },
    "m-h2": { n: "Was die Stadt vorhat", l: "Was die Stadt tun will" },
    "spielraum-h2": { n: "Warum ist Sparen so schwer?", l: "Warum ist Sparen so schwer?" },
    "personal-h2": { n: "Was heißt das für das Personal?", l: "Was heißt das für die Mitarbeiter?" },
    "sp-p": {
      n: "Der laufende Haushalt 2026 sieht " + geld(AUS.summe_teur) + " an Ausgaben vor. Vieles davon kann die " +
        "Stadt kaum beeinflussen: Sozialleistungen sind gesetzlich festgelegt, die Bezirksumlage muss sie zahlen, " +
        "innere Verrechnungen sind nur Buchungen zwischen Ämtern. Grundsätzlich beeinflussbar sind laut HSK drei " +
        "Blöcke: Personal, Sachkosten und Zuschüsse.",
      l: "Die Stadt gibt 2026 etwa " + mio(AUS.summe_teur, 0) + " Millionen Euro aus. Bei vielen Ausgaben " +
        "kann sie nicht sparen. Zum Beispiel bei Hilfe für arme Menschen. Das steht so im Gesetz. " +
        "Sparen kann die Stadt nur bei 3 Dingen: Mitarbeiter, Sachen und Zuschüsse.",
    },
    "stapel-titel": { n: "Ausgaben des Verwaltungshaushalts 2026 (Plan)", l: "Ausgaben 2026" },
    "stapel-fuss": {
      n: "Ein Klick auf einen Abschnitt zeigt Name und Betrag. Quelle: HSK, Seite " + AUS._seite + ".",
      l: "Klicken Sie auf ein Stück. Dann sehen Sie, wofür das Geld ist.",
    },
    "rechner-h2": { n: "Könnten Sie die Lücke schließen?", l: "Können Sie besser sparen?" },
    "rechner-p": {
      n: "Mit den Reglern können Sie ausprobieren, wie sich die Lücke schließen ließe, die nach allen " +
        "Maßnahmen im Katalog für 2027 noch offen ist. Es ist eine grobe Überschlagsrechnung auf Basis der " +
        "Planzahlen 2026, keine Prognose und keine Empfehlung.",
      l: "Hier können Sie selbst sparen. Schieben Sie die Regler. Dann sehen Sie: So viel Geld kommt zusammen. " +
        "Das ist nur ein Spiel. Es ist eine grobe Rechnung.",
    },
    "freiwillig-h2": { n: "Wofür gibt die Stadt freiwillig Geld aus?", l: "Was bezahlt die Stadt freiwillig?" },
    "fw-p": {
      n: "Die Regierung von Oberbayern verlangt eine Liste aller freiwilligen Leistungen, also Ausgaben, " +
        "zu denen kein Gesetz die Stadt verpflichtet. Für 2026 sind im laufenden Haushalt " +
        geld(FW.summe_euro["2026"] / 1000) + " eingeplant, einschließlich der Defizite von Einrichtungen wie " +
        "Theater, Museen oder Bädern. Suchen Sie nach einem Stichwort oder klappen Sie einen Bereich auf.",
      l: "Manche Ausgaben muss die Stadt nicht machen. Sie macht sie freiwillig. Zum Beispiel für das Theater. " +
        "Oder für Sport-Plätze. Das sind 2026 etwa " + mio(FW.summe_euro["2026"] / 1000, 0) + " Millionen Euro. " +
        "Hier können Sie suchen.",
    },
    "fw-suche-label": { n: "Freiwillige Leistungen durchsuchen", l: "Suchen" },
    "schulden-h2": { n: "Was wird aus den Schulden?", l: "Wie viele Schulden hat die Stadt?" },
    "sch-p": {
      n: "Seit 2024 nimmt Ingolstadt wieder Kredite auf, um Schulen, Straßen und Gebäude zu bauen und zu " +
        "sanieren: bis " + B.schulden.bestand_stand + " " + geld(B.schulden.bestand_teur, 0) + ". Das HSK " +
        "rechnet zwei Szenarien bis 2036 durch. Der Abstand zwischen beiden zeigt, wie viel davon abhängt, " +
        "welche Bauprojekte der Stadtrat weiterverfolgt.",
      l: "Die Stadt leiht sich Geld. Damit baut sie zum Beispiel Schulen. Bis jetzt sind es 125 Millionen Euro. " +
        "Es kann viel mehr werden. Das hängt davon ab, was die Stadt baut.",
    },
    "sch-titel": { n: "Aufgenommene Kredite der Stadt, kumuliert, in Mio. €", l: "Schulden der Stadt in Millionen Euro" },
    "kredit-h3": { n: "Was kostet ein Kredit im Jahr?", l: "Was kostet geliehenes Geld?" },
    "kredit-p": {
      n: "Zinsen und Tilgung zahlt die Stadt aus dem laufenden Haushalt, also aus genau dem Teil, in dem " +
        "schon jetzt Geld fehlt. Rechnen Sie selbst, mit einer Laufzeit von 30 Jahren wie im HSK.",
      l: "Wer Geld leiht, muss es zurückzahlen. Dazu kommen Zinsen. Das kostet die Stadt jedes Jahr Geld. " +
        "Hier können Sie es ausrechnen.",
    },
    "kredit-betrag": { n: "Kreditbetrag", l: "So viel Geld leihen" },
    "kredit-zins": { n: "Zinssatz", l: "Zinsen" },
    "einordnung-h3": { n: "Schulden: Belastung und Gegenwert", l: "Schulden: Was sie kosten und was sie bringen" },
    "bisher-h2": { n: "Was wurde schon gespart?", l: "Was hat die Stadt schon gespart?" },
    "bisher-p": {
      n: "Laut HSK haben die bisherigen Sparbeschlüsse den Haushalt 2026 gegenüber der ursprünglichen Planung " +
        "um rund " + B.bisher.effekt_2026_mio + " Mio. € verbessert; ab 2027 wirken sie mit durchschnittlich rund " +
        B.bisher.effekt_ab_2027_mio + " Mio. € im Jahr weiter. Trotzdem bleibt eine große Lücke.",
      l: "Die Stadt hat schon viel gespart. 2026 sind es etwa " + B.bisher.effekt_2026_mio + " Millionen Euro. " +
        "Trotzdem fehlt noch viel Geld.",
    },
    "weiter-h2": { n: "Wie geht es weiter, und wo kann ich mitreden?", l: "Wie geht es weiter?" },
  };

  /* ---------------- Statushinweis + Kennzahlen ---------------- */
  function zeigeStatus() {
    var fa = B.beratung[0], sr = B.beratung[1];
    var h = heute();
    var vorlage = extern(Q.vorlage, "Vorlage " + Q.vorlage_nr);
    var txt;
    if (h <= sr.datum) {
      txt = t(
        "<strong>Noch ein Entwurf:</strong> Das HSK ist ein Vorschlag der Verwaltung (" + vorlage + "). " +
          (h <= fa.datum ? "Der Finanzausschuss berät es am " + datumDe(fa.datum) + ", der " :
            "Der Finanzausschuss hat es am " + datumDe(fa.datum) + " beraten, der ") +
          "Stadtrat entscheidet am " + datumDe(sr.datum) + ". Danach legt die Stadt es der Regierung von Oberbayern vor.",
        "<strong>Wichtig:</strong> Der Plan ist noch nicht beschlossen. Der Stadt-Rat entscheidet am " +
          datumDe(sr.datum) + ".");
    } else {
      txt = t(
        "<strong>Stand:</strong> Der Stadtrat hat das HSK am " + datumDe(sr.datum) + " beschlossen (" + vorlage +
          "). Das steht in einer späteren Vorlage der Verwaltung (" + extern(Q.folge_vorlage, "V0823/26") +
          "); das Protokoll der Sitzung ist im Ratsinfoportal noch nicht veröffentlicht. Diese Seite zeigt die " +
          "Fassung, die dem Stadtrat zur Sitzung vorlag (Stand " + B.stand + "). Gegenüber der ersten Fassung vom " +
          B.ziel.erste_fassung_stand + " ist das Zieljahr " + B.ziel.erste_fassung_jahr + " gestrichen, die Zahlen sind gleich.",
        "<strong>Wichtig:</strong> Der Stadt-Rat hat den Plan am " + datumDe(sr.datum) + " beschlossen. " +
          "Das steht in einem späteren Papier der Stadt. " +
          "Die Zahlen hier sind aus dem Plan für die Sitzung.");
    }
    document.getElementById("status-hinweis").innerHTML = txt;
    document.getElementById("txt-status-kurz").textContent = h <= sr.datum ?
      t("Noch ein Entwurf. Was heißt das?", "Der Plan ist noch nicht beschlossen.") :
      t("Beschlossen am " + datumDe(sr.datum) + ". Welche Fassung ist das?", "Beschlossen am " + datumDe(sr.datum) + ". Mehr dazu");
  }

  function zeigeKennzahlen() {
    var i27 = JAHRE.indexOf("2027");
    var offen27 = -KZV.differenz_gesamt[i27];
    var offen27b = -KZV.differenz_bereinigt[i27];
    var k = [
      { wert: geld(-KZV.unterdeckung[0]), rot: true,
        label: t("fehlen 2026 im laufenden Haushalt", "fehlen im Jahr 2026"),
        unter: t("Plan; die laufenden Einnahmen decken die laufenden Ausgaben nicht", "Die Einnahmen reichen nicht.") },
      { wert: geld(-KZV.durchschnitt_kzv),
        label: t("Sparziel pro Jahr, Ø 2026–2029", "muss die Stadt jedes Jahr sparen"),
        unter: t("Fehlbetrag plus 4 Mio. € Reserve", "im Durchschnitt") },
      { wert: geld(SUMME["2027"]),
        label: t("bringen die Maßnahmen 2027", "bringen die Spar-Ideen 2027"),
        unter: t(VW.length + " Maßnahmen im Katalog", VW.length + " Ideen") },
      { wert: geld(offen27), rot: true,
        label: t("bleiben 2027 trotzdem offen", "fehlen 2027 dann noch"),
        unter: t("ohne Klinikum-Defizit: " + geld(offen27b), "ohne Klinikum: " + geld(offen27b)) },
      B.ziel_jahr ?
        { wert: String(B.ziel_jahr),
          label: t("soll der Haushalt wieder ausgeglichen sein", "soll wieder genug Geld da sein"),
          unter: t("strukturell und genehmigungsfähig", "Einnahmen und Ausgaben sind dann gleich.") } :
        { wert: t("ohne Jahr", "kein Jahr"),
          label: t("Ziel: Haushalt „" + B.ziel.wann + "“ wieder ausgeglichen", "Wann ist wieder genug Geld da?"),
          unter: t("In der ersten Fassung vom " + B.ziel.erste_fassung_stand + " stand noch: bis " + B.ziel.erste_fassung_jahr,
            "Zuerst stand im Plan: bis " + B.ziel.erste_fassung_jahr + ". Jetzt steht kein Jahr mehr im Plan.") },
    ];
    var box = document.getElementById("kennzahlen");
    box.innerHTML = "";
    k.forEach(function (x) {
      var d = el("div", { class: "kachel" + (x.rot ? " rot" : "") });
      d.appendChild(el("p", { class: "kachel-label" }, esc(x.label)));
      d.appendChild(el("p", { class: "kachel-wert" }, esc(x.wert)));
      d.appendChild(el("p", { class: "kachel-unter" }, esc(x.unter)));
      box.appendChild(d);
    });
  }

  /* ---------------- Was ist ein HSK ---------------- */
  function zeigeWasIst() {
    var gew = ST.gewerbesteuer_plan_2026_teur;
    var html = t(
      "<p>Eine Stadt darf ihre laufenden Ausgaben, etwa Gehälter, Zuschüsse oder Energie, nicht dauerhaft mit " +
        "Krediten bezahlen. Kredite sind nur für Investitionen erlaubt, also für Schulen, Brücken oder Gebäude. " +
        "Reichen die laufenden Einnahmen nicht mehr aus, ist die <em>dauernde Leistungsfähigkeit</em> der Stadt " +
        "gefährdet. Dann kann die Rechtsaufsicht, für Ingolstadt die Regierung von Oberbayern, Kredite im Haushalt " +
        "verweigern.</p>" +
        "<p>Genau das ist passiert: Am 31. März 2026 hat die Regierung die Kredite und Verpflichtungsermächtigungen " +
        "im Haushalt 2026 nicht genehmigt. Sie verlangt ein Haushaltssicherungskonzept, das zeigt, <em>wie</em> und " +
        "<em>bis wann</em> die Stadt wieder einen genehmigungsfähigen Haushalt aufstellen kann.</p>" +
        "<p>Das HSK ist deshalb kein weiteres Sparpaket, sondern ein verbindlicher Rahmen. Es legt ein Sparziel fest, " +
        "gibt Regeln für alle Ausgaben vor, sammelt die Maßnahmen in einer Liste und schreibt vor, dass regelmäßig " +
        "nachgeprüft wird, was tatsächlich gespart wurde. Es bindet Stadtrat, Verwaltung und die städtischen " +
        "Unternehmen.</p>" +
        "<h3>Was heißt „vorläufige Haushaltsführung“?</h3>" +
        "<p>Solange kein Haushalt in Kraft ist, gilt Artikel 69 der Gemeindeordnung. Die Stadt darf dann nur zahlen, " +
        "wozu sie rechtlich verpflichtet ist oder was keinen Aufschub duldet, und bereits begonnene Bauprojekte " +
        "fortführen. Neue freiwillige Ausgaben und neue Projekte sind nicht vorgesehen, auch keine " +
        "Wirtschaftsförderung. In diesem Zustand ist Ingolstadt seit dem 1. Januar 2026.</p>" +
        "<h3>Warum fehlt so viel Geld?</h3>" +
        "<p>Die Gewerbesteuer ist eingebrochen: Für 2026 sind " + geld(gew) + " eingeplant, im Schnitt der Jahre " +
        "2012 bis 2024 waren es " + zahl(ST.gewerbesteuer_schnitt_2012_2024_mio, 1) + " Mio. €. Gleichzeitig " +
        "steigen Personal-, Sozial- und Baukosten. Und die Stadt trägt das Defizit des Klinikums: bis 2023 " +
        "höchstens " + zahl(B.klinikum.zuschuss_bis_2023_max_mio, 1) + " Mio. € im Jahr, 2025 schon " +
        zahl(B.klinikum.zuschuss_2025_mio, 1) + " Mio. €. Bis 2025 konnte die Stadt die Lücken noch aus ihren " +
        "Rücklagen decken; dafür reichen sie nicht mehr.</p>" +
        "<p>Das HSK spricht deshalb von einem <em>strukturellen</em> Defizit: Die regelmäßigen Einnahmen bleiben " +
        "dauerhaft hinter den regelmäßigen Ausgaben zurück. Ein kurzer Engpass, der sich von selbst erledigt, ist " +
        "es nicht.</p>",
      "<p>Eine Stadt bezahlt jeden Tag viele Dinge. Zum Beispiel ihre Mitarbeiter. Dafür darf sie sich kein Geld " +
        "leihen. Geld leihen darf sie nur zum Bauen. Zum Beispiel für eine neue Schule.</p>" +
        "<p>Ingolstadt hat nicht mehr genug Geld für die täglichen Dinge. Die Regierung von Ober-Bayern passt " +
        "auf die Stadt auf. Sie hat gesagt: Ihr dürft euch kein Geld mehr leihen. Erst müsst ihr einen Spar-Plan " +
        "machen.</p>" +
        "<p>Der Spar-Plan sagt: So viel Geld muss die Stadt sparen. Hier will sie sparen. Und: Jedes Jahr schaut " +
        "sie nach, ob es geklappt hat.</p>" +
        "<h3>Warum hat die Stadt zu wenig Geld?</h3>" +
        "<p>Firmen zahlen Steuern an die Stadt. Diese Steuer heißt Gewerbe-Steuer. Früher waren das etwa " +
        zahl(ST.gewerbesteuer_schnitt_2012_2024_mio, 0) + " Millionen Euro im Jahr. 2026 sind es nur noch etwa " +
        mio(gew, 0) + " Millionen Euro. Gleichzeitig wird vieles teurer. Und das Klinikum braucht viel Geld von der " +
        "Stadt.</p>" +
        "<h3>Was darf die Stadt gerade?</h3>" +
        "<p>Die Stadt hat seit Januar 2026 keinen gültigen Haushalt. Darum darf sie nur Geld für nötige Dinge " +
        "ausgeben. Neue Projekte darf sie nicht anfangen.</p>");
    document.getElementById("was-inhalt").innerHTML = html;
  }

  /* ---------------- Zeitleiste ---------------- */
  var zlOffen = {};
  function zeigeZeitleiste() {
    var liste = document.getElementById("zeitleiste-liste");
    liste.innerHTML = "";
    var h = heute();
    var markeGesetzt = false;
    B.zeitleiste.forEach(function (e, i) {
      var vergleich = e.datum.length === 4 ? e.datum + "-12-31" : (e.datum.length === 7 ? e.datum + "-28" : e.datum);
      var zukunft = vergleich > h;
      if (zukunft && !markeGesetzt) {
        liste.appendChild(el("li", { class: "heute-marke", "aria-hidden": "true" }, t("Heute", "Heute")));
        markeGesetzt = true;
      }
      var li = el("li", { class: zukunft ? "zukunft" : "" });
      var id = "zl-text-" + i;
      var knopf = el("button", { type: "button", class: "zl-knopf", "aria-expanded": zlOffen[i] ? "true" : "false", "aria-controls": id });
      knopf.appendChild(el("span", { class: "zl-datum" }, esc(datumDe(e.datum))));
      knopf.appendChild(el("span", { class: "zl-titel" }, esc(t(e.titel, e.titel_leicht))));
      var text = el("p", { class: "zl-text", id: id },
        esc(t(e.text, e.text_leicht)) +
        (e.url ? " " + extern(e.url, e.vorlage ? t("Vorlage " + e.vorlage, "Mehr dazu") : t("Sitzung", "Mehr dazu")) : ""));
      text.hidden = !zlOffen[i];
      knopf.addEventListener("click", function () {
        zlOffen[i] = !zlOffen[i];
        text.hidden = !zlOffen[i];
        knopf.setAttribute("aria-expanded", zlOffen[i] ? "true" : "false");
      });
      li.appendChild(knopf);
      li.appendChild(text);
      liste.appendChild(li);
    });
  }

  /* ---------------- Antwort oben: ein Kaestchen je Million ---------------- */
  function waehleJahr(j) { mz.jahr = j; zeigeAntwort(); zeigeMassnahmenSteuerung(); zeigeMassnahmen(); }
  function zeigeAntwort() {
    var j = mz.jahr, i = JAHRE.indexOf(j);
    var ziel = -KZV.kzv[i], offen = -KZV.differenz_gesamt[i], einmalig = summeVon(EINMALIG, j);
    document.getElementById("lz-zahl").textContent = geld(offen);
    document.getElementById("lz-satz").innerHTML = t("fehlen " + j + " noch bis zum Sparziel.", "fehlen der Stadt im Jahr " + j + " noch.");
    var jahre = document.getElementById("lz-jahre");
    jahre.setAttribute("aria-label", t("Jahr", "Jahr"));
    segButtons("lz-jahre", JAHRE.map(function (x) { return { wert: x, text: x }; }), j, waehleJahr);
    /* Gerundet wird an den Grenzen, nicht je Teil: Sonst ginge die Summe nicht immer auf. */
    var bis1 = Math.round((SUMME[j] - einmalig) / 1000), bis2 = Math.round(SUMME[j] / 1000), n = Math.round(ziel / 1000);
    var box = document.getElementById("kaestchen"), html = "";
    for (var k = 0; k < n; k++) html += "<i" + (k < bis1 ? "" : k < bis2 ? " class=\"einmalig\"" : " class=\"offen\"") + "></i>";
    box.innerHTML = html;
    box.setAttribute("aria-label", t("Sparziel " + geld(ziel) + ", davon abgedeckt " + geld(SUMME[j]) + ", offen " + geld(offen),
      "Spar-Ziel " + geld(ziel) + ". Geplant " + geld(SUMME[j]) + ". Es fehlen " + geld(offen) + "."));
    var leg = document.getElementById("lz-legende"), eintraege = [{ farbe: "var(--gedeckt)", text: t("Maßnahmen im Plan", "schon geplant") }];
    if (einmalig) eintraege.push({ farbe: "var(--einmalig)", text: t("wirkt nur " + j, "nur im Jahr " + j) });
    eintraege.push({ klasse: "offen", text: t("noch offen", "fehlt noch") });
    leg.innerHTML = ""; leg.appendChild(legende(eintraege));
    document.getElementById("lz-fuss").innerHTML = t(
      "Ein Kästchen steht für rund 1 Mio. €. Das Sparziel für " + j + " sind <strong>" + geld(ziel) + "</strong>, die Maßnahmen im Plan bringen <strong>" +
        geld(SUMME[j]) + "</strong>.",
      "1 Kästchen ist etwa 1 Million Euro. Die Stadt muss " + geld(ziel) + " sparen. Geplant sind " + geld(SUMME[j]) + ".");
  }
  function zeigeKurz() {
    function k(id, n, l) { document.getElementById("kurz-" + id).textContent = t(n, l); }
    var i27 = JAHRE.indexOf("2027"), letztes = JAHRE.length - 1, S = B.schulden.szenarien, sr = B.beratung[1];
    var bew = AUS.posten.reduce(function (s, p) { return s + (p.beeinflussbar ? p.teur : 0); }, 0);
    var bisher = B.zeitleiste.filter(function (e) { return e.datum.length === 10 && e.datum <= heute(); }), zuletzt = bisher[bisher.length - 1];
    k("rechner", "Fünf Regler für die " + geld(-KZV.differenz_gesamt[i27], 0) + ", die 2027 noch offen sind.",
      "Hier können Sie es selbst versuchen.");
    k("spielraum", "Nur " + zahl(bew / AUS.summe_teur * 100) + " % der laufenden Ausgaben kann die Stadt grundsätzlich beeinflussen.",
      "Viele Ausgaben stehen im Gesetz.");
    k("freiwillig", geld(FW.summe_euro["2026"] / 1000) + " für " + FW.posten.length + " Posten, vom Busverkehr bis zum Stadttheater.",
      "Zum Beispiel Busse und das Theater.");
    k("personal", "Im Schnitt sollen mindestens " + PERS.abbau_vzae_pro_jahr + " Vollzeitstellen im Jahr wegfallen, ohne Kündigungen.",
      "Es gibt jedes Jahr weniger Stellen. Niemand wird gekündigt.");
    k("schulden", "2036 wären es rund " + zahl(S.konsolidierung.stand_2036 / 1e6) + " oder " + zahl(S.trend.stand_2036 / 1e6) +
      " Mio. €, je nachdem, wie viel gebaut wird.", "Jetzt sind es " + geld(B.schulden.bestand_teur, 0) + ". Es werden mehr.");
    k("jahre", "Das Sparziel wächst von " + geld(-KZV.kzv[0]) + " auf " + geld(-KZV.kzv[letztes]) + ".",
      "Jedes Jahr muss die Stadt mehr sparen.");
    k("zeitleiste", B.zeitleiste[0] && zuletzt ? "Vom ersten Sparpaket im Juni 2024 bis heute. Zuletzt: " + zuletzt.titel + "." : "",
      "Die Stadt spart seit 2024.");
    k("bisher", "Rund " + B.bisher.effekt_2026_mio + " Mio. € für 2026, ab 2027 im Schnitt rund " + B.bisher.effekt_ab_2027_mio + " Mio. € im Jahr.",
      "2026 sind es etwa " + B.bisher.effekt_2026_mio + " Millionen Euro.");
    k("weiter", heute() <= sr.datum ? "Der Stadtrat entscheidet am " + datumDe(sr.datum) + "." :
      "Neue Kredite gibt es laut Regierung von Oberbayern nur, wenn die Stadt zeigt, bis wann sie wieder leistungsfähig ist.", "Die Regierung von Ober-Bayern will noch mehr wissen.");
    k("was-ist-ein-hsk", "Ein Plan, wie eine Stadt aus den roten Zahlen kommt, und warum Ingolstadt einen braucht.",
      "Und warum braucht Ingolstadt einen?");
  }

  /* ---------------- Luecke ---------------- */
  var zustand = { ohneKlinikum: false, nurDauerhaft: false };
  function zeigeLuecke() {
    var ib = document.getElementById("info-klinikum-luecke");
    ib.innerHTML = "";
    ib.appendChild(klinikumHinweis("info-klinikum-1"));
    var box = document.getElementById("luecke-balken");
    box.innerHTML = "";
    var leg = document.getElementById("luecke-legende");
    leg.innerHTML = "";
    var eintraege = [{ farbe: "var(--gedeckt)", text: t("dauerhafte Maßnahmen", "Spar-Ideen") }];
    if (!zustand.nurDauerhaft) eintraege.push({ farbe: "var(--einmalig)", text: t("Einmaleffekte (nur 2026)", "Geld nur für 2026") });
    eintraege.push({ klasse: "offen", text: t("noch offen", "fehlt noch") });
    leg.appendChild(legende(eintraege));

    var ziele = JAHRE.map(function (j, i) { return -(zustand.ohneKlinikum ? KZV.bereinigt[i] : KZV.kzv[i]); });
    var max = Math.max.apply(null, ziele.concat(JAHRE.map(function (j) { return SUMME[j]; })));
    JAHRE.forEach(function (j, i) {
      var ziel = ziele[i];
      var einm = zustand.nurDauerhaft ? 0 : summeVon(EINMALIG, j);
      var dauer = SUMME[j] - summeVon(EINMALIG, j);
      var gedeckt = dauer + einm;
      var offen = Math.max(0, ziel - gedeckt);
      var ueber = Math.max(0, gedeckt - ziel);
      var zeile = el("div", { class: "luecke-zeile" });
      zeile.appendChild(el("div", { class: "luecke-jahr" }, j));
      var spur = el("div", { class: "luecke-spur" });
      var balken = el("div", { class: "luecke-balken", role: "img",
        "aria-label": j + ": " + t("Ziel ", "Ziel ") + geld(ziel) + ", " + t("gedeckt ", "geplant ") + geld(Math.min(gedeckt, ziel)) +
          ", " + t("offen ", "fehlt ") + geld(offen) });
      function seg(klasse, betrag, beschrift) {
        if (betrag <= 0) return;
        var s = el("div", { class: "seg " + klasse, title: beschrift + ": " + geld(betrag) });
        s.style.width = (betrag / max * 100) + "%";
        if (betrag / max > 0.09) s.textContent = mio(betrag);
        balken.appendChild(s);
      }
      var dauerSichtbar = Math.min(dauer, ziel);
      seg("gedeckt", dauerSichtbar, t("dauerhafte Maßnahmen", "Spar-Ideen"));
      seg("einmalig", Math.min(einm, ziel - dauerSichtbar), t("Einmaleffekte", "nur 2026"));
      seg("offen", offen, t("offen", "fehlt"));
      seg("ueber", ueber, t("über dem Ziel", "mehr als nötig"));
      spur.appendChild(balken);
      var satz;
      if (offen > 0) {
        satz = t("Ziel <strong>" + geld(ziel) + "</strong>, davon abgedeckt " + geld(gedeckt) +
            " (" + zahl(Math.floor(gedeckt / ziel * 100)) + " %), offen <strong>" + geld(offen) + "</strong>",
          "Es fehlen <strong>" + geld(offen) + "</strong>. Geplant sind " + geld(gedeckt) + ".");
      } else {
        satz = t("Ziel " + geld(ziel) + ", rechnerisch erreicht (" + geld(gedeckt) + ")",
          "Genug geplant: " + geld(gedeckt) + ".");
      }
      spur.appendChild(el("div", { class: "luecke-text" }, satz));
      zeile.appendChild(spur);
      box.appendChild(zeile);
    });

    var e26 = summeVon(EINMALIG, "2026");
    document.getElementById("luecke-fuss").innerHTML = t(
      "2026 sieht besser aus als die Folgejahre, vor allem wegen Einmaleffekten von zusammen " + geld(e26) +
        " (geringere Klinikum-Umlage, Rücklage aus dem Jahresabschluss 2025, Ausgabensperre). Sie fallen 2027 weg. " +
        (zustand.ohneKlinikum ? "Hinweis: Auch in der Ansicht ohne Klinikum rechnet die Tabelle der Stadt die geringere " +
          "Klinikum-Umlage 2026 als Maßnahme mit. " : "") +
        "Quelle: HSK Seite " + KZV._seite + " und Anlage 1.",
      "2026 gibt es viel Geld, das es nur einmal gibt. 2027 fehlt dieses Geld wieder.");
    zeigeRechenweg();
  }

  function zeigeRechenweg() {
    var spalten = JAHRE.map(function (j, i) { return i; });
    function zeile(label, werte, klasse) {
      return "<tr" + (klasse ? " class=\"" + klasse + "\"" : "") + "><td>" + label + "</td>" +
        werte.map(function (w) { return "<td>" + w + "</td>"; }).join("") + "</tr>";
    }
    var kopf = "<tr><td></td>" + JAHRE.map(function (j) { return "<td><strong>" + j + "</strong></td>"; }).join("") + "</tr>";
    var tab = "<div class=\"rechenweg-wrap\"><table class=\"rechenweg\">" + kopf +
      zeile(t("Fehlbetrag im Verwaltungshaushalt", "Es fehlen"), spalten.map(function (i) { return mio(-KZV.unterdeckung[i]); })) +
      zeile(t("+ Reserve", "+ Reserve"), spalten.map(function (i) { return mio(-KZV.reserve[i]); })) +
      zeile(t("= Sparziel (KZV)", "= Spar-Ziel"), spalten.map(function (i) { return mio(-KZV.kzv[i]); }), "summe") +
      zeile(t("− Betriebskostenzuschuss Klinikum", "− Geld für das Klinikum"), spalten.map(function (i) { return mio(KZV.klinikum[i]); }), "abzug") +
      zeile(t("= bereinigtes Sparziel", "= Spar-Ziel ohne Klinikum"), spalten.map(function (i) { return mio(-KZV.bereinigt[i]); }), "summe") +
      "</table></div><p class=\"diagramm-fuss\">" + t("in Mio. €", "in Millionen Euro") + "</p>";
    document.getElementById("rechenweg").innerHTML = t(
      "<p>Das HSK legt die Zielgröße so fest: Fehlbetrag im Verwaltungshaushalt plus eventuell noch nicht gedeckte " +
        "Fehlbeträge aus Vorjahren (derzeit null) plus eine Reserve für Kostensteigerungen, Einnahmeausfälle und " +
        "Umsetzungsprobleme. Sobald der Haushalt wieder ausgeglichen ist, soll zusätzlich ein Überschuss für " +
        "Investitionen dazukommen. Die erste Fassung des HSK nannte dafür das Jahr 2030, die Fassung vom " + B.stand +
        " nennt kein Jahr mehr.</p>" + tab +
        "<p>Das Klinikum wird gesondert ausgewiesen, weil der Zuschuss stark von der bundesweiten Krankenhausfinanzierung " +
        "abhängt. Bezahlen muss die Stadt ihn trotzdem; er bleibt in der Planung vollständig enthalten.</p>" +
        "<p>Zur Einordnung: Das Sparziel entspricht im Schnitt " + zahl(KZV.anteil_prozent_durchschnitt, 1) +
        " % des bereinigten Verwaltungshaushalts, 2029 sogar " + zahl(KZV.anteil_prozent[3], 1) + " %. " +
        "Das HSK betont außerdem, dass der Erfolg nicht allein am Fehlbetrag abzulesen ist: Neue Belastungen, etwa eine " +
        "höhere Bezirksumlage, können erreichte Einsparungen überdecken.</p>",
      "<p>Die Rechnung geht so: Es fehlt Geld. Dazu kommt eine Reserve. Das ist Geld für Not-Fälle. " +
        "Das zusammen ist das Spar-Ziel.</p>" + tab +
        "<p>Das Klinikum braucht viel Geld von der Stadt. Darum rechnet die Stadt es auch einmal ohne Klinikum.</p>");
  }

  /* ---------------- Massnahmen ---------------- */
  var mz = { jahr: "2027", bereich: "alle", alle: false, offen: {} };
  var ANFANG = 6;   // so viele Massnahmen stehen da, bevor man "Alle zeigen" tippt
  var BEREICH_ZEICHEN = {
    alle: "M5 7h14M5 12h14M5 17h14",
    steuern: "M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
    bildung: "M12 7c-2-1.5-5-2-8-2v13c3 0 6 .5 8 2 2-1.5 5-2 8-2V5c-3 0-6 .5-8 2zM12 7v13",
    soziales: "M12 20C7.5 16.8 4 13.6 4 9.8A4 4 0 0 1 12 8a4 4 0 0 1 8 1.8c0 3.8-3.5 7-8 10.2z",
    strasse: "M8.5 4L5 20M15.5 4L19 20M12 5v2.5M12 11v2.5M12 17v2.5",
    verwaltung: "M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16",
    personal: "M12 11.5A3.7 3.7 0 1 0 12 4a3.7 3.7 0 0 0 0 7.5zM5 20c.4-3.6 3-5.8 7-5.8s6.6 2.2 7 5.8",
    einmalig: "M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.8v3.7M15.5 3.8v3.7M11 13.5h1.5V17",
  };
  function bereichName(id) {
    for (var i = 0; i < BEREICHE.length; i++) if (BEREICHE[i].id === id) return t(BEREICHE[i].n, BEREICHE[i].l);
    return id;
  }
  function segButtons(boxId, optionen, aktiv, beiWahl) {
    var box = document.getElementById(boxId);
    box.innerHTML = "";
    optionen.forEach(function (o) {
      var b = el("button", { type: "button", class: "segbtn", "aria-pressed": o.wert === aktiv ? "true" : "false" }, esc(o.text));
      b.addEventListener("click", function () { beiWahl(o.wert); });
      box.appendChild(b);
    });
  }
  function zeigeMassnahmenSteuerung() {
    var box = document.getElementById("m-bereiche"), fokus = box.contains(document.activeElement) && document.activeElement.dataset.id;
    box.innerHTML = "";
    box.setAttribute("aria-label", t("Lebensbereich", "Bereich"));
    BEREICHE.forEach(function (b) {
      var liste = b.id === "alle" ? VW : VW.filter(function (m) { return m.bereich === b.id; });
      var c = el("button", { type: "button", class: "bereich", "data-id": b.id, "aria-pressed": mz.bereich === b.id ? "true" : "false" },
        "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"" + BEREICH_ZEICHEN[b.id] + "\"/></svg><span>" +
          esc(b.id === "alle" ? t("Alle Bereiche", "Alles") : t(b.n, b.l)) + "</span> <b>" + geld(summeVon(liste, mz.jahr)) + "</b>");
      c.addEventListener("click", function () { mz.bereich = b.id; mz.alle = false; zeigeMassnahmenSteuerung(); zeigeMassnahmen(); });
      box.appendChild(c);
      if (fokus === b.id) c.focus();
    });
  }
  function jahreKacheln(m) {
    return "<div class=\"m-jahre\">" + JAHRE.map(function (j) {
      var v = m.teur[j];
      return "<div>" + j + "<b>" + (v === null || v === undefined ? "–" : geld(v)) + "</b></div>";
    }).join("") + "</div>";
  }
  function details(m) {
    var hf = B.handlungsfelder[m.punkt];
    var dl = "<dl>";
    dl += "<dt>" + t("Originaltitel", "So steht es im Plan") + "</dt><dd>" + esc(m.art) + "</dd>";
    if (m.beschluss) {
      dl += "<dt>" + t("Beschluss", "Beschluss") + "</dt><dd>" +
        (m.vorlage_url ? extern(m.vorlage_url, esc(m.beschluss)) : esc(m.beschluss)) + "</dd>";
    }
    if (m.ab) dl += "<dt>" + t("Wirksam ab", "Ab wann") + "</dt><dd>" + esc(m.ab) + "</dd>";
    if (hf) dl += "<dt>" + t("Handlungsfeld", "Bereich im Plan") + "</dt><dd>" + m.punkt + " · " + esc(t(hf.name, hf.leicht)) + "</dd>";
    dl += "<dt>" + t("Betrag", "Betrag") + "</dt><dd>" + (m.geschaetzt ? t("geschätzt", "geschätzt") : t("berechnet", "berechnet")) + "</dd>";
    if (m.verantwortlich) dl += "<dt>" + t("Zuständig", "Zuständig") + "</dt><dd>" +
      esc(/^[IVX]+$/.test(m.verantwortlich) ? "Referat " + m.verantwortlich :
        m.verantwortlich === "BTM" ? "Beteiligungsmanagement" : "Amt " + m.verantwortlich) + "</dd>";
    dl += "</dl>";
    var orig = m.erlaeuterung ? "<p class=\"m-original\">" + t("Wortlaut der Tabelle: ", "Im Plan steht: ") +
      "„" + esc(m.erlaeuterung) + "“" + (m.wirkungsanalyse ? " " + esc(m.wirkungsanalyse) : "") + "</p>" : "";
    return "<p>" + esc(t(m.text || m.erlaeuterung, m.text_leicht || m.text || m.erlaeuterung)) + "</p>" +
      jahreKacheln(m) + orig + dl;
  }
  function zeigeMassnahmen() {
    var j = mz.jahr;
    var liste = VW.filter(function (m) { return mz.bereich === "alle" || m.bereich === mz.bereich; });
    liste = liste.slice().sort(function (a, b) { return wert(b, j) - wert(a, j) || a.nr.localeCompare(b.nr); });
    var mitBetrag = liste.filter(function (m) { return wert(m, j) > 0; }).length;
    var beschlossen = summeVon(liste.filter(function (m) { return m.status === "beschlossen"; }), j);
    document.getElementById("m-summe").innerHTML = !mitBetrag ?
      t("Aus diesem Bereich ist für " + j + " kein Betrag eingeplant.", "Hier spart die Stadt im Jahr " + j + " nichts.") : t(
      (mitBetrag === 1 ? "Eine Maßnahme soll " + j + " <strong>" : mitBetrag + " Maßnahmen sollen " + j + " zusammen <strong>") +
        geld(summeVon(liste, j)) + "</strong> bringen. " + (mitBetrag === 1 ? (beschlossen ? "Das ist beschlossen." : "Beschlossen ist das noch nicht.") :
          beschlossen ? "Davon sind " + geld(beschlossen) + " beschlossen." : "Beschlossen ist davon noch nichts."),
      "Das bringt im Jahr " + j + " etwa <strong>" + geld(summeVon(liste, j)) + "</strong>.");
    var gekuerzt = mz.bereich === "alle" && !mz.alle && liste.length > ANFANG;
    var mehr = document.getElementById("m-mehr");
    mehr.hidden = !(mz.bereich === "alle" && liste.length > ANFANG);
    mehr.textContent = gekuerzt ? t("Alle " + liste.length + " Maßnahmen zeigen", "Alle " + liste.length + " Ideen zeigen") :
      t("Nur die " + ANFANG + " größten zeigen", "Weniger zeigen");
    if (gekuerzt) liste = liste.slice(0, ANFANG);
    var ul = document.getElementById("m-liste");
    ul.innerHTML = "";
    liste.forEach(function (m) {
      var v = m.teur[j];
      var hatWert = v !== null && v !== undefined && v !== 0;
      var li = el("li", { class: "m-eintrag" + (hatWert ? "" : " ohne-wert") });
      var id = "m-det-" + m.nr;
      var knopf = el("button", { type: "button", class: "m-knopf", "aria-expanded": mz.offen[m.nr] ? "true" : "false", "aria-controls": id });
      knopf.appendChild(el("span", { class: "m-titel" }, esc(t(m.titel || m.art, m.titel_leicht || m.titel || m.art))));
      knopf.appendChild(el("span", { class: "m-wert" + (hatWert ? "" : " leer") }, hatWert ? geld(v) : (v === 0 ? "0 €" : t("kein Betrag", "kein Betrag"))));
      knopf.appendChild(el("span", { class: "m-meta " + (m.status || "") }, esc([STATUS[m.status] ? t(STATUS[m.status].n, STATUS[m.status].l) : "",
        m.geschaetzt ? t("Betrag geschätzt", "Betrag geschätzt") : ""].filter(Boolean).join(" · "))));
      var det = el("div", { class: "m-details", id: id }, details(m));
      if (m.nr === "001") det.appendChild(personalUnterliste(j));
      det.hidden = !mz.offen[m.nr];
      knopf.addEventListener("click", function () {
        mz.offen[m.nr] = !mz.offen[m.nr];
        det.hidden = !mz.offen[m.nr];
        knopf.setAttribute("aria-expanded", mz.offen[m.nr] ? "true" : "false");
      });
      li.appendChild(knopf);
      li.appendChild(det);
      ul.appendChild(li);
    });
    if (!liste.length) ul.appendChild(el("li", {}, t("Keine Maßnahmen in diesem Bereich.", "Hier gibt es keine Ideen.")));

    var v1 = M.vermoegenshaushalt[0];
    document.getElementById("m-fuss").innerHTML = t(
      "Beträge: Verbesserung des Verwaltungshaushalts gegenüber der Finanzplanung, laut Anlage 1. Maßnahmen ohne " +
        "Betrag sind noch nicht beziffert und werden erst angerechnet, wenn sie belastbar sind. Zusätzlich im " +
        "Vermögenshaushalt: " + esc(t(v1.titel, v1.titel_leicht)) + " mit " + geld(v1.teur["2026"]) + " (2026) bis " +
        geld(v1.teur["2028"]) + " (2028). Ein Tipp auf eine Maßnahme zeigt Wortlaut und Beschluss. Quelle: HSK, Anlage 1.",
      "Manche Ideen haben noch keinen Betrag. Die Stadt weiß noch nicht, wie viel sie bringen.");
  }
  function personalUnterliste(j) {
    var box = el("div");
    box.appendChild(el("p", {}, t(
      "<strong>Davon einzeln ausgewiesen</strong> (Anlage 1, Blatt 2, nachrichtlich, also schon in der Summe oben enthalten):",
      "<strong>Das sind Beispiele:</strong>")));
    var ul = el("ul", { class: "m-unterliste" });
    M.personal.forEach(function (p) {
      var v = p.teur[j];
      ul.appendChild(el("li", {},
        "<span>" + esc(t(p.titel || p.art, p.titel_leicht || p.titel)) + "<small>" + esc(t(p.text || "", p.text_leicht || "")) + "</small></span>" +
        "<span class=\"m-wert" + (v ? "" : " leer") + "\">" + (v ? geld(v) : "–") + "</span>"));
    });
    box.appendChild(ul);
    return box;
  }

  function personalHinweis() {
    return el("div", { class: "hinweis-kasten" }, t(
      "<strong>Weniger Stellen heißt auch weniger Leistung</strong>" +
        "<p>Hinter jeder Stelle stehen Aufgaben: Anträge bearbeiten, Bürgerinnen und Bürger beraten, Kinder betreuen, " +
        "Bauvorhaben prüfen, Grünanlagen pflegen. Fällt eine Stelle weg, verschwindet die Arbeit nicht von selbst. " +
        "Andere übernehmen sie zusätzlich, sie dauert länger, wird seltener gemacht oder ganz eingestellt.</p>" +
        "<p>Das zeigt schon der Maßnahmenkatalog: Das Seniorenbüro im Bürgerhaus stellt seine Beratung ein, beim Stadttheater " +
        "sind laut Tabelle „Einschränkungen des Theaterbetriebs möglich“. Für die geprüften Einrichtungen warnt das HSK, weitere " +
        "pauschale Kürzungen würden „zunehmend die Funktionsfähigkeit“ beeinträchtigen. Die Arbeitsfähigkeit der Verwaltung " +
        "soll über bessere Abläufe und Digitalisierung gesichert werden.</p>" +
        "<p>Wie gut das gelingt, entscheidet mit darüber, wie handlungsfähig die Stadt bleibt: bei Dienstleistungen für die " +
        "Bürgerschaft ebenso wie bei Genehmigungen, auf die Unternehmen und Bauherren warten.</p>",
      "<strong>Weniger Mitarbeiter heißt: weniger Hilfe</strong>" +
        "<p>Die Mitarbeiter der Stadt machen viel Arbeit für die Menschen. Zum Beispiel: Anträge bearbeiten. Oder beraten.</p>" +
        "<p>Gibt es weniger Mitarbeiter, bleibt Arbeit liegen. Oder sie dauert länger. Manches gibt es dann gar nicht mehr. " +
        "Im Bürger-Haus gibt es bald keine Beratung für ältere Menschen mehr.</p>" +
        "<p>Die Stadt will mit besseren Abläufen und mit Computern helfen.</p>"));
  }

  function zeigePersonal() {
    var panel = document.getElementById("personal-inhalt");
    panel.innerHTML = "";
    panel.appendChild(el("p", { class: "diagramm-lead" }, t(
      "Personal ist mit " + zahl(PERS.ansatz_2026_mio, 1) + " Mio. € (Plan 2026) der größte Ausgabenblock, den die Stadt " +
        "selbst steuern kann. Der Stadtrat hat im März 2026 einen Deckel beschlossen: höchstens " + PERS.deckel_2029_mio +
        " Mio. € im Jahr 2029. Für 2027 soll ein Steuerungsziel von " + PERS.ziel_2027_mio + " Mio. € gelten, obwohl der " +
        "rechnerische Bedarf bei " + PERS.bedarf_2027_mio + " Mio. € liegt. Dafür sollen im Schnitt mindestens " +
        PERS.abbau_vzae_pro_jahr + " Vollzeitstellen im Jahr wegfallen, über Fluktuation, nicht über Kündigungen.",
      "Die Stadt gibt viel Geld für ihre Mitarbeiter aus. 2026 sind es etwa " + zahl(PERS.ansatz_2026_mio, 0) +
        " Millionen Euro. Diese Kosten sollen langsamer steigen. Darum fallen jedes Jahr etwa " + PERS.abbau_vzae_pro_jahr +
        " Stellen weg. Niemand wird dafür gekündigt.")));
    panel.appendChild(personalHinweis());
    panel.appendChild(el("p", { class: "diagramm-titel" }, t("Wie stark die Personalkosten jährlich steigen", "So stark steigen die Kosten für Mitarbeiter")));
    panel.appendChild(legende([
      { farbe: "var(--aus-2)", text: t("Steigerung zum Vorjahr", "Steigerung") },
      { farbe: "var(--gedeckt)", text: t("Ziel 2027 laut HSK", "Ziel für 2027") },
    ]));
    var reihe = PERS.steigerung;
    var W = schmal() ? 340 : 640, H = 230, L = 36, R = 4, O = 18, U = 28;
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": t("Säulendiagramm Personalkostensteigerung", "Diagramm") });
    var maxP = 8;
    var y = function (p) { return O + (H - O - U) * (1 - p / maxP); };
    [0, 2, 4, 6, 8].forEach(function (p) {
      svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(p), y2: y(p), class: "gitter" }));
      svg.appendChild(svgText(L - 6, y(p) + 4, p + " %", "achse-text", "end"));
    });
    var slot = (W - L - R) / reihe.length;
    reihe.forEach(function (r, i) {
      var x = L + i * slot;
      var bw = r.ziel_prozent ? slot * .3 : slot * .55;
      var x0 = x + (slot - (r.ziel_prozent ? bw * 2 + 4 : bw)) / 2;
      var rect = svgEl("rect", { x: x0, y: y(r.prozent), width: bw, height: y(0) - y(r.prozent), fill: "var(--aus-2)",
        opacity: r.plan ? .65 : 1 }, [svgTitel(r.jahr + ": " + zahl(r.prozent, 1) + " %" + (r.plan ? t(" (Plan/Prognose)", " (Plan)") : ""))]);
      svg.appendChild(rect);
      svg.appendChild(svgText(x0 + bw / 2, y(r.prozent) - 5, zahl(r.prozent, 1), "wert-text", "middle"));
      if (r.ziel_prozent) {
        var xz = x0 + bw + 4;
        svg.appendChild(svgEl("rect", { x: xz, y: y(r.ziel_prozent), width: bw, height: y(0) - y(r.ziel_prozent), fill: "var(--gedeckt)" },
          [svgTitel(t("Ziel 2027: ", "Ziel 2027: ") + zahl(r.ziel_prozent, 1) + " %")]));
        svg.appendChild(svgText(xz + bw / 2, y(r.ziel_prozent) - 5, zahl(r.ziel_prozent, 1), "wert-text", "middle"));
      }
      svg.appendChild(svgText(x + slot / 2, H - 8, r.jahr + (r.plan ? "*" : ""), "achse-text", "middle"));
    });
    svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), class: "achse-linie" }));
    panel.appendChild(svg);
    panel.appendChild(el("p", { class: "diagramm-fuss" }, t(
      "* 2026 Prognose, 2027 rechnerischer Bedarf (" + PERS.bedarf_2027_mio + " Mio. €) und Ziel (" + PERS.ziel_2027_mio +
        " Mio. €). Schon 2026 wurde der Stellenplan pauschal um " + PERS.kuerzung_2026_prozent + " % gekürzt, das waren rund " +
        PERS.kuerzung_2026_vzae + " Vollzeitstellen. Quelle: HSK Seiten " + PERS._seite + "–" + PERS._seite_kuerzung + ".",
      "* Plan. Quelle: Spar-Plan der Stadt.")));
  }

  /* ---------------- Ausgabenstruktur ---------------- */
  var stapelAktiv = 0;
  function zeigeStapel() {
    var box = document.getElementById("stapel");
    box.innerHTML = "";
    box.setAttribute("aria-label", t("Ausgaben 2026 nach Gruppen", "Ausgaben 2026"));
    var farben = ["var(--aus-1)", "var(--aus-2)", "var(--aus-3)"];
    var fi = 0;
    var posten = AUS.posten.slice().sort(function (a, b) { return (b.beeinflussbar - a.beeinflussbar) || (b.teur - a.teur); });
    var beeinflussbar = 0;
    posten.forEach(function (p, i) {
      var anteil = p.teur / AUS.summe_teur;
      var zeigtText = anteil > (schmal() ? .2 : .1);
      /* Der zugaengliche Name beginnt mit dem sichtbaren Kurzwort, damit
         Sprachsteuerung ("Personal anklicken") den Knopf findet (WCAG 2.5.3). */
      var b = el("button", { type: "button", class: p.beeinflussbar ? (fi === 2 ? "hell" : "") : "fest", "aria-pressed": i === stapelAktiv ? "true" : "false",
        "aria-label": (zeigtText && p.kurz !== p.name ? p.kurz + " – " : "") + p.name + ": " + geld(p.teur) });
      b.style.width = anteil * 100 + "%";
      b.style.background = p.beeinflussbar ? farben[fi++] : (i % 2 ? "#e4dfd5" : "var(--aus-fest)");
      if (zeigtText) b.textContent = p.kurz;
      if (p.beeinflussbar) beeinflussbar += p.teur;
      b.addEventListener("click", function () { stapelAktiv = i; zeigeStapel(); });
      box.appendChild(b);
    });
    var akt = posten[stapelAktiv];
    document.getElementById("stapel-info").innerHTML = "<strong>" + esc(akt.name) + "</strong> (" +
      t("Gruppe ", "Gruppe ") + esc(akt.gr) + "): " + geld(akt.teur) + ", " + zahl(akt.teur / AUS.summe_teur * 100, 1) + " % · " +
      (akt.beeinflussbar ? t("grundsätzlich beeinflussbar", "hier kann die Stadt sparen") :
        t("kaum beeinflussbar", "hier kann die Stadt kaum sparen"));
    var kl = document.getElementById("klammer");
    kl.innerHTML = "";
    var d = el("div", {}, t("beeinflussbar: " + geld(beeinflussbar, 0) + " (" + zahl(beeinflussbar / AUS.summe_teur * 100) + " %)",
      "hier kann die Stadt sparen: " + geld(beeinflussbar, 0)));
    d.style.width = beeinflussbar / AUS.summe_teur * 100 + "%";
    kl.appendChild(d);
    document.getElementById("txt-stapel-fuss").innerHTML = t(
      "Ein Klick auf einen Abschnitt zeigt Name und Betrag. Um das Sparziel von durchschnittlich " + geld(-KZV.durchschnitt_kzv, 0) +
        " allein aus den drei beeinflussbaren Blöcken zu holen, müssten sie laut HSK um rund " +
        zahl(KZV.kuerzung_beeinflussbar_prozent, 0) + " % schrumpfen. Und auch darin stecken Pflichtaufgaben: Laut " +
        "Aufgabenerhebung der Verwaltung fließen rund " + AUS.anteil_pflichtaufgaben_prozent + " % ihrer Mittel in Pflichtaufgaben. " +
        "Quelle: HSK Seiten " + AUS._seite + "–" + AUS._seite_pflicht + ".",
      "Klicken Sie auf ein Stück. Dann sehen Sie, wofür das Geld ist. Die Stadt müsste bei den 3 Dingen sehr viel sparen. " +
        "Etwa jeden 6. Euro.");
  }

  /* ---------------- Rechner ---------------- */
  var I27 = JAHRE.indexOf("2027");
  var GST_PRO_PUNKT = ST.gewerbesteuer_plan_2026_teur / ST.gewerbesteuer_hebesatz;
  var GRST_PRO_PUNKT = ST.grundsteuer_b_aufkommen_teur / ST.grundsteuer_b_hebesatz;
  var VZAE_PRO_PROZENT = PERS.kuerzung_2026_vzae / PERS.kuerzung_2026_prozent;
  var BLOCK = {};
  AUS.posten.forEach(function (p) { BLOCK[p.kurz] = p.teur; });
  var rz = { personal: 0, sach: 0, zuschuss: 0, gst: ST.gewerbesteuer_hebesatz, grst: ST.grundsteuer_b_hebesatz, klinikum: false };
  var VERGLEICHE = [
    { suche: /^ÖPNV$/, n: "der Zuschuss für den Busverkehr", l: "das Geld für die Busse" },
    { suche: /^Stadttheater$/, n: "der Zuschuss für das Stadttheater", l: "das Geld für das Theater" },
    { suche: /Bäder und Eishallen/, n: "der Zuschuss für Bäder und Eishallen", l: "das Geld für die Bäder" },
    { suche: /^Sing- und Musikschule$/, n: "das Defizit der Musikschule", l: "das Geld für die Musik-Schule" },
    { suche: /^Stadtbücherei/, n: "das Defizit der Stadtbücherei", l: "das Geld für die Bücherei" },
  ].map(function (v) {
    var p = FW.posten.filter(function (x) { return v.suche.test(x.name); })[0];
    return p ? { n: v.n, l: v.l, teur: p.euro["2026"] / 1000 } : null;
  }).filter(Boolean);

  function regler(id, label, min, max, step, wert, unter, marken) {
    var r = el("div", { class: "regler" });
    r.appendChild(el("div", { class: "regler-kopf" },
      "<label for=\"r-" + id + "\">" + label + "</label><output id=\"r-" + id + "-out\" for=\"r-" + id + "\"></output>"));
    var inp = el("input", { type: "range", id: "r-" + id, min: min, max: max, step: step, value: wert });
    r.appendChild(inp);
    if (marken && marken.length) {
      var mk = el("div", { class: "regler-marken", "aria-hidden": "true" });
      marken.forEach(function (m) {
        var s = el("span", { class: m.seite || "rechts" }, esc(m.text));
        s.style.left = ((m.wert - min) / (max - min) * 100) + "%";
        mk.appendChild(s);
      });
      r.appendChild(mk);
    }
    r.appendChild(el("div", { class: "regler-unter", id: "r-" + id + "-unter" }, unter));
    return r;
  }
  function zeigeRechner() {
    var box = document.getElementById("regler");
    box.innerHTML = "";
    var ziel = el("div", { class: "regler" });
    ziel.appendChild(el("div", { class: "regler-kopf" }, "<span>" + t("Welche Lücke schließen?", "Welche Lücke?") + "</span>"));
    var seg = el("div", { class: "segmentiert", id: "r-ziel", role: "group", style: "margin-top:.35rem" });
    ziel.appendChild(seg);
    var zi = klinikumHinweis("info-klinikum-2");
    zi.style.margin = ".5rem 0 0";
    ziel.appendChild(zi);
    box.appendChild(ziel);
    box.appendChild(regler("personal", t("Personal kürzen", "Weniger Mitarbeiter"), 0, 10, 0.5, rz.personal,
      t("von " + geld(BLOCK.Personal, 0) + " (Plan 2026)", "von " + mio(BLOCK.Personal, 0) + " Millionen Euro")));
    box.appendChild(regler("sach", t("Sachkosten kürzen", "Weniger Sachen kaufen"), 0, 25, 1, rz.sach,
      t("von " + geld(BLOCK.Sachkosten, 0) + ": Energie, Mieten, Material, Software, Unterhalt", "zum Beispiel Strom, Material, Computer")));
    box.appendChild(regler("zuschuss", t("Zuschüsse kürzen", "Weniger Zuschüsse"), 0, 25, 1, rz.zuschuss,
      t("von " + geld(BLOCK["Zuschüsse"], 0) + ": an Vereine, Träger, Verbände und städtische Unternehmen",
        "Geld für Vereine und andere")));
    box.appendChild(regler("gst", t("Gewerbesteuer-Hebesatz", "Gewerbe-Steuer"), ST.gewerbesteuer_hebesatz, 480, 1, rz.gst,
      t("heute " + ST.gewerbesteuer_hebesatz + " Punkte; ein Punkt bringt rund " + geld(GST_PRO_PUNKT) + ", wenn die Betriebe gleich viel verdienen",
        "Diese Steuer zahlen Firmen. Heute: " + ST.gewerbesteuer_hebesatz + " Punkte."),
      [{ wert: ST.gewerbesteuer_abgelehnt, seite: "links", text: t(ST.gewerbesteuer_abgelehnt + " abgelehnt", String(ST.gewerbesteuer_abgelehnt)) },
        { wert: ST.gewerbesteuer_durchschnitt, seite: "rechts", text: t("Ø Vergleichsstädte " + ST.gewerbesteuer_durchschnitt, "Durchschnitt") }]));
    box.appendChild(regler("grst", t("Grundsteuer-B-Hebesatz", "Grund-Steuer"), ST.grundsteuer_b_hebesatz, 800, 10, rz.grst,
      t("seit 2026 " + ST.grundsteuer_b_hebesatz + " Punkte (vorher " + ST.grundsteuer_b_vorher + "); ein Punkt bringt rund " + geld(GRST_PRO_PUNKT),
        "Diese Steuer zahlen Haus-Besitzer. Und oft auch Mieter.")));
    box.appendChild(el("div", { class: "ergebnis-mini", id: "ergebnis-mini", "aria-hidden": "true" }));
    ["personal", "sach", "zuschuss", "gst", "grst"].forEach(function (k) {
      document.getElementById("r-" + k).addEventListener("input", function (ev) {
        rz[k] = parseFloat(ev.target.value);
        rechne();
      });
    });
    segButtons("r-ziel", [
      { wert: false, text: t("offen 2027: " + geld(-KZV.differenz_gesamt[I27], 0), "2027: " + geld(-KZV.differenz_gesamt[I27], 0)) },
      { wert: true, text: t("ohne Klinikum: " + geld(-KZV.differenz_bereinigt[I27], 0), "ohne Klinikum") },
    ], rz.klinikum, function (w) { rz.klinikum = w; zeigeRechner(); });

    document.getElementById("vorbehalt").innerHTML = t(
      "<strong>Was der Rechner nicht weiß</strong><ul>" +
        "<li>Pflichtaufgaben, Tarifverträge und laufende Verträge lassen sich nicht beliebig kürzen.</li>" +
        "<li>Stellen fallen meist erst weg, wenn jemand geht. Ein Prozent Personal entspricht rund " + zahl(VZAE_PRO_PROZENT) +
        " Vollzeitstellen (Maßstab: 2026 waren 3 % rund 76 Stellen). Mit den Stellen fallen Leistungen weg: Beratung, " +
        "Bearbeitung, Betreuung. Was das für Bürgerinnen, Bürger und Betriebe bedeutet, kann der Rechner nicht abbilden.</li>" +
        "<li>Höhere Steuersätze ändern das Verhalten. Eine Gewerbesteuer von 420 Punkten hat der Stadtrat im " +
        ST.gewerbesteuer_abgelehnt_wann + " mit Blick auf den Wirtschaftsstandort abgelehnt. Für staatliche Hilfen erwartet " +
        "der Freistaat dagegen Hebesätze mindestens auf dem Durchschnitt vergleichbarer Städte.</li>" +
        "<li>Folgen für staatliche Zuweisungen und Umlagen sind nicht eingerechnet.</li>" +
        "<li>Wer heute bei Unterhalt oder Sanierung spart, zahlt später oft mehr. Das HSK verlangt dafür ausdrücklich " +
        "einen „Zukunftsfähigkeitscheck“.</li></ul>",
      "<strong>Wichtig</strong><ul><li>Das ist nur eine grobe Rechnung.</li>" +
        "<li>Viele Ausgaben muss die Stadt machen. Das steht im Gesetz.</li>" +
        "<li>Höhere Steuern können Firmen vertreiben.</li></ul>");
    rechne();
  }
  function rechne() {
    var teile = {
      personal: BLOCK.Personal * rz.personal / 100,
      sach: BLOCK.Sachkosten * rz.sach / 100,
      zuschuss: BLOCK["Zuschüsse"] * rz.zuschuss / 100,
      gst: (rz.gst - ST.gewerbesteuer_hebesatz) * GST_PRO_PUNKT,
      grst: (rz.grst - ST.grundsteuer_b_hebesatz) * GRST_PRO_PUNKT,
    };
    function out(k, text) { document.getElementById("r-" + k + "-out").textContent = text; }
    out("personal", (rz.personal ? "−" + zahl(rz.personal, 1) + " %" : "0 %") + (teile.personal ? " · " + geld(teile.personal) : ""));
    out("sach", (rz.sach ? "−" + rz.sach + " %" : "0 %") + (teile.sach ? " · " + geld(teile.sach) : ""));
    out("zuschuss", (rz.zuschuss ? "−" + rz.zuschuss + " %" : "0 %") + (teile.zuschuss ? " · " + geld(teile.zuschuss) : ""));
    out("gst", rz.gst + t(" Punkte", " Punkte") + (teile.gst ? " · +" + geld(teile.gst) : ""));
    out("grst", rz.grst + t(" Punkte", " Punkte") + (teile.grst ? " · +" + geld(teile.grst) : ""));
    var summe = teile.personal + teile.sach + teile.zuschuss + teile.gst + teile.grst;
    var ziel = rz.klinikum ? -KZV.differenz_bereinigt[I27] : -KZV.differenz_gesamt[I27];
    var anteil = Math.min(1, summe / ziel);
    var e = document.getElementById("ergebnis");
    document.getElementById("ergebnis-mini").innerHTML = "<b>" + (summe > 0 ? geld(summe) : "0 €") + "</b> " +
      t("von " + geld(ziel), "von " + geld(ziel)) + " · " + (anteil >= 1 ? t("geschafft", "geschafft") : zahl(anteil * 100) + " %");
    var folgen = [];
    if (rz.personal) folgen.push(t("rund " + zahl(rz.personal * VZAE_PRO_PROZENT) + " Vollzeitstellen weniger, deren Aufgaben " +
        "wegfallen, länger dauern oder auf andere verteilt werden",
      "etwa " + zahl(rz.personal * VZAE_PRO_PROZENT) + " Stellen weniger. Manche Arbeit bleibt dann liegen."));
    if (rz.gst > ST.gewerbesteuer_hebesatz) folgen.push(t("Gewerbesteuer " + (rz.gst > ST.gewerbesteuer_durchschnitt ? "über" :
      rz.gst === ST.gewerbesteuer_durchschnitt ? "auf" : "unter") + " dem Durchschnitt vergleichbarer Städte (" + ST.gewerbesteuer_durchschnitt + ")",
      "Firmen zahlen mehr Steuern"));
    if (rz.grst > ST.grundsteuer_b_hebesatz) folgen.push(t("Grundsteuer B " + (rz.grst - ST.grundsteuer_b_durchschnitt) +
      " Punkte über dem Durchschnitt (" + ST.grundsteuer_b_durchschnitt + ")", "Wohnen wird teurer"));
    if (summe > 0 && VERGLEICHE.length) {
      var v = VERGLEICHE.filter(function (x) { return x.teur <= summe; })[0] || VERGLEICHE[VERGLEICHE.length - 1];
      var faktor = summe / v.teur;
      var mal = faktor >= 1.05 ? zahl(faktor, 1) + "-mal so viel wie " : "etwa so viel wie ";
      if (faktor >= 0.9) folgen.push(t(mal + v.n + " 2026 (" + geld(v.teur) + ")", mal + v.l));
    }
    e.innerHTML =
      "<div class=\"ergebnis-zahl\">" + (summe > 0 ? geld(summe) : "0 €") + "</div>" +
      "<div class=\"ergebnis-ziel\">" + t("von " + geld(ziel) + " offener Lücke 2027", "von " + geld(ziel)) + "</div>" +
      "<div class=\"fortschritt\" role=\"img\" aria-label=\"" + zahl(anteil * 100) + " %\"><span class=\"" + (anteil >= 1 ? "voll" : "") +
        "\" style=\"width:" + (anteil * 100) + "%\"></span></div>" +
      "<p style=\"margin:.4rem 0 0;font-size:.85rem\">" + (anteil >= 1 ? t("Lücke rechnerisch geschlossen.", "Geschafft!") :
        t("Es fehlen noch " + geld(ziel - summe) + ".", "Es fehlen noch " + geld(ziel - summe) + ".")) + "</p>" +
      (folgen.length ? "<ul>" + folgen.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") +
      "<button type=\"button\" class=\"btn-klein\" id=\"r-reset\">" + t("Zurücksetzen", "Neu anfangen") + "</button>";
    document.getElementById("r-reset").addEventListener("click", function () {
      rz.personal = 0; rz.sach = 0; rz.zuschuss = 0; rz.gst = ST.gewerbesteuer_hebesatz; rz.grst = ST.grundsteuer_b_hebesatz;
      zeigeRechner();
    });
  }

  /* ---------------- Freiwillige Leistungen ---------------- */
  var fw = { suche: "", offen: {} };
  function markiere(text, suche) {
    if (!suche) return esc(text);
    var i = text.toLowerCase().indexOf(suche.toLowerCase());
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + suche.length)) + "</mark>" + esc(text.slice(i + suche.length));
  }
  function zeigeFreiwillig() {
    var such = fw.suche.trim();
    var posten = FW.posten.filter(function (p) {
      return !such || p.name.toLowerCase().indexOf(such.toLowerCase()) >= 0 ||
        (D.einzelplaene[p.einzelplan] || "").toLowerCase().indexOf(such.toLowerCase()) >= 0;
    });
    var gruppen = {};
    posten.forEach(function (p) { (gruppen[p.einzelplan] = gruppen[p.einzelplan] || []).push(p); });
    var reihen = Object.keys(gruppen).map(function (ep) {
      var s = gruppen[ep].reduce(function (a, p) { return a + p.euro["2026"]; }, 0);
      return { ep: ep, summe: s, posten: gruppen[ep].sort(function (a, b) { return b.euro["2026"] - a.euro["2026"]; }) };
    }).sort(function (a, b) { return b.summe - a.summe; });
    var gesamt = posten.reduce(function (a, p) { return a + p.euro["2026"]; }, 0);
    document.getElementById("fw-summe").innerHTML = such
      ? t(posten.length + " Treffer, zusammen <strong>" + geld(gesamt / 1000) + "</strong> im Plan 2026",
        posten.length + " Treffer. Zusammen <strong>" + geld(gesamt / 1000) + "</strong>.")
      : t(FW.posten.length + " Posten, zusammen <strong>" + geld(gesamt / 1000) + "</strong> im Plan 2026",
        "Zusammen <strong>" + geld(gesamt / 1000) + "</strong> im Jahr 2026.");
    var max = Math.max.apply(null, reihen.map(function (r) { return r.summe; }).concat([1]));
    var maxPosten = Math.max.apply(null, FW.posten.map(function (p) { return p.euro["2026"]; }));
    var box = document.getElementById("fw-liste");
    box.innerHTML = "";
    if (!reihen.length) { box.appendChild(el("p", {}, t("Keine Treffer.", "Nichts gefunden."))); }
    reihen.forEach(function (r) {
      var g = el("div", { class: "fw-gruppe" });
      var offen = !!such || !!fw.offen[r.ep];
      var id = "fw-g-" + r.ep;
      var kopf = el("button", { type: "button", class: "fw-kopf", "aria-expanded": offen ? "true" : "false", "aria-controls": id });
      kopf.innerHTML = "<span class=\"fw-name\">" + markiere(D.einzelplaene[r.ep], such) + " <small>(" + r.posten.length + ")</small></span>" +
        "<span class=\"m-bar\" aria-hidden=\"true\"><span style=\"width:" + (r.summe / max * 100) + "%;background:var(--aus-2)\"></span></span>" +
        "<span class=\"m-wert\">" + geld(r.summe / 1000) + "</span><span class=\"fw-pfeil\" aria-hidden=\"true\">▾</span>";
      kopf.addEventListener("click", function () { fw.offen[r.ep] = !offen; zeigeFreiwillig(); });
      g.appendChild(kopf);
      var ul = el("ul", { class: "fw-posten", id: id });
      ul.hidden = !offen;
      r.posten.forEach(function (p) {
        var v = p.euro["2026"], alt = p.euro["2023"];
        var trend = alt > 0 && v > 0 ? (v >= alt ? "+" : "−") + zahl(Math.abs(v / alt - 1) * 100) + " % " + t("seit 2023", "seit 2023") : "";
        ul.appendChild(el("li", {},
          "<span>" + markiere(p.name, such) + (trend ? "<span class=\"fw-trend\">" + trend + "</span>" : "") + "</span>" +
          "<span class=\"m-bar\" aria-hidden=\"true\"><span style=\"width:" + (Math.max(0, v) / maxPosten * 100) + "%\"></span></span>" +
          "<span class=\"m-wert\">" + (Math.abs(v) >= 1e6 ? geld(v / 1000) : zahl(v) + " €") + "</span>"));
      });
      g.appendChild(ul);
      box.appendChild(g);
    });
    var s = B.freiwillige_summen;
    document.getElementById("fw-fuss").innerHTML = t(
      "<strong>Wichtig:</strong> Diese Summe ist kein Sparpotenzial. Sie enthält Personalkosten und interne Verrechnungen, " +
        "die nicht automatisch wegfallen, wenn eine Leistung wegfällt. „Freiwillig“ heißt laut HSK auch nicht „verzichtbar“: " +
        "Selbst der Busverkehr ist rechtlich eine freiwillige Aufgabe. Negative Werte entstehen, wenn Einnahmen oder " +
        "Verrechnungen die Kosten übersteigen. Im Vermögenshaushalt kommen für 2026 weitere " + geld(s.vermoegenshaushalt_teur[3]) +
        " hinzu. Quelle: HSK Anlage 5 und Seite " + s._seite + "; Bereiche nach Gliederung des Haushalts.",
      "<strong>Wichtig:</strong> Man kann dieses Geld nicht einfach sparen. Auch Busse sind freiwillig. " +
        "Trotzdem braucht die Stadt sie.");
  }

  /* ---------------- Schulden ---------------- */
  var MQ = window.matchMedia("(max-width: 640px)");
  function schmal() { return MQ.matches; }
  function kumuliert(sz) {
    var stand = sz.start_stand, out = [];
    sz.neu.forEach(function (n) { stand += n; out.push(stand / 1e6); });
    return out;
  }
  function zeigeSchulden() {
    var S = B.schulden;
    var trend = kumuliert(S.szenarien.trend), kons = kumuliert(S.szenarien.konsolidierung);
    var jahre = ["2025"].concat(S.szenarien.trend.jahre);
    var start = S.szenarien.trend.start_stand / 1e6;
    trend.unshift(start); kons.unshift(start);
    var leg = document.getElementById("sch-legende");
    leg.innerHTML = "";
    leg.appendChild(legende([
      { farbe: "var(--trend)", text: t("Trend: alle angemeldeten Investitionen", "Wenn die Stadt alles baut") },
      { farbe: "var(--konsol)", text: t("Nur laufende, gebundene Projekte", "Wenn die Stadt nur Begonnenes fertig baut") },
    ]));
    var eng = schmal(), W = eng ? 350 : 680, H = 300, L = eng ? 30 : 46, R = eng ? 58 : 70, O = 16, U = 28;
    var max = 900;
    var x = function (i) { return L + i * (W - L - R) / (jahre.length - 1); };
    var y = function (v) { return O + (H - O - U) * (1 - v / max); };
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img",
      "aria-label": t("Liniendiagramm: Schulden bis 2036 in zwei Szenarien, " + zahl(trend[trend.length - 1]) + " oder " +
        zahl(kons[kons.length - 1]) + " Mio. €", "Diagramm: Schulden bis 2036") });
    [0, 200, 400, 600, 800].forEach(function (v) {
      svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "gitter" }));
      svg.appendChild(svgText(L - 6, y(v) + 4, zahl(v), "achse-text", "end"));
    });
    jahre.forEach(function (j, i) {
      if (eng ? i === 0 || jahre[i] === "2029" || i === jahre.length - 1 : i % 2 === 0 || i === jahre.length - 1) svg.appendChild(svgText(x(i), H - 8, j.replace("2025", t("heute", "jetzt")), "achse-text", "middle"));
    });
    svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), class: "achse-linie" }));
    // Finanzplanung 2029 als Referenzpunkt
    var i29 = jahre.indexOf("2029");
    var fp = B.kredite_finanzplanung.schuldenstand_2029_mio;
    svg.appendChild(svgEl("circle", { cx: x(i29), cy: y(fp), r: 4.5, fill: "var(--card)", stroke: "var(--soll)", "stroke-width": 2 },
      [svgTitel(t("Finanzplanung zum Haushalt 2026: ", "Plan: ") + zahl(fp, 1) + " Mio. € im Jahr 2029")]));
    // Unter dem Punkt, zwischen den beiden Kurven: rechts daneben laeuft die Trendlinie.
    if (eng) svg.appendChild(svgText(x(i29) - 8, y(fp) - 8, t("Finanzplan: ", "Plan: ") + zahl(fp, 0), "ref-text", "end"));
    else svg.appendChild(svgText(x(i29) + 6, y(fp) + 46, t("Finanzplan 2029: ", "Plan 2029: ") + zahl(fp, 0), "ref-text"));
    if (!eng) svg.appendChild(svgEl("line", { x1: x(i29), y1: y(fp) + 5, x2: x(i29) + 4, y2: y(fp) + 34, class: "ref-linie" }));
    function linie(werte, farbe, label) {
      var d = werte.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
      var flaeche = d + " L" + x(werte.length - 1) + " " + y(0) + " L" + x(0) + " " + y(0) + " Z";
      svg.appendChild(svgEl("path", { d: flaeche, fill: farbe, opacity: .08 }));
      svg.appendChild(svgEl("path", { d: d, fill: "none", stroke: farbe, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      werte.forEach(function (v, i) {
        svg.appendChild(svgEl("circle", { cx: x(i), cy: y(v), r: 3.2, fill: farbe },
          [svgTitel(label + " " + jahre[i] + ": " + zahl(v) + " Mio. €")]));
      });
      svg.appendChild(svgText(x(werte.length - 1) + 8, y(werte[werte.length - 1]) + 4, zahl(werte[werte.length - 1]) + " Mio.", "wert-text"));
    }
    linie(trend, "var(--trend)", t("Trend", "Alles bauen"));
    linie(kons, "var(--konsol)", t("Konsolidierung", "Nur Begonnenes"));
    var box = document.getElementById("sch-diagramm");
    box.innerHTML = "";
    box.appendChild(svg);
    document.getElementById("sch-fuss").innerHTML = t(
      "Summe der Kreditaufnahmen ab dem Bestand im September 2026, wie im HSK dargestellt; Tilgungen sind nicht abgezogen. " +
        "Beide Kurven sind Szenarien aus den Anmeldungen zum Haushalt 2027, keine Beschlüsse. Beim Trend rechnet das HSK " +
        "mit durchschnittlich " + zahl(S.trend_zinsen_mio, 1) + " Mio. € Zinsen und " + zahl(S.trend_tilgung_mio, 1) +
        " Mio. € Tilgung im Jahr (4 % Zins). Für " + S.zinsbindung_betrag_mio + " Mio. € der bisherigen Kredite endet die " +
        "Zinsbindung " + S.zinsbindung_ende + ". Quelle: HSK Seiten " + S._seite + "–" + S.szenarien.konsolidierung._seite + ".",
      "Die orange Linie: Die Stadt baut alles, was geplant ist. Dann hat sie 2036 etwa " + zahl(trend[trend.length - 1]) +
        " Millionen Euro Schulden. Die blaue Linie: Die Stadt baut nur fertig, was schon begonnen ist. " +
        "Dann sind es etwa " + zahl(kons[kons.length - 1]) + " Millionen Euro.");
  }

  var kz = { betrag: 10, zins: 4 };
  function zeigeKredit() {
    var F = B.schulden.faustregel;
    var inp = document.getElementById("kredit-betrag");
    inp.value = kz.betrag;
    segButtons("kredit-zins", [3, 4, 5].map(function (z) { return { wert: z, text: z + " %" }; }), kz.zins,
      function (w) { kz.zins = w; zeigeKredit(); });
    var r = kz.zins / 100, n = F.laufzeit_jahre;
    var rate = kz.betrag * r / (1 - Math.pow(1 + r, -n));
    var zinsen = rate * n - kz.betrag;
    document.getElementById("kredit-betrag-out").textContent = zahl(kz.betrag) + " Mio. €";
    document.getElementById("kredit-ergebnis").innerHTML = t(
      "<p>Jedes Jahr, 30 Jahre lang:</p><div class=\"ergebnis-zahl\">" + zahl(rate, 2) + " Mio. €</div>" +
        "<p>Insgesamt zahlt die Stadt " + zahl(rate * n, 1) + " Mio. € zurück, davon " + zahl(zinsen, 1) + " Mio. € Zinsen.</p>",
      "<p>Das kostet jedes Jahr:</p><div class=\"ergebnis-zahl\">" + zahl(rate, 2) + " Mio. €</div>" +
        "<p>30 Jahre lang. Davon sind " + zahl(zinsen, 1) + " Millionen Euro Zinsen.</p>");
    document.getElementById("kredit-fuss").innerHTML = t(
      "Gleichbleibende Jahresrate (Annuität). Das HSK nennt als Faustregel: " + F.kredit_mio + " Mio. € bei " + F.zins_prozent +
        " % und " + F.laufzeit_jahre + " Jahren kosten rund " + zahl(F.schuldendienst_mio, 2) + " Mio. € im Jahr (Seite " + F._seite +
        "); der kleine Unterschied zur Rechnung hier liegt am Rechenweg. Zum Vergleich: Für Kassenkredite, die kurzfristig " +
        "Zahlungslücken überbrücken, stieg der Zins 2026 von " + zahl(B.schulden.kassenkredit_zins_von, 2) + " auf " +
        zahl(B.schulden.kassenkredit_zins_bis, 2) + " %.",
      "Das ist eine Beispiel-Rechnung.");
  }

  function zeigeEinordnung() {
    var S = B.schulden;
    var trend = S.szenarien.trend.stand_2036 / 1e6, kons = S.szenarien.konsolidierung.stand_2036 / 1e6;
    document.getElementById("einordnung-inhalt").innerHTML = t(
      "<h4>Was Kredite kosten</h4>" +
      "<p>Zinsen und Tilgung zahlt die Stadt aus dem laufenden Haushalt, in dem schon heute Geld fehlt. Steigen die Zinsen, " +
        "wird es teurer; das HSK rechnet deshalb Szenarien mit 3 und 5 % durch. Für " + S.zinsbindung_betrag_mio + " Mio. € der " +
        "bisherigen Kredite endet die Zinsbindung " + S.zinsbindung_ende + ", dann muss neu verhandelt werden. Das HSK empfiehlt " +
        "deshalb lange und ausgewogene Zinsbindungen und eine Begrenzung zusätzlicher Kredite (Seite 50).</p>" +
      "<h4>Was Kredite ermöglichen</h4>" +
      "<p>Nach der Gemeindeordnung darf eine Stadt Kredite nur für Investitionen aufnehmen, also für Schulen, Straßen oder " +
        "Gebäude, und nur, wenn sie Zins und Tilgung dauerhaft tragen kann (Art. 71). Solche Anlagen werden Jahrzehnte genutzt; " +
        "über einen Kredit verteilen sich die Kosten auf die Jahre der Nutzung.</p>" +
      "<p>Auch Nicht-Investieren hat Kosten. Laut HSK wäre für den Erhalt der städtischen Gebäude inzwischen ein Mehrfaches " +
        "dessen nötig, was im Haushalt steht (Seite 44). Jede Sparmaßnahme muss deshalb einen „Zukunftsfähigkeitscheck“ " +
        "bestehen: Sie darf notwendige Investitionen nicht nur in die Zukunft verschieben und dadurch verteuern (Seiten 61–62).</p>" +
      "<h4>Nicht jede Schuld belastet den Haushalt gleich</h4>" +
      "<p>Das HSK unterscheidet bei den städtischen Unternehmen zwischen <em>rentierlichen</em> und <em>nicht rentierlichen</em> " +
        "Schulden. Rentierlich heißt: Zins und Tilgung werden aus eigenen Einnahmen bezahlt, etwa aus Gebühren für Wasser und " +
        "Abwasser, aus dem Energieverkauf oder aus Mieten der Wohnungsbaugesellschaft. Nicht rentierlich, also vom städtischen " +
        "Haushalt zu tragen, sind laut HSK rund " + S.beteiligungen_nicht_rentierlich_mio + " Mio. €, vor allem bei Bädern und " +
        "Busverkehr (Seite 42).</p>" +
      "<h4>Wie das HSK die Kredite steuern will</h4>" +
      "<ul class=\"liste-schlicht\">" +
        "<li>Vor jeder Investition sind Notwendigkeit, Folgekosten und die Wirtschaftlichkeit über den ganzen Lebenszyklus " +
        "darzustellen; billiger bauen darf nicht zu deutlich höheren Betriebskosten führen (Seiten 11, 26).</li>" +
        "<li>Zins und Tilgung, die aus einem Kredit folgen, werden bei jeder Investitionsentscheidung als eigenes Kriterium " +
        "offen ausgewiesen (Seite 52).</li>" +
        "<li>Förderdarlehen und Förderprogramme werden vorrangig genutzt, soweit sie wirtschaftlich vorteilhaft sind (Seite 53).</li>" +
        "<li>Erlöse aus Grundstücks- und Gebäudeverkäufen senken vollständig die nötigen Kredite (Seite 45).</li>" +
        "<li>Die Investitionsplanung reicht künftig zehn Jahre voraus, und eine Finanzierungsstrategie legt Laufzeiten, " +
        "Zinsbindungen und Refinanzierung fest. Das soll Planungssicherheit schaffen (Seiten 47, 53).</li>" +
      "</ul>" +
      "<p>Den Abstand zwischen den beiden Szenarien, " + zahl(kons) + " oder " + zahl(trend) + " Mio. € Schulden im Jahr 2036, " +
        "beschreibt das HSK selbst als „erheblichen politischen Steuerungs- und Priorisierungsbedarf“ (Seite 11). Welche " +
        "Projekte die Stadt umsetzt, entscheidet der Stadtrat.</p>",
      "<p>Geliehenes Geld kostet Zinsen. Und die Stadt muss es zurückzahlen. Das Geld fehlt dann für andere Dinge.</p>" +
      "<p>Die Stadt darf sich nur Geld leihen, um etwas zu bauen. Zum Beispiel eine Schule. Eine Schule hält viele Jahre. " +
        "So wird sie über viele Jahre bezahlt.</p>" +
      "<p>Wenn die Stadt nichts repariert, wird es später teurer. Auch das steht im Spar-Plan.</p>" +
      "<p>Manche Schulden bezahlen die Firmen der Stadt selbst. Zum Beispiel mit dem Geld für Wasser. " +
        "Andere Schulden muss die Stadt bezahlen. Zum Beispiel für die Bäder und die Busse.</p>" +
      "<p>Die Stadt will genau prüfen: Was kostet ein Bau in vielen Jahren? Sie will Förder-Geld nutzen. " +
        "Und sie plant 10 Jahre im Voraus.</p>" +
      "<p>Was gebaut wird, entscheidet der Stadt-Rat.</p>");
  }

  /* ---------------- Bisher + Weiter + Quellen ---------------- */
  function zeigeBisher() {
    var ul = document.getElementById("bisher-liste");
    ul.innerHTML = "";
    B.bisher.pakete.forEach(function (p) {
      ul.appendChild(el("li", {}, "<b>" + esc(p.name) + "</b><small>" + esc(p.wann) + "</small><br>" + esc(t(p.text, p.text_leicht))));
    });
  }
  function zeigeWeiter() {
    var sr = B.beratung[1];
    document.getElementById("weiter-inhalt").innerHTML = t(
      "<ul class=\"liste-schlicht\">" +
        "<li><strong>" + datumDe(sr.datum) + ":</strong> " + (heute() <= sr.datum ?
          "Der Stadtrat entscheidet in öffentlicher Sitzung über das HSK. Danach legt die Stadt es " +
          "der Regierung von Oberbayern vor. Erst wenn die Regierung überzeugt ist, kann sie einen " +
          "Haushalt mit Krediten wieder genehmigen." :
          "Der Stadtrat hat das HSK beschlossen, die Stadt hat es der Regierung von Oberbayern vorgelegt. Die Regierung " +
          "hat am 17.11.2026 geantwortet: Weitere Kredite genehmigt sie nur, wenn die Stadt zeigt, wie und bis wann sie " +
          "wieder dauerhaft leistungsfähig wird. Am 10.12.2026 standen deshalb Obergrenzen für 2027 und eine verschärfte " +
          "Aufgabenkritik auf der Tagesordnung des Stadtrats (siehe Zeitleiste).") +
        "</li>" +
        "<li><strong>Fortschreibung:</strong> Der Text des HSK wird mindestens mit jedem neuen Haushalt aktualisiert, der " +
        "Maßnahmenkatalog auch zwischendurch. Das Sparziel wird jedes Jahr an die neue Finanzplanung angepasst.</li>" +
        "<li><strong>Kontrolle in drei Stufen:</strong> beschlossenes Potenzial, Maßnahme in Umsetzung, tatsächlich erreichte " +
        "Wirkung im Haushalt. Weicht etwas ab, muss die zuständige Stelle erklären, warum, und wie sie gegensteuert. " +
        "Unsichere Einsparungen zählen erst, wenn sie belastbar beziffert sind.</li>" +
        "<li><strong>Neue Ausgaben:</strong> Neue oder ausgeweitete freiwillige Leistungen und neue dauerhafte Verpflichtungen " +
        "brauchen eine nachvollziehbare Begründung und eine gesicherte Finanzierung. Mehreinnahmen schaffen keinen neuen " +
        "Spielraum, sie bleiben Konsolidierungsgewinne.</li></ul>" +
        "<p>Stadtratssitzungen sind öffentlich. Wie Sie Fragen stellen, Ihren Bezirksausschuss ansprechen oder Anliegen in den " +
        "Stadtrat bringen können, steht auf der Seite <a href=\"beteiligen.html\">Beteiligen</a>. Wie der Haushalt insgesamt " +
        "aufgebaut ist, zeigt die Seite <a href=\"haushalt.html\">Der Haushalt</a>.</p>",
      "<ul class=\"liste-schlicht\">" +
        (heute() <= sr.datum ?
          "<li>Am " + datumDe(sr.datum) + " entscheidet der Stadt-Rat. Jeder darf zuschauen.</li>" :
          "<li>Am " + datumDe(sr.datum) + " hat der Stadt-Rat den Plan beschlossen.</li>") +
        (heute() <= sr.datum ? "<li>Die Regierung von Ober-Bayern bekommt den Plan.</li>" :
          "<li>Die Regierung von Ober-Bayern hat den Plan bekommen. Sie will noch mehr wissen: Wann hat die Stadt wieder genug Geld?</li>") +
        "<li>Jedes Jahr prüft die Stadt: Hat das Sparen geklappt?</li></ul>" +
        "<p>Sie wollen mitreden? Auf der Seite <a href=\"beteiligen.html\">Beteiligen</a> steht, wie das geht.</p>");
  }
  function zeigeQuellen() {
    var box = document.getElementById("quellen-block");
    box.innerHTML = "<p><strong>" + t("Quellen", "Woher die Zahlen kommen") + "</strong></p>";
    var ul = el("ul");
    [
      [t("Beschlussvorlage " + Q.vorlage_nr + " im Ratsinfoportal", "Das Papier im Rats-Info-Portal"), Q.vorlage],
      [t("Haushaltssicherungskonzept, Stand " + B.stand + " (PDF, 71 Seiten)", "Der Spar-Plan (PDF)"), Q.konzept_pdf],
      [t("Anlagen in der überarbeiteten Fassung vom 20.10.2026: Maßnahmenkatalog, Prüfmaßnahmen, freiwillige Leistungen (PDF, 19 Seiten)", "Die Listen zum Plan (PDF)"), Q.anlagen_pdf],
      [t("Folien der Kämmerei zur Stadtratssitzung (PDF, 13 Seiten)", "Die Folien zum Plan (PDF)"), Q.praesentation_pdf],
    ].forEach(function (q) { ul.appendChild(el("li", {}, extern(q[1], esc(q[0])))); });
    box.appendChild(ul);
    box.appendChild(el("p", { style: "margin-top:.75rem" }, t(
      "Die Tabellen der Anlagen liest <code>scraper/hsk_lesen.py</code> maschinell aus und prüft sie gegen die gedruckten " +
        "Summenzeilen. Dabei fiel ein Fehler in der Quelle auf: Im Blatt „Personalkosten, 2 %-Ziel“ fehlen in der gedruckten " +
        "Summe 2027 die 87,7 TEUR der Zeile 001.7. Die Zahlen aus dem Konzepttext stehen mit Seitenangabe in " +
        "<code>data/hsk_bericht.json</code>. Stand der Daten: " + esc(D.erzeugt_am) + ".",
      "Alle Zahlen sind nach-gerechnet. Stand: " + esc(D.erzeugt_am) + ".")));
  }

  /* ---------------- Alles zusammen ---------------- */
  function texteAnwenden() {
    document.documentElement.lang = "de";
    Object.keys(TEXTE).forEach(function (k) {
      var e = document.getElementById("txt-" + k);
      if (e) e.innerHTML = t(TEXTE[k].n, TEXTE[k].l);
    });
    document.getElementById("fw-suche").placeholder = t("Suchen, z. B. Museum, Sport, Zuschuss …", "Suchen, zum Beispiel: Sport");
    zeigeStatus();
    zeigeAntwort();
    zeigeKurz();
    zeigeKennzahlen();
    zeigeWasIst();
    zeigeZeitleiste();
    zeigeLuecke();
    zeigeMassnahmenSteuerung();
    zeigeMassnahmen();
    zeigePersonal();
    zeigeStapel();
    zeigeRechner();
    zeigeFreiwillig();
    zeigeSchulden();
    zeigeKredit();
    zeigeEinordnung();
    zeigeBisher();
    zeigeWeiter();
    zeigeQuellen();
  }

  document.getElementById("schalter-klinikum").addEventListener("change", function (ev) {
    zustand.ohneKlinikum = ev.target.checked; zeigeLuecke();
  });
  document.getElementById("schalter-dauerhaft").addEventListener("change", function (ev) {
    zustand.nurDauerhaft = ev.target.checked; zeigeLuecke();
  });
  document.getElementById("m-mehr").addEventListener("click", function () {
    mz.alle = !mz.alle; zeigeMassnahmen();
    if (!mz.alle) document.getElementById("massnahmen").scrollIntoView();
  });
  MQ.addEventListener("change", function () { zeigeSchulden(); zeigePersonal(); zeigeStapel(); });
  var suchTimer;
  document.getElementById("fw-suche").addEventListener("input", function (ev) {
    clearTimeout(suchTimer);
    suchTimer = setTimeout(function () { fw.suche = ev.target.value; zeigeFreiwillig(); }, 120);
  });
  document.getElementById("kredit-betrag").addEventListener("input", function (ev) {
    kz.betrag = parseInt(ev.target.value, 10); zeigeKredit();
  });

  /* ---------------- Einfache-Sprache-Umschalter ---------------- */
  texteAnwenden();
  var btnLeicht = document.getElementById("btn-leicht");
  btnLeicht.setAttribute("aria-pressed", leicht ? "true" : "false");
  btnLeicht.addEventListener("click", function () {
    leicht = !leicht;
    btnLeicht.setAttribute("aria-pressed", leicht ? "true" : "false");
    try { localStorage.setItem(LS_KEY_LEICHT, leicht ? "1" : "0"); } catch (err) { /* Storage kann gesperrt sein */ }
    texteAnwenden();
  });
})();
