/* Rathaus: letzte Stadtratssitzung, kommende Termine, Wege zu Beratungen,
   Antraegen und Mitreden. Daten: data/titelseite.js und data/portal.js. */
(function () {
  'use strict';
  var PP = window.PP, D = window.PORTAL_DATEN, T = window.TITELSEITE, P = window.PP_PORTAL, H = window.PP_HILFEN;
  if (!PP || !D || !T) return;
  var L = PP.L, el = PP.el, link = PP.link;
  var antraege = (window.THEMEN_DATEN || []).filter(function (t) { return t.href === 'antraege.html'; })[0];

  PP.texte({
    'disclaimer-text': [
      '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Zusammenfassungen entstehen mit KI-Unterstützung und können Fehler enthalten. Verbindlich ist das verlinkte Original.',
      '<strong>Diese Seite ist nicht von der Stadt.</strong> Ein Computer schreibt die Texte. Dabei können Fehler passieren. Das Original ist immer verlinkt.'],
    'r-h1': ['Rathaus', 'Rat-Haus'],
    'r-intro': ['Worüber der Stadtrat berät, wann er wieder tagt und wie Sie selbst etwas einbringen.', 'Was macht der Stadt-Rat? Wann trifft er sich? Und wie können Sie mitreden?'],
    'te-h2': ['Nächste Sitzungen', 'Die nächsten Treffen'],
    'te-p': ['Die Sitzungen haben einen öffentlichen Teil, bei dem Sie zuhören können.', 'Sie dürfen dort zuhören.']
  });

  PP.zeichne(function () {
    var ul = document.getElementById('nachsehen');
    ul.textContent = '';
    [['beratungen.html', L('Alle Beratungen', 'Alle Themen'), L(H.zahl(D.zahlen.eintraege) + ' Einträge zum Filtern und Durchsuchen', 'Hier können Sie alles durchsuchen')],
      ['antraege.html', L('Anträge der Fraktionen', 'Anträge der Parteien'), antraege ? L(antraege.zahl + ' in dieser Wahlperiode', 'Das wollen die Parteien') : ''],
      ['beteiligen.html', L('Mitreden', 'Mitmachen'), L('Bezirksausschüsse, Mängelmelder, Projekte', 'So sagen Sie Ihre Meinung')]
    ].forEach(function (x) {
      var li = el('li'), a = link(x[0]);
      a.appendChild(el('b', null, x[1])); a.appendChild(el('span', null, x[2]));
      li.appendChild(a); ul.appendChild(li);
    });
  });

  function punkt(p) {
    var li = el('li');
    li.appendChild(el('b', null, (PP.istLeicht() && p.titel_leicht) || p.titel));
    var text = (PP.istLeicht() && p.text_leicht) || p.text;
    if (text) li.appendChild(el('p', null, text));
    var fuss = el('span', null, L(p.stand + ' · ', '') + H.datum(p.datum) + ' · ');
    if (p.url) fuss.appendChild(PP.neuerTab(el('a', null, 'Original'), p.url));
    li.appendChild(fuss);
    return li;
  }

  var gesprungen = false;
  PP.zeichne(function () {
    var s = T.sitzung;
    document.getElementById('s-h2').textContent = L(s.gremium + ' am ' + PP.datumLang(s.datum), 'Der Stadt-Rat am ' + PP.datumLang(s.datum));
    document.getElementById('s-p').textContent = L(s.themen + ' Themen standen auf der Tagesordnung. Diese ' + T.geschichten.length + ' betreffen besonders viele Menschen.',
      'Es gab ' + s.themen + ' Themen. Hier sind ' + T.geschichten.length + ' wichtige Themen.');
    var box = document.getElementById('geschichten');
    var offen = [].map.call(box.querySelectorAll('details'), function (d) { return d.open; });
    box.textContent = '';
    T.geschichten.forEach(function (g, i) {
      var a = el('article', 'geschichte');
      a.id = 'geschichte-' + i;
      a.appendChild(el('h3', null, L(g.titel, g.titel_leicht)));
      a.appendChild(el('p', null, L(g.text, g.text_leicht)));
      if (g.zahlen.length) {
        var k = el('div', 'kennzahlen');
        g.zahlen.forEach(function (z) {
          var d = el('div'); d.appendChild(el('b', null, z[0])); d.appendChild(document.createTextNode(L(z[1], z[2]))); k.appendChild(d);
        });
        a.appendChild(k);
      }
      var d = el('details', 'punkte'), n = g.punkte.length;
      d.appendChild(el('summary', null, n === 1 ? L('Der Tagesordnungspunkt im Einzelnen', 'Mehr lesen') : L('Die ' + n + ' Tagesordnungspunkte dazu', 'Die ' + n + ' Themen dazu')));
      var ul = el('ul');
      g.punkte.forEach(function (p) { ul.appendChild(punkt(p)); });
      d.appendChild(ul); d.open = !!offen[i];
      a.appendChild(d);
      var th = P.SEITEN.filter(function (x) { return x.href === g.faden + '.html'; })[0];
      if (th) a.appendChild(link(g.faden + '-faden.html', L('Hintergrund: ' + th.n + ', kurz erklärt', th.l + ', einfach erklärt'), 'mehr'));
      box.appendChild(a);
    });

    /* Sagen, warum hier noch kein Ergebnis steht */
    var hw = document.getElementById('ergebnis');
    hw.textContent = '';
    if (s.protokoll_da) {
      hw.appendChild(el('b', null, L('Das Protokoll dieser Sitzung ist erschienen.', 'Das Protokoll ist da.')));
      hw.appendChild(document.createTextNode(L(' Wie abgestimmt wurde, steht bei den einzelnen Punkten.', ' Bei jedem Thema steht, was entschieden wurde.')));
    } else {
      hw.appendChild(el('b', null, L('Wie abgestimmt wurde, steht erst im Protokoll. ', 'Was entschieden wurde, steht im Protokoll. ')));
      hw.appendChild(document.createTextNode(L('Die Stadt veröffentlicht es meist vier bis acht Wochen nach der Sitzung' +
        (T.letztes_protokoll ? '; das jüngste stammt von einer Sitzung am ' + H.datum(T.letztes_protokoll) : '') + '. Sobald es erscheint, steht das Ergebnis auch hier.',
        'Das Protokoll kommt erst nach einigen Wochen. Dann steht das Ergebnis auch hier.')));
    }

    var tb = document.getElementById('termin-liste'), kommt = D.termine.filter(PP.kommend);
    tb.textContent = '';
    kommt.forEach(function (t) { tb.appendChild(PP.terminZeile(t, t.name)); });
    tb.appendChild(el('p', 'zeile', kommt.length ? L('Stand der Daten: ', 'Stand: ') + H.datum(D.stand) : L('Zurzeit ist kein Termin veröffentlicht.', 'Zurzeit gibt es keinen Termin.')));

    if (!gesprungen && location.hash) {
      gesprungen = true;
      var ziel = document.getElementById(location.hash.slice(1));
      if (ziel) ziel.scrollIntoView();
    }
  });
})();
