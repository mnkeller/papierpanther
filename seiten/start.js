/* Startseite. Vier Abschnitte, von der eigenen Frage zum Rathaus:
   1. Suche ueber dem Stadtbild   2. Fragen mit direkter Antwort
   3. Kurz erklaert               4. Letzte Sitzung und Termine
   Daten: data/portal.js (scraper/portal_bauen.py) und data/titelseite.js
   (scraper/titelseite_bauen.py, Auswahl in data/titelseite.json). */
(function () {
  'use strict';
  var PP = window.PP, D = window.PORTAL_DATEN, T = window.TITELSEITE, P = window.PP_PORTAL, H = window.PP_HILFEN;
  if (!PP || !D || !T) return;
  var L = PP.L, el = PP.el, link = PP.link;

  var DANK = 'https://igorschwarzmann.com/meinbezirk/toolkit/';
  PP.texte({
    'disclaimer-text': [
      '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Zusammenfassungen entstehen mit KI-Unterstützung und können Fehler enthalten. Verbindlich ist das verlinkte Original. <a href="#transparenz">Mehr dazu</a>',
      '<strong>Diese Seite ist nicht von der Stadt.</strong> Ein Computer schreibt die Texte. Dabei können Fehler passieren. Das Original ist immer verlinkt. <a href="#transparenz">Mehr dazu</a>'],
    'start-h1': ['Was Ingolstadt entscheidet und was das für Sie bedeutet', 'Das passiert in Ingolstadt. Einfach erklärt.'],
    'start-unter': [
      'Beratungen aus Stadtrat und Bezirksausschüssen, Pläne und Zahlen der Stadt, in normaler Sprache und mit Link zum Original.',
      'Was macht der Stadt-Rat? Was ist in Ihrer Straße geplant? Hier können Sie es nachlesen.'],
    'start-label': ['Straße, Thema oder Stichwort', 'Straße oder Thema'],
    'antworten-h2': ['Direkt zur Antwort', 'Schnelle Antworten'],
    'faeden-h2': ['Kurz erklärt', 'Einfach erklärt'],
    'faeden-mehr': ['Alle Themen', 'Alle Themen'],
    'faeden-p': ['Ein Thema, ein Diagramm und wenige Schritte, die aufeinander aufbauen.', 'Schritt für Schritt. Mit einem Bild.'],
    'rat-h2': ['Gerade im Rathaus', 'Das war im Stadt-Rat'],
    'rat-mehr': ['Zum Rathaus', 'Mehr aus dem Rat-Haus'],
    'termine-h3': ['Nächste Sitzungen', 'Die nächsten Treffen'],
    'footer-h2': ['Woher die Inhalte kommen', 'Woher die Texte kommen'],
    'footer-p1': [
      'Die Beratungen stammen aus dem öffentlichen Ratsinfoportal der Stadt Ingolstadt. Ein Programm liest sie regelmäßig aus, fasst sie mit KI-Unterstützung zusammen und ordnet sie nach Ort und Lebenslage. Die Quellen der Themenseiten stehen auf der jeweiligen Seite.',
      'Die Texte kommen aus dem Rats-Info-Portal der Stadt Ingolstadt. Das darf jede und jeder lesen. Ein Computer-Programm liest diese Texte. Dann schreibt es kurze Texte daraus.'],
    'footer-p2': [
      '<strong>Ich sehe nur einen Teil davon durch.</strong> Die Themenseiten und diese Startseite habe ich durchgesehen, die Einträge in der <a href="beratungen.html">Liste aller Beratungen</a> entstehen automatisch. Bei jedem Eintrag ist die Quelle verlinkt. Hinweise auf Fehler nehme ich gern über das <a href="impressum.html">Impressum</a> entgegen.',
      '<strong>Ich lese nur einen Teil der Texte durch. Darum können Fehler drin sein.</strong> Bei jedem Text gibt es einen Link zum Original. Haben Sie einen Fehler gefunden? Schreiben Sie mir. Die Adresse steht im <a href="impressum.html">Impressum</a>.'],
    'footer-dank': [
      'PapierPanther folgt der Idee von <a href="' + DANK + '" rel="noopener noreferrer" target="_blank">MeinBezirk<span class="sr-only"> (öffnet in neuem Tab)</span></a>, einem Toolkit von Igor Schwarzmann für kommunale Transparenz.',
      'Der PapierPanther nutzt eine Idee von <a href="' + DANK + '" rel="noopener noreferrer" target="_blank">MeinBezirk<span class="sr-only"> (öffnet in neuem Tab)</span></a>.']
  });

  /* ---------------- 1. Suche und Stadtbild ---------------- */
  function zurAdresse(v) { PP.adresseUebergeben(v); location.href = 'ort.html'; }
  function zurSuche(q) { location.href = 'suche.html#q=' + encodeURIComponent(q); }   // hinter #, damit die Eingabe nicht im Protokoll des Servers landet
  PP.suchfeld({
    form: document.getElementById('such'),
    vorladen: function () { PP.ladeAdressen().catch(function () {}); PP.ladeIndex().catch(function () {}); },
    quellen: function (q) {
      return Promise.all([PP.ladeAdressen(), PP.ladeIndex()]).then(function (r) {
        var v = PP.sucheSeiten(q).slice(0, 3).map(function (s) {
          return { art: L('Thema', 'Thema'), text: L(s.n, s.l), href: s.faden ? s.href.replace('.html', '-faden.html') : s.href };
        });
        PP.filtere(r[1].orte.filter(function (o) { return o.art !== 's'; }), q).slice(0, 2).forEach(function (o) { v.push({ art: 'Ort', text: o.name, href: 'ort.html#ort=' + encodeURIComponent(o.name) }); });
        r[0].vorschlaege(q).slice(0, 4).forEach(function (a) { v.push({ art: L('Adresse', 'Straße'), text: a.text, tun: function () { zurAdresse(a); } }); });
        var n = PP.filtere(r[1].eintraege, q).length;
        if (n) v.push({ art: 'Beratung', text: n + " Treffer in den Beratungen", href: 'suche.html#q=' + encodeURIComponent(q) });
        return v;
      });
    },
    absenden: function (q) {
      /* Strasse mit Hausnummer: gleich zur Karte. Alles andere: Trefferliste. */
      PP.ladeAdressen().then(function (a) {
        var v = /\d/.test(q) ? a.vorschlaege(q).filter(function (x) { return x.mitNummer; })[0] : null;
        if (v) zurAdresse(v); else zurSuche(q);
      }).catch(function () { zurSuche(q); });
    }
  });

  var bezirk = PP.gemerkterBezirk();
  if (!T.bezirke[bezirk]) bezirk = '';
  PP.stadtbild(document.getElementById('stadtbild'), { bezirk: bezirk.split('-')[0] });
  PP.zeichne(function () {
    var p = document.getElementById('stadt-text');
    p.textContent = L('Jedes Licht ist ein Ort, über den beraten wurde: ' + H.zahl(D.zahlen.orte) + ' Straßen, Plätze und Gebäude. ',
      'Jedes Licht ist ein Ort. Über diesen Ort wurde gesprochen. ');
    p.appendChild(el('b', null, L('Karte öffnen', 'Zur Karte')));
    var box = document.getElementById('mein-bezirk');
    box.textContent = '';
    if (!bezirk) return;
    var t = [T.bezirke[bezirk].termin, T.bezirke[bezirk].versammlung].filter(PP.kommend)[0];
    box.appendChild(link('ort.html#bezirk=' + bezirk.split('-')[0], L('Ihr Bezirk ', 'Ihr Stadt-Bezirk ') + PP.bezirkName(bezirk) +
      (t ? L(', nächster Termin am ', ', nächstes Treffen am ') + PP.datumLang(t.datum) : '')));
  });

  /* ---------------- 2. Fragen mit direkter Antwort ---------------- */
  var ANTWORTEN = [
    ['miete.html#rechner', 'Ist meine Miete zu hoch?', 'Mit dem Mietspiegel nachrechnen', 'Ist meine Miete zu hoch?', 'Hier ausrechnen'],
    ['waerme.html#adresse-abschnitt', 'Kommt Fernwärme in meine Straße?', 'Im Wärmeplan nachsehen', 'Bekomme ich Fern-Wärme?', 'Im Wärme-Plan nachsehen'],
    ['ort.html#ebene=plaene', 'Was wird in meiner Nähe gebaut?', 'Bebauungspläne und Baustellen auf der Karte', 'Was wird bei mir gebaut?', 'Auf der Karte ansehen'],
    ['wege.html', 'Was erreiche ich zu Fuß?', 'Apotheke, Arzt, Bus und Supermarkt in 15 Minuten', 'Was ist zu Fuß in der Nähe?', 'Zum Beispiel Arzt und Super-Markt'],
    ['ort.html', 'Was ist in meinem Bezirk los?', 'Termine und Themen Ihres Bezirksausschusses', 'Was ist in meinem Stadt-Teil los?', 'Termine und Themen'],
    ['beteiligen.html', 'Wo melde ich ein Schlagloch?', 'Mängelmelder und Ansprechpersonen', 'Auf der Straße ist etwas kaputt?', 'Hier können Sie es melden']
  ];
  PP.zeichne(function () {
    var ul = document.getElementById('antworten');
    ul.textContent = '';
    ANTWORTEN.forEach(function (a) {
      var li = el('li'), l = link(a[0]), s = el('span');
      s.appendChild(el('b', null, L(a[1], a[3])));
      s.appendChild(el('span', null, L(a[2], a[4])));
      l.appendChild(s);
      l.appendChild(H.svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [H.svgEl('path', { d: 'M9 5l7 7-7 7' })]));
      li.appendChild(l); ul.appendChild(li);
    });
  });

  /* ---------------- 3. Kurz erklaert ---------------- */
  PP.zeichne(function () {
    var ul = document.getElementById('faeden');
    ul.textContent = '';
    /* Reihum aus jedem Bereich, damit beim Wischen gleich die Breite sichtbar wird */
    var je = Object.keys(P.BEREICHE).map(function (b) { return P.SEITEN.filter(function (s) { return s.bereich === b && s.faden; }); });
    for (var i = 0; je.some(function (l) { return l[i]; }); i++) je.forEach(function (l) { if (l[i]) ul.appendChild(PP.fadenKarte(l[i])); });
  });

  /* ---------------- 4. Rathaus ---------------- */
  PP.zeichne(function () {
    var box = document.getElementById('rat-themen'), g = T.geschichten[0];
    box.textContent = '';
    var a = link('rathaus.html#geschichte-0', null, 'auf-macher');
    a.appendChild(el('h3', null, L(g.titel, g.titel_leicht)));
    a.appendChild(el('p', null, L(g.text, g.text_leicht)));
    box.appendChild(a);
    var ul = el('ul', 'zeilen');
    T.geschichten.slice(1).forEach(function (x, i) {
      var li = el('li'), z = link('rathaus.html#geschichte-' + (i + 1), null, 'zeile');
      z.appendChild(el('b', null, L(x.titel, x.titel_leicht)));
      li.appendChild(z); ul.appendChild(li);
    });
    box.appendChild(ul);
    var tb = document.getElementById('termine'), kommt = D.termine.filter(PP.kommend).slice(0, 3);
    tb.textContent = '';
    kommt.forEach(function (t) { tb.appendChild(PP.terminZeile(t, t.name)); });
    if (!kommt.length) tb.appendChild(el('p', null, L('Zurzeit ist kein Termin veröffentlicht.', 'Zurzeit gibt es keinen Termin.')));
  });
})();
