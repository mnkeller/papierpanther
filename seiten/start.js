/* Startseite als Titelseite (Dezember 2026).

   Vier Fragen, vier Abschnitte:
   1. Was ist gerade los?      Titelgeschichten der letzten Sitzung
   2. Was betrifft mich?       Ihr Viertel: Adresse oder Bezirk waehlen
   3. Worum geht es ueberhaupt? Die grossen Fragen (Kurz-erklaert-Seiten)
   4. Was kommt, wo finde ich alles? Naechste Sitzungen, Suche im Archiv

   Daten: data/titelseite.js (scraper/titelseite_bauen.py, Auswahl in
   data/titelseite.json), data/themen.js, data/bezirke.js. Die ganze
   feed.js laedt nur beratungen.html. */
(function () {
  'use strict';
  var H = window.PP_HILFEN, el = H.el;
  var T = window.TITELSEITE;
  if (!T) return;

  var LS_LEICHT = 'papierpanther-leichte-sprache';
  var LS_BEZIRK = 'papierpanther-mein-bezirk';
  var leicht = false;
  try { leicht = localStorage.getItem(LS_LEICHT) === '1'; } catch (err) { /* Storage kann gesperrt sein */ }

  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var TAGE_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  function dat(iso) { return new Date(iso + 'T12:00:00'); }
  function lang(iso) { var d = dat(iso); return TAGE_LANG[d.getDay()] + ', ' + d.getDate() + '. ' + MONATE[d.getMonth()] + ' ' + d.getFullYear(); }
  function ohneTag(iso) { var d = dat(iso); return d.getDate() + '. ' + MONATE[d.getMonth()] + ' ' + d.getFullYear(); }
  function kurz(iso) { return TAGE[dat(iso).getDay()] + ' ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.'; }
  function deutsch(iso) { return iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4); }
  function monatJahr(jm) { return MONATE[+jm.slice(5, 7) - 1] + ' ' + jm.slice(0, 4); }
  function zahl(n) { return n.toLocaleString('de-DE'); }
  function L(n, l) { return leicht ? l : n; }

  function neuerTab(a, url) {
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    a.appendChild(el('span', 'sr-only', ' (öffnet in neuem Tab)'));
    return a;
  }

  /* Ein Beratungspunkt zum Aufklappen: Titel, Zusammenfassung, Original */
  function punktLi(p, mitStand) {
    var li = el('li', 'punkt');
    var d = el('details');
    d.appendChild(el('summary', null, (leicht && p.titel_leicht) || p.titel));
    var text = (leicht && p.text_leicht) || p.text;
    if (text) d.appendChild(el('p', null, text));
    if (p.url) d.appendChild(neuerTab(el('a', null, L('Original ansehen ↗', 'Original-Text ansehen ↗')), p.url));
    li.appendChild(d);
    var meta = mitStand && !leicht ? p.stand : deutsch(p.datum) + ' · ' + p.gremium;
    li.appendChild(el('span', 'meta', meta));
    return li;
  }

  /* ---------------- 1. Titelgeschichten ---------------- */
  var THEMEN = {};
  (window.THEMEN_DATEN || []).forEach(function (t) { THEMEN[t.href.replace('.html', '')] = t; });

  function baueTitel() {
    var s = T.sitzung;
    var kick = document.getElementById('titel-kicker');
    kick.textContent = '';
    kick.appendChild(el('b', null, leicht ? 'Stadt-Rat' : s.gremium));
    kick.appendChild(document.createTextNode(leicht ? ' am ' + ohneTag(s.datum) : ' · ' + lang(s.datum)));
    document.getElementById('titel-stand').textContent = L('Daten vom ', 'Stand: ') + deutsch(T.stand);
    document.getElementById('titel-h1').textContent = leicht ? T.titel_leicht : T.titel;
    var unter = document.getElementById('titel-unter');
    unter.textContent = '';
    if (leicht) {
      unter.textContent = 'Es gab ' + s.themen + ' Themen. Hier sind ' + T.geschichten.length + ' wichtige Themen.';
    } else {
      unter.appendChild(el('strong', null, s.themen + ' Themen'));
      unter.appendChild(document.createTextNode(' standen auf der Tagesordnung. Hier die ' +
        ['', 'eine', 'zwei', 'drei', 'vier', 'fünf'][T.geschichten.length] + ', die viele Menschen in Ingolstadt betreffen.'));
    }

    var box = document.getElementById('geschichten');
    box.textContent = '';
    T.geschichten.forEach(function (g, i) {
      var a = el('article', 'geschichte' + (i === 0 ? ' gross' : ''));
      a.setAttribute('aria-labelledby', 'geschichte-' + i);
      var h = el('h2', null, leicht ? g.titel_leicht : g.titel);
      h.id = 'geschichte-' + i;
      a.appendChild(h);
      a.appendChild(el('p', null, leicht ? g.text_leicht : g.text));
      if (g.zahlen && g.zahlen.length) {
        var z = el('div', 'kennzahlen');
        g.zahlen.forEach(function (p) {
          var d = el('div');
          d.appendChild(el('b', null, p[0]));
          d.appendChild(document.createTextNode(leicht ? p[2] : p[1]));
          z.appendChild(d);
        });
        a.appendChild(z);
      }
      var liste = el('ul', 'punkte');
      liste.id = 'punkte-' + i;
      liste.hidden = true;
      g.punkte.forEach(function (p) { liste.appendChild(punktLi(p, true)); });
      var zeile = el('div', 'mehr-zeile');
      var n = g.punkte.length;
      var knopf = el('button', 'text-knopf', n === 1
        ? L('Der Punkt im Einzelnen', 'Mehr lesen')
        : L('Die ' + n + ' Punkte im Einzelnen', 'Die ' + n + ' Themen dazu'));
      knopf.type = 'button';
      knopf.setAttribute('aria-expanded', 'false');
      knopf.setAttribute('aria-controls', liste.id);
      knopf.addEventListener('click', function () {
        var auf = liste.hidden;
        liste.hidden = !auf;
        knopf.setAttribute('aria-expanded', auf ? 'true' : 'false');
      });
      zeile.appendChild(knopf);
      var th = THEMEN[g.faden];
      if (th) {
        var f = el('a', null, (leicht ? th.titel_l + ': einfach erklärt' : th.titel + ', kurz erklärt') + ' →');
        f.href = g.faden + '-faden.html';
        zeile.appendChild(f);
      }
      a.appendChild(zeile);
      a.appendChild(liste);
      box.appendChild(a);
    });

    /* Ehrlich sagen, warum hier noch kein Ergebnis steht, statt alte
       Beschluesse als "zuletzt entschieden" auszugeben. */
    var hw = document.getElementById('ergebnis-hinweis');
    hw.textContent = '';
    if (s.protokoll_da) {
      hw.appendChild(el('b', null, L('Das Protokoll dieser Sitzung ist erschienen.', 'Das Protokoll ist da.')));
      hw.appendChild(document.createTextNode(L(' Wie abgestimmt wurde, steht bei den einzelnen Punkten.', ' Bei jedem Thema steht, was entschieden wurde.')));
    } else if (leicht) {
      hw.appendChild(el('b', null, 'Was entschieden wurde, steht im Protokoll. '));
      hw.appendChild(document.createTextNode('Das Protokoll kommt erst nach einigen Wochen. Dann steht das Ergebnis auch hier.'));
    } else {
      hw.appendChild(el('b', null, 'Wie abgestimmt wurde, steht erst im Protokoll. '));
      hw.appendChild(document.createTextNode('Die Stadt veröffentlicht es meist vier bis acht Wochen nach der Sitzung' +
        (T.letztes_protokoll ? '; das jüngste stammt von einer Sitzung am ' + deutsch(T.letztes_protokoll) : '') +
        '. Sobald es erscheint, steht das Ergebnis auch hier.'));
    }
  }

  /* ---------------- 2. Ihr Viertel ---------------- */
  var BEZ = Object.keys(T.bezirke);
  var ROEM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  var liste = document.getElementById('bez-liste');
  var karte = document.getElementById('bez-karte');
  var ergebnis = document.getElementById('viertel-ergebnis');
  var gewaehlt = null, gewaehltAdresse = null;
  var FEATS = (window.BEZIRKE && window.BEZIRKE.features) || [];

  function bezirkName(b) { return b.replace('-', ' ').replace('/', ' / '); }
  function bezirkVon(f) {
    var nr = ROEM[parseInt(f.properties.beznr, 10)];
    return BEZ.filter(function (b) { return b.split('-')[0] === nr; })[0] || null;
  }
  function ringe(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }

  function bezirkAusPunkt(lon, lat) {
    function drin(ring) {
      var c = false;
      for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
        if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    }
    for (var f = 0; f < FEATS.length; f++) {
      var polys = ringe(FEATS[f].geometry);
      for (var p = 0; p < polys.length; p++) if (drin(polys[p][0])) return bezirkVon(FEATS[f]);
    }
    return null;
  }

  /* Kleine Stadtkarte der zwoelf Bezirke (data/bezirke.js, WGS84).
     Nur zum Anklicken mit der Maus; Tastatur und Vorlesen nutzen die Liste
     daneben, darum aria-hidden. */
  function baueKarte() {
    if (!FEATS.length) { karte.parentNode.hidden = true; return; }
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    FEATS.forEach(function (f) {
      ringe(f.geometry).forEach(function (poly) {
        poly[0].forEach(function (c) {
          minX = Math.min(minX, c[0]); maxX = Math.max(maxX, c[0]);
          minY = Math.min(minY, c[1]); maxY = Math.max(maxY, c[1]);
        });
      });
    });
    var kx = Math.cos((minY + maxY) / 2 * Math.PI / 180);
    var B = 520, s = B / ((maxX - minX) * kx), Hh = (maxY - minY) * s;
    function xy(c) { return [((c[0] - minX) * kx * s).toFixed(1), ((maxY - c[1]) * s).toFixed(1)]; }
    karte.setAttribute('viewBox', '0 0 ' + B + ' ' + Hh.toFixed(0));
    var NS = 'http://www.w3.org/2000/svg';
    FEATS.forEach(function (f) {
      var b = bezirkVon(f);
      if (!b) return;
      var d = '', sx = 0, sy = 0, n = 0;
      ringe(f.geometry).forEach(function (poly) {
        poly.forEach(function (ring) {
          d += 'M' + ring.map(function (c) { return xy(c).join(','); }).join('L') + 'Z';
        });
        poly[0].forEach(function (c) { var q = xy(c); sx += +q[0]; sy += +q[1]; n++; });
      });
      var pfad = document.createElementNS(NS, 'path');
      pfad.setAttribute('d', d);
      pfad.dataset.bezirk = b;
      pfad.addEventListener('click', function () { waehleBezirk(b); });
      karte.appendChild(pfad);
      var t = document.createElementNS(NS, 'text');
      t.setAttribute('x', (sx / n).toFixed(1)); t.setAttribute('y', (sy / n).toFixed(1));
      t.dataset.bezirk = b;
      t.textContent = b.split('-')[0];
      karte.appendChild(t);
    });
  }

  function waehleBezirk(b) {
    gewaehltAdresse = null;
    document.getElementById('adresse').value = '';
    zeigeViertel(b);
  }

  function baueListe() {
    liste.textContent = '';
    BEZ.forEach(function (b) {
      var nr = b.split('-')[0];
      var li = el('li'), k = el('button');
      k.type = 'button';
      k.appendChild(el('b', null, nr));
      k.appendChild(document.createTextNode(b.slice(nr.length + 1).replace('/', ' / ')));
      k.setAttribute('aria-pressed', b === gewaehlt ? 'true' : 'false');
      k.addEventListener('click', function () { waehleBezirk(b); });
      li.appendChild(k); liste.appendChild(li);
    });
  }

  function markiere(b) {
    [].forEach.call(liste.querySelectorAll('button'), function (k, i) { k.setAttribute('aria-pressed', BEZ[i] === b ? 'true' : 'false'); });
    [].forEach.call(karte.querySelectorAll('[data-bezirk]'), function (x) { x.classList.toggle('an', x.dataset.bezirk === b); });
  }

  function terminZeile(t, text) {
    var k = el('div', 'termin');
    var tag = el('div', 'tag');
    tag.appendChild(el('b', null, String(dat(t.datum).getDate())));
    tag.appendChild(el('span', null, MONATE[dat(t.datum).getMonth()].slice(0, 3) + '., ' + TAGE[dat(t.datum).getDay()]));
    k.appendChild(tag);
    var r = el('div');
    var wann = [t.zeit, t.ort.split(',')[0]].filter(Boolean).join(', ');
    r.appendChild(el('p', null, text + (wann ? ' ' + wann + '.' : '')));
    if (t.url) r.appendChild(neuerTab(el('a', null, L('Tagesordnung ansehen ↗', 'Die Themen ansehen ↗')), t.url));
    k.appendChild(r);
    return k;
  }

  function zeigeViertel(b, fokus) {
    gewaehlt = b;
    markiere(b);
    try { localStorage.setItem(LS_BEZIRK, b); } catch (err) { /* egal */ }
    var info = T.bezirke[b];
    var nr = b.split('-')[0], name = b.slice(nr.length + 1);

    ergebnis.textContent = '';
    var links = el('div');
    links.appendChild(el('h3', null, gewaehltAdresse
      ? gewaehltAdresse + L(' liegt im Bezirk ', ' liegt im Stadt-Bezirk ') + bezirkName(b)
      : L('Bezirk ', 'Stadt-Bezirk ') + bezirkName(b)));
    links.appendChild(el('p', 'zwischen', L('Termine', 'Termine')));
    if (info.termin) {
      links.appendChild(terminZeile(info.termin, L(
        'Ihr Bezirksausschuss tagt öffentlich, Sie dürfen zuhören.',
        'Ihr Bezirks-Ausschuss trifft sich. Sie dürfen zuhören.')));
    } else {
      var p = el('p', 'klein', L('Der nächste Termin Ihres Bezirksausschusses steht noch nicht fest. ',
        'Der nächste Termin vom Bezirks-Ausschuss steht noch nicht fest. '));
      var a = el('a', null, L('Wer dort für Sie sitzt', 'Wer ist im Bezirks-Ausschuss?'));
      a.href = 'beteiligen.html';
      p.appendChild(a);
      links.appendChild(p);
    }
    if (info.versammlung) {
      links.appendChild(terminZeile(info.versammlung, L(
        'Bürgerversammlung für Ihren Bezirk: Hier können Sie sich selbst zu Wort melden.',
        'Bürger-Versammlung für Ihren Stadt-Teil. Dort dürfen Sie selbst etwas sagen.')));
    }
    var zl = el('div', 'zuletzt');
    zl.appendChild(el('p', 'zwischen', L('Zuletzt in Ihrem Bezirk', 'Das war zuletzt Thema')));
    var ul = el('ul', 'punkte');
    info.neueste.forEach(function (pk) { ul.appendChild(punktLi(pk, false)); });
    zl.appendChild(ul);
    var alle = el('a', 'alle-link', 'Alle Themen aus ' + name + ' →');
    alle.href = 'beratungen.html?bezirk=' + nr;
    zl.appendChild(alle);
    links.appendChild(zl);
    ergebnis.appendChild(links);

    var rechts = el('div');
    rechts.appendChild(el('p', 'zwischen', L('Mehr für Ihre Adresse', 'Mehr für Ihr Zuhause')));
    var w = el('ul', 'werkzeuge');
    [
      ['waerme.html', L('Wärmeplan', 'Wärme-Plan'), L('Fernwärme, Wärmepumpe oder eigene Lösung: was für Ihre Straße vorgesehen ist', 'Wie heizt Ihr Haus in Zukunft?')],
      ['wege.html', L('Ihre 15 Minuten', 'Ihre 15 Minuten'), L('Was Sie zu Fuß erreichen: Apotheke, Arzt, Bus, Supermarkt', 'Was ist zu Fuß in der Nähe?')],
      ['miete.html', L('Miete prüfen', 'Miete prüfen'), L('Mietspiegel-Rechner und Mietpreisbremse', 'Wie viel Miete ist üblich?')],
      ['beteiligen.html', L('Mitreden', 'Mitmachen'), L('Wer im Bezirksausschuss für Sie sitzt und wie Sie Anliegen loswerden', 'Wer ist für Sie da? Wie können Sie mitreden?')]
    ].forEach(function (p) {
      var li = el('li'), a = el('a');
      a.href = p[0];
      a.appendChild(el('b', null, p[1] + ' →'));
      a.appendChild(el('span', null, p[2]));
      li.appendChild(a); w.appendChild(li);
    });
    rechts.appendChild(w);
    ergebnis.appendChild(rechts);
    ergebnis.hidden = false;
    if (fokus) ergebnis.focus();
  }

  /* Adresssuche: Strassenliste (rund 300 KB) erst laden, wenn jemand ins Feld geht.
     Die Adresse bleibt im Browser; gemerkt wird nur der Bezirk. */
  var feld = document.getElementById('adresse'), vl = document.getElementById('vorschlaege');
  var fehler = document.getElementById('such-fehler');
  var suche = null, aktuell = [];
  function lade() {
    return H.ladeSkript('data/wege-adressen.js').then(function () {
      if (!suche && window.WEGE_ADRESSEN) suche = H.adressSuche(window.WEGE_ADRESSEN);
    });
  }
  function nimm(v) {
    feld.value = v.text;
    vl.hidden = true; vl.textContent = ''; aktuell = [];
    var b = bezirkAusPunkt(v.lon, v.lat);
    if (!b) {
      fehler.textContent = L('Diese Adresse liegt in keinem Ingolstädter Stadtbezirk.', 'Diese Adresse ist nicht in Ingolstadt.');
      fehler.hidden = false;
      return;
    }
    fehler.hidden = true;
    gewaehltAdresse = v.text;
    zeigeViertel(b, true);
  }
  feld.addEventListener('focus', function () { lade().catch(function () { /* Suche bleibt leer */ }); });
  feld.addEventListener('input', function () {
    fehler.hidden = true;
    if (!feld.value.trim()) { vl.hidden = true; vl.textContent = ''; aktuell = []; return; }
    lade().then(function () {
      aktuell = suche ? suche.vorschlaege(feld.value) : [];
      vl.textContent = '';
      aktuell.forEach(function (v) {
        var li = el('li'), b = el('button', null, v.text);
        b.type = 'button';
        b.addEventListener('click', function () { nimm(v); });
        li.appendChild(b); vl.appendChild(li);
      });
      vl.hidden = !aktuell.length;
    }).catch(function () { vl.hidden = true; });
  });
  feld.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && aktuell.length) { e.preventDefault(); nimm(aktuell[0]); }
    else if (e.key === 'ArrowDown' && !vl.hidden) { e.preventDefault(); vl.querySelector('button').focus(); }
    else if (e.key === 'Escape') { vl.hidden = true; }
  });
  vl.addEventListener('keydown', function (e) {
    var knoepfe = [].slice.call(vl.querySelectorAll('button')), i = knoepfe.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i < knoepfe.length - 1) { e.preventDefault(); knoepfe[i + 1].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? knoepfe[i - 1] : feld).focus(); }
    else if (e.key === 'Escape') { vl.hidden = true; feld.focus(); }
  });
  document.querySelector('.such-reihe').addEventListener('focusout', function (e) {
    if (!e.relatedTarget || !this.contains(e.relatedTarget)) setTimeout(function () { vl.hidden = true; }, 150);
  });

  /* ---------------- 3. Die grossen Fragen ---------------- */
  var FRAGEN = [
    ['hsk', 'Wie viel muss weg, und wo geht das überhaupt?', 'Wie viel muss die Stadt sparen?'],
    ['haushalt', 'Warum reicht das Geld nicht mehr?', 'Warum reicht das Geld nicht mehr?'],
    ['waerme', 'Womit heizt Ingolstadt, und was will der Wärmeplan?', 'Womit heizt Ingolstadt?'],
    ['mobilitaet', 'Wie ist Ingolstadt unterwegs, und warum so?', 'Wie sind die Menschen in Ingolstadt unterwegs?'],
    ['wohnen', 'Wem gehören die Wohnungen, und was folgt daraus?', 'Wem gehören die Wohnungen?'],
    ['miete', 'Wie entsteht die Grenze für eine Miete?', 'Wie hoch darf die Miete sein?'],
    ['beteiligungen', 'Wer bezahlt Bus und Hallenbad?', 'Wer bezahlt Bus und Hallen-Bad?'],
    ['klima', 'Was verändert sich, und hält das Tempo mit?', 'Was ändert sich beim Klima?']
  ];
  function ersterSatz(t) {
    var i = t.indexOf('. ');
    return i === -1 ? t : t.slice(0, i + 1);
  }
  function baueFragen() {
    var ul = document.getElementById('fragen');
    ul.textContent = '';
    FRAGEN.forEach(function (q) {
      var t = THEMEN[q[0]] || {};
      var li = el('li'), a = el('a', 'frage');
      a.href = q[0] + '-faden.html';
      a.style.setProperty('--f', t.farbe || '#003e59');
      a.appendChild(el('span', 'thema', (leicht ? t.titel_l : t.titel) || ''));
      a.appendChild(el('h3', null, leicht ? q[2] : q[1]));
      if (t.zahl) {
        /* Kennzahl und Satz lesen sich als ein Satz: "79,0 Mio. € muss die Stadt ..." */
        var zt = el('p', 'zahl-text');
        zt.appendChild(el('b', 'zahl', t.zahl));
        zt.appendChild(document.createTextNode(' ' + ersterSatz((leicht ? t.text_l : t.text) || '')));
        a.appendChild(zt);
      }
      li.appendChild(a);
      ul.appendChild(li);
    });
  }

  /* ---------------- 4. Termine und Archiv ---------------- */
  function baueTermine() {
    var ul = document.getElementById('termine');
    ul.textContent = '';
    T.termine.forEach(function (t) {
      var li = el('li');
      li.appendChild(el('b', null, kurz(t.datum)));
      var r = el('span');
      if (t.url) r.appendChild(neuerTab(el('a', null, t.name), t.url));
      else r.textContent = t.name;
      li.appendChild(r);
      ul.appendChild(li);
    });
  }

  /* ---------------- Texte ---------------- */
  var TEXTE = {
    'disclaimer-text': [
      '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Zusammenfassungen entstehen mit KI-Unterstützung und können Fehler enthalten – verbindlich ist das verlinkte Original. <a href="#transparenz">Mehr dazu</a>',
      '<strong>Diese Seite ist nicht von der Stadt.</strong> Ein Computer schreibt die Texte. Dabei können Fehler passieren. Das Original ist immer verlinkt. <a href="#transparenz">Mehr dazu</a>'],
    'viertel-h2': ['Was passiert in Ihrem Viertel?', 'Was passiert in Ihrem Stadt-Teil?'],
    'viertel-unter': [
      'Geben Sie Ihre Straße ein. Sie sehen, wann Ihr Bezirksausschuss tagt und was zuletzt in Ihrem Bezirk Thema war. Die Adresse verlässt Ihren Browser nicht.',
      'Schreiben Sie Ihre Straße in das Feld. Dann sehen Sie: Wann trifft sich Ihr Bezirks-Ausschuss? Was war in Ihrem Stadt-Teil Thema? Ihre Adresse bleibt auf Ihrem Gerät.'],
    'oder': ['oder Stadtbezirk wählen', 'oder Stadt-Bezirk anklicken'],
    'fragen-h2': ['Die großen Fragen, kurz erklärt', 'Die großen Fragen, einfach erklärt'],
    'fragen-alle': ['Alle Themen mit Zahlen', 'Alle Themen'],
    'termine-h2': ['Als Nächstes im Rathaus', 'Die nächsten Treffen'],
    'termine-unter': ['Die Sitzungen sind öffentlich. Jede und jeder darf zuhören.', 'Alle dürfen zuhören.'],
    'archiv-h2': ['Alles nachschlagen', 'Alle Themen suchen'],
    'archiv-knopf': ['Suchen', 'Suchen'],
    'footer-h2': ['Wie das hier funktioniert', 'So funktioniert diese Seite'],
    'footer-p1': [
      'Alles auf dieser Seite stammt aus dem Ratsinfoportal der Stadt Ingolstadt — den öffentlich einsehbaren Sitzungskalendern, Tagesordnungen und Vorlagen. Ein Programm liest sie regelmäßig aus, fasst die Punkte mit KI-Unterstützung zusammen und ordnet ihnen Schlagworte zu: für wen es interessant ist, wo es passiert, worum es geht.',
      'Alle Infos kommen vom Rats-Info-Portal der Stadt Ingolstadt. Dort stehen Sitzungs-Termine, Themen-Listen und Dokumente. Das darf jede und jeder lesen. Ein Computer-Programm liest diese Seiten regelmäßig. Es fasst jedes Thema kurz zusammen. Es ordnet jedes Thema: Für wen ist es wichtig? Wo passiert es? Worum geht es?'],
    'footer-p2': [
      '<strong>Ich sehe nur einen Teil davon durch, deshalb können Fehler vorkommen.</strong> Was auf dieser Seite und den Unterseiten steht, habe ich durchgesehen; die Einträge in der <a href="beratungen.html">Liste aller Beratungen</a> entstehen automatisch und sind nicht einzeln geprüft. Die Zusammenfassungen ersetzen deshalb nicht das Originaldokument, sondern führen dorthin. Bei jedem Eintrag ist die Quelle einen Klick entfernt. Wie viel erfasst ist, steht <a href="beratungen.html#transparenz">unter der Liste</a>.',
      '<strong>Ich lese nur einen Teil der Texte durch. Darum können Fehler drin sein.</strong> Diese Seite und die Unterseiten habe ich gelesen. Die Einträge in der <a href="beratungen.html">Liste</a> schreibt ein Computer-Programm. Die lese ich nicht alle einzeln. Darum ersetzt dieser Text nicht das Original-Dokument. Bei jedem Eintrag gibt es einen Link zur Quelle.'],
    'footer-p3': [
      '<strong>Wie aus einem Tagesordnungspunkt ein Eintrag wird,</strong> zeigt eine Fabrik Station für Station: <a href="so-funktionierts.html">So funktioniert’s</a>.',
      '<strong>Wie kommt ein Thema auf diese Seite?</strong> Das zeigt eine Fabrik. Schritt für Schritt: <a href="so-funktionierts.html">So geht diese Seite</a>.'],
    'footer-p4': [
      '<strong>Etwas gefunden, das nicht stimmt?</strong> Über <a href="impressum.html">das Impressum</a> erreichen Sie mich — Hinweise auf Fehler sind ausdrücklich erwünscht und helfen mir, die Seite zu verbessern.',
      'Haben Sie einen Fehler gefunden? Schreiben Sie mir. Meine Kontakt-Daten stehen im <a href="impressum.html">Impressum</a>. Über Hinweise freue ich mich.'],
    'footer-dank': [
      'PapierPanther folgt der Idee von <a href="https://igorschwarzmann.com/meinbezirk/toolkit/" rel="noopener noreferrer" target="_blank">MeinBezirk<span class="sr-only"> (öffnet in neuem Tab)</span></a>, einem Toolkit von Igor Schwarzmann für kommunale Transparenz.',
      'Der PapierPanther nutzt eine Idee von <a href="https://igorschwarzmann.com/meinbezirk/toolkit/" rel="noopener noreferrer" target="_blank">MeinBezirk<span class="sr-only"> (öffnet in neuem Tab)</span></a>. Das ist ein Werkzeug von Igor Schwarzmann für offene Kommunal-Politik.']
  };
  function texteAnwenden() {
    Object.keys(TEXTE).forEach(function (id) {
      var t = TEXTE[id][leicht ? 1 : 0];
      var knoten = document.getElementById(id);
      if (/</.test(t)) knoten.innerHTML = t; else knoten.textContent = t;
    });
    document.getElementById('adresse-label').textContent = L('Ihre Straße und Hausnummer', 'Ihre Straße und Haus-Nummer');
    document.getElementById('archiv-zahl').textContent = leicht
      ? 'Hier finden Sie ' + zahl(T.zahlen.mit_text) + ' Themen seit ' + monatJahr(T.zahlen.seit) + '. Sie können ein Wort suchen.'
      : zahl(T.zahlen.mit_text) + ' Themen seit ' + monatJahr(T.zahlen.seit) + ', verständlich zusammengefasst und nach Bezirk, Lebenslage und Stand filterbar.';
    var qc = document.getElementById('footer-link-quellcode');
    qc.textContent = L('Quellcode', 'Programm-Code');
    qc.appendChild(el('span', 'sr-only', ' (öffnet in neuem Tab)'));
    document.getElementById('footer-link-datenschutz').textContent = L('Datenschutz', 'Daten-Schutz');
  }

  baueKarte();

  function alles() {
    texteAnwenden();
    baueTitel();
    baueListe();
    if (gewaehlt) zeigeViertel(gewaehlt);
    document.getElementById('karte-fuss').textContent = L('Die zwölf Stadtbezirke. Ein Klick wählt einen aus.', 'Die 12 Stadt-Bezirke. Klicken Sie auf Ihren Bezirk.');
    baueFragen();
    baueTermine();
  }

  var btnLeicht = document.getElementById('btn-leicht');
  btnLeicht.setAttribute('aria-pressed', leicht ? 'true' : 'false');
  btnLeicht.addEventListener('click', function () {
    leicht = !leicht;
    btnLeicht.setAttribute('aria-pressed', leicht ? 'true' : 'false');
    try { localStorage.setItem(LS_LEICHT, leicht ? '1' : '0'); } catch (err) { /* Storage kann gesperrt sein */ }
    alles();
  });

  try {
    var gemerkt = localStorage.getItem(LS_BEZIRK);
    if (gemerkt && BEZ.indexOf(gemerkt) !== -1) gewaehlt = gemerkt;
  } catch (err) { /* egal */ }
  alles();
})();
