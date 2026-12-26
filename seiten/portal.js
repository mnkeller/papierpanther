/* Bausteine der Portalseiten (index, themen, ort, rathaus, suche):
   Sprache, Datum, Bezirke, Suche, kleine Diagramme. Laedt nach kopf.js und
   hilfen.js und legt genau einen Namen an: PP. */
(function () {
  'use strict';
  var H = window.PP_HILFEN, P = window.PP_PORTAL, el = H.el;

  /* ---------------- Einfache Sprache ---------------- */
  var LS_LEICHT = 'papierpanther-leichte-sprache', LS_BEZIRK = 'papierpanther-mein-bezirk';
  var SS_ADRESSE = 'papierpanther-adresse-uebergabe';
  var leicht = false, hoerer = [];
  try { leicht = localStorage.getItem(LS_LEICHT) === '1'; } catch (err) { /* Storage kann gesperrt sein */ }
  var knopf = document.getElementById('btn-leicht');
  knopf.setAttribute('aria-pressed', leicht ? 'true' : 'false');
  knopf.addEventListener('click', function () {
    leicht = !leicht;
    knopf.setAttribute('aria-pressed', leicht ? 'true' : 'false');
    try { localStorage.setItem(LS_LEICHT, leicht ? '1' : '0'); } catch (err) { /* Storage kann gesperrt sein */ }
    hoerer.forEach(function (f) { f(); });
  });
  function L(n, l) { return leicht ? l : n; }
  /* fn sofort und nach jedem Umschalten */
  function zeichne(fn) { hoerer.push(fn); fn(); }
  /* { id: [normal, einfach] } auf die Seite schreiben; nur eigener Text */
  function texte(liste) {
    zeichne(function () {
      Object.keys(liste).forEach(function (id) {
        var knoten = document.getElementById(id), s = liste[id][leicht ? 1 : 0];
        if (/</.test(s)) knoten.innerHTML = s; else knoten.textContent = s;
      });
    });
  }

  /* ---------------- Datum ---------------- */
  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  function dat(iso) { return new Date(iso + 'T12:00:00'); }
  function lang(iso) { var d = dat(iso); return d.getDate() + '. ' + MONATE[d.getMonth()] + ' ' + d.getFullYear(); }
  var jetzt = new Date();
  var heute = jetzt.getFullYear() + '-' + ('0' + (jetzt.getMonth() + 1)).slice(-2) + '-' + ('0' + jetzt.getDate()).slice(-2);
  /* Die Daten sind so alt wie das letzte Update; Vergangenes gehoert nicht unter "naechste Termine". */
  function kommend(t) { return !!t && t.datum >= heute; }

  function neuerTab(a, url) {
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.appendChild(el('span', 'sr-only', ' (öffnet in neuem Tab)'));
    return a;
  }
  function link(href, text, klasse) { var a = el('a', klasse, text); a.href = href; return a; }

  function terminZeile(t, titel, zusatz) {
    var z = el('div', 'termin'), zeit = el('time');
    zeit.dateTime = t.datum;
    zeit.appendChild(el('b', null, String(dat(t.datum).getDate())));
    zeit.appendChild(el('span', null, MONATE[dat(t.datum).getMonth()].slice(0, 3)));
    z.appendChild(zeit);
    var p = el('p');
    p.appendChild(el('b', null, titel));
    p.appendChild(el('span', null, [TAGE[dat(t.datum).getDay()], t.zeit, (t.ort || '').replace(/^Ingolstadt, /, '')].filter(Boolean).join(', ')));
    if (zusatz) p.appendChild(el('span', null, zusatz));
    if (t.url) p.appendChild(neuerTab(el('a', null, L('Tagesordnung', 'Die Themen')), t.url));
    z.appendChild(p);
    return z;
  }

  /* ---------------- Eintraege ---------------- */
  function eintragLink(ref) { return 'beratungen.html#ref=' + encodeURIComponent(ref); }
  function eintragZeile(e) {
    var li = el('li'), a = link(eintragLink(e.ref), null, 'zeile');
    a.appendChild(el('b', null, (leicht && e.titel_l) || e.titel));
    a.appendChild(el('span', null, H.datum(e.datum) + ', ' + e.gremium + (e.stand ? ' · ' + e.stand : '')));
    li.appendChild(a);
    return li;
  }

  /* ---------------- Bezirke und Geometrie ---------------- */
  var ROEM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function bezirkName(b) { return b.replace('-', ' ').replace('/', ' / '); }
  function gemerkterBezirk(neu) {
    try {
      if (neu) localStorage.setItem(LS_BEZIRK, neu);
      return localStorage.getItem(LS_BEZIRK) || '';
    } catch (err) { return neu || ''; }
  }
  function imRing(lon, lat, ring) {
    var c = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function inGeometrie(lon, lat, g) {
    return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).some(function (p) {
      return imRing(lon, lat, p[0]) && !p.slice(1).some(function (loch) { return imRing(lon, lat, loch); });
    });
  }

  /* Adresse an die naechste Seite reichen, ohne sie in die Webadresse zu
     schreiben: einmal in den Sitzungsspeicher, dort sofort wieder geloescht. */
  function adresseUebergeben(v) {
    try { sessionStorage.setItem(SS_ADRESSE, JSON.stringify({ text: v.text, lat: v.lat, lon: v.lon })); } catch (err) { /* dann eben neu eingeben */ }
  }

  /* ---------------- Suche ---------------- */
  function norm(s) {
    return String(s).toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/str\.?(?=\s|$)/g, 'strasse').replace(/-/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var adressen = null, index = null;
  function ladeAdressen() {
    return H.ladeSkript('data/wege-adressen.js').then(function () {
      if (!adressen) adressen = H.adressSuche(window.WEGE_ADRESSEN);
      return adressen;
    });
  }
  function ladeIndex() {
    return Promise.all([H.ladeSkript('data/suche.js'), H.ladeSkript('data/orte.js')]).then(function () {
      if (index) return index;
      var S = window.SUCHE_DATEN, O = window.ORTE.orte, proOrt = {};
      index = { eintraege: [], orte: [], plaene: [], nachRef: {} };
      S.eintraege.forEach(function (z) {
        var orte = z[7] || [];
        var e = { ref: z[0], titel: z[1], titel_l: z[2] || '', datum: z[3], gremium: S.gremien[z[4]], stand: S.staende[z[5]],
          bezirke: (z[6] || []).map(function (i) { return S.bezirke[i]; }), orte: orte, nurTitel: !!z[8] };
        e.s = ' ' + norm(e.titel + ' ' + e.titel_l + ' ' + orte.map(function (i) { return O[i][1]; }).join(' '));
        orte.forEach(function (i) { (proOrt[i] = proOrt[i] || []).push(e); });
        index.eintraege.push(e); index.nachRef[e.ref] = e;
      });
      O.forEach(function (o, i) {
        if (proOrt[i]) index.orte.push({ i: i, name: o[1], art: o[0], lat: o[2] / 1e5, lon: o[3] / 1e5, linien: o[4], eintraege: proOrt[i], s: ' ' + norm(o[1]) });
      });
      index.orte.sort(function (a, b) { return b.eintraege.length - a.eintraege.length; });
      S.plaene.forEach(function (p) { index.plaene.push({ id: p[0], nr: p[1], name: p[2], bezirk: p[3], schritt: p[4], offen: !!p[5], s: ' ' + norm(p[1] + ' ' + p[2] + ' Bebauungsplan') }); });
      return index;
    });
  }
  var FUELL = /^(der|die|das|den|dem|und|oder|in|im|am|an|auf|zu|zum|zur|von|fuer|ist|mein|meine|meiner|wie|was|wo|wann|ein|eine|mit)$/;
  function suchworte(q) {
    var alle = norm(q).split(' ').filter(Boolean), wichtig = alle.filter(function (w) { return !FUELL.test(w); });
    return wichtig.length ? wichtig : alle;
  }
  function trifft(s, worte) { return worte.every(function (w) { return s.indexOf(w) !== -1; }); }
  /* Treffer am Wortanfang vor Treffern mitten im Wort */
  function rang(s, worte) { return worte.reduce(function (n, w) { return n + (s.indexOf(' ' + w) !== -1 ? 0 : 1); }, 0); }
  function sucheSeiten(q) {
    var worte = suchworte(q);
    if (!worte.length || worte[0].length < 2) return [];
    return P.SEITEN.map(function (s) {
      var titel = ' ' + norm(s.n + ' ' + s.l), rest = ' ' + norm((s.faden || []).join(' ') + ' ' + s.worte);
      var n = 0;
      var ok = worte.every(function (w) {
        if (titel.indexOf(' ' + w) !== -1) return true;
        n += 1;
        return rest.indexOf(' ' + w) !== -1;
      });
      return ok ? { s: s, n: n } : null;
    }).filter(Boolean).sort(function (a, b) { return a.n - b.n; }).map(function (x) { return x.s; });
  }
  function filtere(liste, q) {
    var worte = suchworte(q);
    if (!worte.length || worte.join('').length < 3) return [];
    var treffer = liste.filter(function (x) { return trifft(x.s, worte); });
    return treffer.map(function (x, i) { return [rang(x.s, worte), i, x]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }

  /* Suchfeld mit Vorschlaegen. o.quellen(q) liefert [{art, text, href | tun}],
     o.absenden(q, ersterVorschlag) bei Enter oder Klick auf die Lupe. */
  function suchfeld(o) {
    var form = o.form, feld = form.querySelector('input'), liste = el('ul', 'vorschlaege'), aktuell = [], lauf = 0;
    liste.hidden = true;
    liste.id = feld.id + '-vorschlaege';
    form.appendChild(liste);
    feld.setAttribute('autocomplete', 'off');
    var ansage = el('p', 'sr-only'); ansage.setAttribute('aria-live', 'polite'); form.appendChild(ansage);
    function zu() { liste.hidden = true; }
    function zeige() {
      var q = feld.value, nr = ++lauf;
      if (!q.trim()) { aktuell = []; zu(); ansage.textContent = ''; return; }
      Promise.resolve(o.quellen(q)).then(function (v) {
        if (nr !== lauf) return;
        aktuell = v; liste.textContent = '';
        v.forEach(function (x) {
          var li = el('li'), k = x.href ? link(x.href) : el('button');
          if (!x.href) k.type = 'button';
          k.appendChild(el('span', 'art', x.art));
          k.appendChild(el('span', null, x.text));
          k.addEventListener('click', function () { zu(); if (x.tun) x.tun(); });
          li.appendChild(k); liste.appendChild(li);
        });
        liste.hidden = !v.length;
        ansage.textContent = v.length ? v.length + ' Vorschläge' : '';
      }).catch(zu);
    }
    feld.addEventListener('input', zeige);
    feld.addEventListener('focus', function () { if (o.vorladen) o.vorladen(); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var q = feld.value.trim();
      if (!q) { feld.focus(); return; }
      lauf++; zu();
      o.absenden(q);
    });
    form.addEventListener('keydown', function (ev) {
      var k = [].slice.call(liste.querySelectorAll('a, button')), i = k.indexOf(document.activeElement);
      if (ev.key === 'Escape') { zu(); feld.focus(); }
      else if (ev.key === 'ArrowDown' && !liste.hidden && i < k.length - 1) { ev.preventDefault(); k[i + 1].focus(); }
      else if (ev.key === 'ArrowUp' && i >= 0) { ev.preventDefault(); (i ? k[i - 1] : feld).focus(); }
    });
    form.addEventListener('focusout', function (ev) {
      if (!ev.relatedTarget || !form.contains(ev.relatedTarget)) setTimeout(function () { if (!form.contains(document.activeElement)) zu(); }, 160);
    });
    return { feld: feld, zu: zu };
  }

  /* ---------------- Kleine Diagramme ----------------
     Vorschaubild je Kurz-erklaert-Seite, gezeichnet aus data/portal.js. */
  var S = H.svgEl;
  function kleinesDiagramm(name, b) {
    var D = window.PORTAL_DATEN.diagramme, d = D[name.replace('.html', '')], f = b.farbe, hell = 'rgba(255,255,255,.75)';
    var svg = S('svg', { viewBox: '0 0 260 130', 'aria-hidden': 'true' });
    function R(x, y, w, h, fill, mehr) { var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill }; for (var k in mehr) a[k] = mehr[k]; svg.appendChild(S('rect', a)); }
    function T(x, y, s, kl, anker) { var t = S('text', { x: x, y: y, class: kl || '' }); if (anker) t.setAttribute('text-anchor', anker); t.textContent = s; svg.appendChild(t); }
    function z(n, st) { return H.zahl(n, st); }
    if (name === 'haushalt.html') {
      var s = 258 / d.aus;
      T(0, 13, L('Einnahmen', 'So viel kommt rein')); R(0, 21, d.ein * s, 30, f);
      R(d.ein * s + 1, 22, (d.aus - d.ein) * s - 1, 28, 'none', { stroke: '#b00e2b', 'stroke-width': 2, 'stroke-dasharray': '4 3', class: 'regt' });
      T(0, 80, L('Ausgaben', 'So viel geht raus')); R(0, 88, 258, 30, f, { opacity: .55 });
    } else if (name === 'hsk.html') {
      d.forEach(function (j, i) { var h = j[1] * .88; R(i * 67, 108 - h, 56, h, i === 3 ? '#b00e2b' : f, { class: i === 3 ? 'regt' : '' }); T(i * 67 + 28, 126, j[0], '', 'middle'); });
      T(28, 40, z(d[0][1], 0), '', 'middle'); T(229, 18, z(d[3][1], 0) + ' Mio. €', '', 'middle');
    } else if (name === 'beteiligungen.html') {
      for (var i = 0; i < d[0]; i++) svg.appendChild(S('circle', { cx: 10 + (i % 13) * 20, cy: 12 + Math.floor(i / 13) * 21, r: 7, fill: i < d[1] ? f : hell, stroke: f, 'stroke-width': 1.5 }));
      T(0, 108, L(d[1] + ' davon mehrheitlich städtisch', d[1] + ' gehören vor allem der Stadt'));
    } else if (name === 'miete.html') {
      var x = function (a) { return (a - 25) / 135 * 256 + 1; }, y = function (w) { return 108 - (w - 7) / 4.3 * 88; };
      var p = d.map(function (e, k) { return (k ? 'L' : 'M') + x(e[0]).toFixed(1) + ' ' + y(e[1]).toFixed(1); }).join('');
      svg.appendChild(S('path', { d: p + 'L257 108L1 108Z', fill: f, opacity: .22 }));
      svg.appendChild(S('path', { d: p, fill: 'none', stroke: f, 'stroke-width': 3.5, class: 'regt' }));
      T(24, 17, z(d[0][1], 2) + ' € je m²'); T(0, 126, '25 m²'); T(258, 126, '160 m²', '', 'end');
    } else if (name === 'wohnen.html') {
      for (var q = 0; q < 100; q++) { var c = q % 20, r = Math.floor(q / 20); R(c * 13, 2 + r * 18, 9, 13, q < Math.round(d) ? f : hell, { stroke: f, 'stroke-width': 1 }); }
      T(0, 112, z(d, 0) + ' von 100 Haushalten mieten');
    } else if (name === 'waerme.html') {
      var g = d[0] + d[1] + d[2] + d[3], pos = 0, farben = ['#b8430f', f, '#8fb59c', hell];
      d.forEach(function (n, k) { var w = n / g * 258; R(pos, 30, w - 1.5, 50, farben[k], { class: k ? '' : 'regt' }); pos += w; });
      T(0, 20, L('Fernwärme', 'Fern-Wärme') + ' ' + z(d[0] / g * 100, 0) + ' %'); T(258, 100, L('Gasleitung ', 'Gas-Leitung ') + z(d[1] / g * 100, 0) + ' %', '', 'end');
    } else if (name === 'klima.html') {
      var max = Math.max.apply(null, d.jahre.map(function (j) { return j[1]; })), bw = 258 / d.jahre.length;
      d.jahre.forEach(function (j, k) { var h = j[1] / max * 88; R(k * bw, 108 - h, bw - .9, h, j[1] >= 20 ? '#b8430f' : f, { class: k === d.jahre.length - 1 ? 'regt' : '' }); });
      T(0, 126, String(d.jahre[0][0])); T(258, 126, String(d.jahre[d.jahre.length - 1][0]), '', 'end'); T(0, 14, L('Tage über 30 °C', 'Heiße Tage im Jahr'));
    } else if (name === 'mobilitaet.html') {
      [[L('Auto', 'Auto'), d[2]], [L('zu Fuß', 'zu Fuß'), d[0]], [L('Rad', 'Rad'), d[1]], [L('Bus, Bahn', 'Bus, Bahn'), d[3]]].forEach(function (v, k) {
        R(74, 4 + k * 31, v[1] * 3.1, 22, k === 3 ? '#b00e2b' : f, { class: k === 3 ? 'regt' : '' });
        T(0, 20 + k * 31, v[0]); T(80 + v[1] * 3.1, 20 + k * 31, v[1] + ' %');
      });
    }
    return svg;
  }
  function fadenKarte(s) {
    var b = P.BEREICHE[s.bereich], li = el('li'), a = link(s.href.replace('.html', '-faden.html'), null, 'faden-karte');
    a.style.setProperty('--b', b.farbe); a.style.setProperty('--ton', b.ton);
    var bild = el('span', 'bild'); bild.appendChild(kleinesDiagramm(s.href, b)); a.appendChild(bild);
    var text = el('span', 'text');
    text.appendChild(el('span', 'was', L(s.n, s.l)));
    text.appendChild(el('h3', null, s.faden[leicht ? 1 : 0]));
    text.appendChild(el('span', 'los', L('Schritt für Schritt ansehen', 'Schritt für Schritt')));
    a.appendChild(text); li.appendChild(a);
    return li;
  }

  /* Stadtbild: Bezirke, Donau und alle Orte, ueber die beraten wurde. */
  function stadtbild(svg, o) {
    var B = window.PORTAL_DATEN.stadtbild;
    svg.textContent = '';
    svg.setAttribute('viewBox', '-10 -10 ' + (B.b + 20) + ' ' + (B.h + 20));
    B.bezirke.forEach(function (z) {
      var p = S('path', { d: z[1], class: 'bez' + (o.bezirk === z[0] ? ' an' : '') });
      if (o.klick) p.addEventListener('click', function () { o.klick(z[0]); });
      svg.appendChild(p);
    });
    var id = 'stadt-maske', maske = S('clipPath', { id: id });
    B.bezirke.forEach(function (z) { maske.appendChild(S('path', { d: z[1] })); });
    svg.appendChild(maske);
    svg.appendChild(S('path', { d: B.wasser, class: 'wasser', 'clip-path': 'url(#' + id + ')' }));
    var g = S('g', { class: 'lichter' });
    B.punkte.forEach(function (p) {
      var r = 3 + Math.sqrt(p[2]) * 2.1;
      if (p[2] > 4) g.appendChild(S('circle', { cx: p[0], cy: p[1], r: (r * 2.3).toFixed(1), class: 'schein' }));
      g.appendChild(S('circle', { cx: p[0], cy: p[1], r: r.toFixed(1), class: 'licht' }));
    });
    svg.appendChild(g);
  }

  window.PP = {
    L: L, istLeicht: function () { return leicht; }, zeichne: zeichne, texte: texte, el: el, link: link, neuerTab: neuerTab,
    datumLang: lang, heute: heute, kommend: kommend, terminZeile: terminZeile, eintragZeile: eintragZeile, eintragLink: eintragLink,
    ROEM: ROEM, bezirkName: bezirkName, gemerkterBezirk: gemerkterBezirk, inGeometrie: inGeometrie, adresseUebergeben: adresseUebergeben,
    SS_ADRESSE: SS_ADRESSE, ladeAdressen: ladeAdressen, ladeIndex: ladeIndex, sucheSeiten: sucheSeiten, filtere: filtere, norm: norm,
    suchfeld: suchfeld, kleinesDiagramm: kleinesDiagramm, fadenKarte: fadenKarte, stadtbild: stadtbild
  };
})();
