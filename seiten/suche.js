/* Suche ueber Seiten, Adressen, Orte, Bebauungsplaene und Beratungen. Laeuft
   ganz im Browser. Der Suchbegriff steht hinter # in der Adresse: So laesst
   er sich teilen, wird aber nicht an den Server uebertragen. */
(function () {
  'use strict';
  var PP = window.PP, P = window.PP_PORTAL, H = window.PP_HILFEN;
  if (!PP) return;
  var L = PP.L, el = PP.el, link = PP.link;
  var box = document.getElementById('ergebnis'), ansage = document.getElementById('ansage');
  var feld = document.getElementById('q'), form = document.getElementById('such');
  var ZUERST = 15, mehr = false, lauf = 0;
  var SCHRITT = { kraft: 'in Kraft', satzung: 'als Satzung beschlossen', entwurf: 'Entwurf', aufstellung: 'in Aufstellung', grundsatz: 'Grundsatzbeschluss' };

  // Ohne Protokoll ist nur die Beratung belegt
  var OFFEN = { satzung: 'Satzung beraten', aufstellung: 'Aufstellung beraten', grundsatz: 'Grundsatz beraten' };

  PP.texte({
    'disclaimer-text': [
      '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Zusammenfassungen entstehen mit KI-Unterstützung und können Fehler enthalten. Verbindlich ist das verlinkte Original.',
      '<strong>Diese Seite ist nicht von der Stadt.</strong> Ein Computer schreibt die Texte. Dabei können Fehler passieren.'],
    'su-label': ['Straße, Thema oder Stichwort', 'Straße oder Thema']
  });

  function gruppe(titel, n, zeilen) {
    var s = el('section', 'gruppe'), h = el('h2', null, titel + ' ');
    if (n) h.appendChild(el('span', null, H.zahl(n)));
    s.appendChild(h);
    var ul = el('ul', 'zeilen');
    zeilen.forEach(function (z) { ul.appendChild(z); });
    s.appendChild(ul); box.appendChild(s);
    return s;
  }
  function zeile(href, titel, unter, tun) {
    var li = el('li'), a = link(href, null, 'zeile');
    a.appendChild(el('b', null, titel)); if (unter) a.appendChild(el('span', null, unter));
    if (tun) a.addEventListener('click', tun);
    li.appendChild(a);
    return li;
  }

  function beispiele() {
    box.textContent = '';
    var g = el('div', 'gruppe'), ul = el('ul', 'beispiele');
    g.appendChild(el('h2', null, L('Zum Beispiel', 'Zum Beispiel')));
    ['Klinikum', 'Kita', 'Radweg', 'Piuspark', 'Fernwärme', 'Spielplatz', 'Stadttheater'].forEach(function (w) {
      var li = el('li'), k = el('button', null, w);
      k.type = 'button';
      k.addEventListener('click', function () { feld.value = w; starte(); });
      li.appendChild(k); ul.appendChild(li);
    });
    g.appendChild(ul); box.appendChild(g);
  }

  function zeige() {
    var q = feld.value.trim(), nr = ++lauf;
    if (!q) { beispiele(); ansage.textContent = ''; return; }
    Promise.all([PP.ladeIndex(), PP.ladeAdressen()]).then(function (r) {
      if (nr !== lauf) return;
      var I = r[0], seiten = PP.sucheSeiten(q), adr = r[1].vorschlaege(q).slice(0, 5);
      var orte = PP.filtere(I.orte, q), plaene = PP.filtere(I.plaene, q), eintr = PP.filtere(I.eintraege, q);
      /* mit Zusammenfassung zuerst */
      eintr = eintr.filter(function (e) { return !e.nurTitel; }).concat(eintr.filter(function (e) { return e.nurTitel; }));
      box.textContent = '';
      if (seiten.length) gruppe(L('Themen', 'Themen'), 0, seiten.map(function (s) {
        return zeile(s.faden ? s.href.replace('.html', '-faden.html') : s.href, L(s.n, s.l), s.faden ? s.faden[PP.istLeicht() ? 1 : 0] : (P.BEREICHE[s.bereich] ? L(P.BEREICHE[s.bereich].n, P.BEREICHE[s.bereich].l) : ''));
      }));
      if (adr.length) gruppe(L('Adressen', 'Straßen'), 0, adr.map(function (a) {
        return zeile('ort.html', a.text, L('Was dort geplant, beraten und gebaut wird', 'Was dort passiert'), function () { PP.adresseUebergeben(a); });
      }));
      if (orte.length) gruppe(L('Orte, über die beraten wurde', 'Orte'), orte.length, orte.slice(0, 6).map(function (o) {
        return zeile('ort.html#ort=' + encodeURIComponent(o.name), o.name, o.eintraege.length + (o.eintraege.length === 1 ? ' Beratung' : ' Beratungen'));
      }));
      if (eintr.length) {
        var g = gruppe(L('Beratungen', 'Aus dem Rat-Haus'), eintr.length, (mehr ? eintr : eintr.slice(0, ZUERST)).map(PP.eintragZeile));
        if (!mehr && eintr.length > ZUERST) {
          var k = el('button', 'mehr', L('Alle ' + H.zahl(eintr.length) + ' anzeigen', 'Alle zeigen'));
          k.type = 'button'; k.style.cssText = 'background:none;border:0;padding:0;text-decoration:underline;cursor:pointer';
          k.addEventListener('click', function () { mehr = true; zeige(); });
          g.appendChild(k);
        }
      }
      if (plaene.length) gruppe(L('Bebauungspläne', 'Bau-Pläne'), plaene.length, plaene.slice(0, 8).map(function (p) {
        return zeile('plaene.html#plan-' + p.id, p.nr + ' ' + p.name, [p.bezirk, p.offen && OFFEN[p.schritt] || SCHRITT[p.schritt]].filter(Boolean).join(', '));
      }));
      var summe = seiten.length + adr.length + orte.length + eintr.length + plaene.length;
      var p = el('p', 'leer', summe ? L('Gesucht wurde in Titeln und Ortsnamen. ', '') : L('Dazu steht nichts in Titeln und Ortsnamen. ', 'Dazu haben wir nichts gefunden. '));
      p.appendChild(link('beratungen.html#q=' + encodeURIComponent(q), L('„' + q + '“ auch in den vollständigen Texten suchen', 'In allen Texten suchen')));
      box.appendChild(p);
      ansage.textContent = summe + ' Treffer';
    }).catch(function () {
      box.textContent = '';
      box.appendChild(el('p', 'leer', 'Der Suchindex konnte nicht geladen werden. Bitte laden Sie die Seite neu.'));
    });
  }
  function merke() {
    var q = feld.value.trim();
    try { history.replaceState(null, '', location.pathname + (q ? '#q=' + encodeURIComponent(q) : '')); } catch (err) { /* file:// */ }
  }
  function starte() { mehr = false; merke(); zeige(); }
  function ausAdresse() {
    var m = location.hash.match(/[#&]q=([^&]*)/), q = '';
    try { q = m ? decodeURIComponent(m[1]) : ''; } catch (err) { /* kaputte Kodierung */ }
    feld.value = q; mehr = false; zeige();
  }
  var uhr = null;
  feld.addEventListener('input', function () { clearTimeout(uhr); uhr = setTimeout(starte, 180); });
  form.addEventListener('submit', function (ev) { ev.preventDefault(); clearTimeout(uhr); starte(); feld.blur(); });
  window.addEventListener('hashchange', ausAdresse);
  var fertig = false;
  PP.zeichne(function () { if (fertig) zeige(); });
  fertig = true;
  ausAdresse();
  if (!feld.value && matchMedia('(min-width: 900px)').matches) feld.focus();
})();
