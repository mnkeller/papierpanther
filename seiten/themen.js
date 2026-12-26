/* Themenseite: vier Bereiche mit ihren Themen. Aufbau aus kopf.js
   (BEREICHE, SEITEN), Kennzahlen aus data/themen.js, die neuesten
   Beratungen je Bereich aus data/portal.js. */
(function () {
  'use strict';
  var PP = window.PP, D = window.PORTAL_DATEN, P = window.PP_PORTAL, H = window.PP_HILFEN;
  if (!PP || !D) return;
  var L = PP.L, el = PP.el, link = PP.link;
  var KENN = {};
  (window.THEMEN_DATEN || []).forEach(function (t) { KENN[t.href] = t; });

  PP.texte({
    'disclaimer-text': [
      '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Texte entstehen mit KI-Unterstützung und können Fehler enthalten. Verbindlich sind die verlinkten Originale.',
      '<strong>Diese Seite ist nicht von der Stadt.</strong> Die Texte schreibt eine KI mit. Dabei können Fehler passieren.'],
    't-h1': ['Themen', 'Themen'],
    't-intro': [
      'Haushalt, Mietspiegel und Wärmeplan sind lange Dokumente. Hier steht, was drin ist: erst die Kurzfassung in wenigen Schritten, dahinter alle Zahlen mit Quelle.',
      'Die Stadt schreibt lange Texte. Hier steht einfach erklärt, was darin steht.'],
    'weitere-h2': ['Weitere Lebensbereiche', 'Mehr Themen'],
    'weitere-p': [
      'Dazu gibt es noch keine eigene Themenseite. Die Beratungen aus Stadtrat und Bezirksausschüssen sind aber schon sortiert.',
      'Dazu gibt es noch keine eigene Seite. Aber Sie finden hier, was der Stadt-Rat dazu gesagt hat.']
  });

  function pfeil() { return H.svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [H.svgEl('path', { d: 'M9 5l7 7-7 7' })]); }
  function wegZeile(href, text, haupt) {
    var li = el('li'), a = link(href, null, haupt ? 'haupt' : '');
    a.appendChild(el('span', null, text)); a.appendChild(pfeil());
    li.appendChild(a);
    return li;
  }
  function themaKarte(s) {
    var li = el('li', 'thema'), k = KENN[s.href];
    li.appendChild(el('h3', null, L(s.n, s.l)));
    if (k) {
      var z = el('p', 'zahl');
      z.appendChild(el('b', null, k.zahl));
      var text = L(k.text, k.text_l), ende = text.indexOf('. ');
      z.appendChild(document.createTextNode(ende === -1 ? text : text.slice(0, ende + 1)));
      li.appendChild(z);
    }
    var ul = el('ul', 'wege');
    if (s.faden) ul.appendChild(wegZeile(s.href.replace('.html', '-faden.html'), 'Kurz erklärt', true));
    if (s.werkzeug) ul.appendChild(wegZeile(s.href, s.werkzeug[PP.istLeicht() ? 1 : 0], !s.faden));
    else ul.appendChild(wegZeile(s.href, L('Zahlen und Details', 'Alle Zahlen')));
    li.appendChild(ul);
    return li;
  }

  PP.zeichne(function () {
    var sprung = document.getElementById('sprung'), box = document.getElementById('bereiche');
    sprung.textContent = ''; box.textContent = '';
    Object.keys(P.BEREICHE).forEach(function (id) {
      var b = P.BEREICHE[id], name = L(b.n, b.l);
      var li = el('li'), a = link('#' + id, name);
      a.style.setProperty('--b', b.farbe); li.appendChild(a); sprung.appendChild(li);

      var s = el('section', 'bereich'), c = el('div', 'container');
      s.id = id; s.setAttribute('aria-labelledby', id + '-h2');
      s.style.setProperty('--b', b.farbe); s.style.setProperty('--ton', b.ton);
      var kopf = el('div', 'bereich-kopf'), h = el('h2', null, name);
      h.id = id + '-h2';
      kopf.appendChild(h); kopf.appendChild(el('p', null, L(b.text, b.text_l)));
      c.appendChild(kopf);
      var ul = el('ul', 'themen');
      P.SEITEN.filter(function (x) { return x.bereich === id; }).forEach(function (x) { ul.appendChild(themaKarte(x)); });
      c.appendChild(ul);

      /* Zugeklappt, damit die Uebersicht der Themen kurz bleibt */
      var huelle = el('div', 'im-rat'), rat = el('details');
      huelle.appendChild(rat);
      rat.appendChild(el('summary', null, L('Zuletzt beraten: ', 'Zuletzt im Rathaus: ') + name));
      var zl = el('ul', 'zeilen');
      D.neu[id].forEach(function (e) { zl.appendChild(PP.eintragZeile(e)); });
      rat.appendChild(zl);
      rat.appendChild(link('beratungen.html#' + b.filter, L('Alle Beratungen dazu', 'Alle Texte dazu'), 'mehr'));
      c.appendChild(huelle);
      s.appendChild(c); box.appendChild(s);
    });

    var w = document.getElementById('weitere');
    w.textContent = '';
    [['lebenslage', 'Eltern & Kinder', 'Eltern und Kinder'], ['anlass', 'Kultur & Bildung', 'Kultur und Bildung'], ['anlass', 'Sicherheit', 'Sicherheit'],
      ['lebenslage', 'Freizeit & Sport', 'Freizeit und Sport'], ['lebenslage', 'Jugend', 'Jugend'], ['lebenslage', 'Gesundheit & Pflege', 'Gesundheit und Pflege'],
      ['anlass', 'Grün & Sauberkeit', 'Grün und Sauberkeit'], ['lebenslage', 'Gewerbe & Gastro', 'Gewerbe und Gastronomie'], ['lebenslage', 'Ehrenamt & Vereine', 'Ehrenamt und Vereine'],
      ['lebenslage', 'Senior:innen', 'Ältere Menschen'], ['lebenslage', 'Zuwanderung & Integration', 'Zuwanderung und Integration']
    ].forEach(function (x) {
      var n = D.anzahl[x[1]];
      if (!n) return;
      var li = el('li'), a = link('beratungen.html#' + x[0] + '=' + encodeURIComponent(x[1]), x[2]);
      a.appendChild(el('span', null, n + ' Einträge'));
      li.appendChild(a); w.appendChild(li);
    });
    if (location.hash) {   // die Abschnitte entstehen erst hier, der Browser hat das Ziel also verpasst
      var ziel = document.getElementById(location.hash.slice(1));
      if (ziel && !PP._gesprungen) { PP._gesprungen = true; ziel.scrollIntoView(); }
    }
  });
})();
