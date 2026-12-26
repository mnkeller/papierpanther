/* Skript der Seite antraege.html.
   Stand frueher direkt in der HTML-Datei. Ausgelagert, damit die Seite keine
   Inline-Skripte mehr braucht und die Content-Security-Policy ohne
   'unsafe-inline' auskommt (siehe README, Abschnitt Sicherheit). */
(function () {
  'use strict';
  var H = window.PP_HILFEN;
  var el = H.el, datumDe = H.datum;

  var D = window.ANTRAEGE_DATEN;
  var listeEl = document.getElementById('antraege-liste');

  if (!D || !D.parteien) {
    listeEl.innerHTML =
      '<p><strong>Die Daten konnten nicht geladen werden.</strong></p>' +
      '<p>Fehlt <code>data/antraege.js</code> ganz, erzeugt ' +
      '<code>cd scraper &amp;&amp; python3 antraege_holen_lesen.py</code> sie neu.</p>';
  }

  var LS_KEY_LEICHT = 'papierpanther-leichte-sprache';
  var leicht = false;
  try { leicht = localStorage.getItem(LS_KEY_LEICHT) === '1'; } catch (err) { /* Storage kann gesperrt sein */ }



  var TEXTE = {
    lede: {
      n: 'Was die Fraktionen im Ingolstädter Stadtrat beantragen und wie weit jeder Antrag ist. ' +
        'Das Neueste steht oben.',
      l: 'Was die Parteien im Stadtrat beantragen. Und was daraus wird. Das Neueste steht oben.',
    },
    sucheLabel:       { n: 'Suchen', l: 'Wort suchen' },
    suchePlaceholder: { n: 'z. B. Tempo 30, Radweg, Kita', l: 'zum Beispiel: Kita' },
    hinweis: {
      n: '<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Die Anträge ' +
        'stammen aus dem Ratsinfoportal der Stadt Ingolstadt. Verbindlich ist immer das ' +
        'Originaldokument — jeder Antrag verlinkt seine Quelle.',
      l: '<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Die Anträge ' +
        'stehen im Rats-Info-Portal der Stadt. Das Original-Dokument gilt immer. Jeder Antrag ' +
        'verlinkt dorthin.',
    },
  };

  function txt(schluessel) {
    var e = TEXTE[schluessel];
    return e ? (leicht ? e.l : e.n) : '';
  }

  /* Verfahrensstaende aus data/antraege.json in kurze Hinweise uebersetzen.
     Dieselben Farben wie auf der Startseite (beratungen.html::statusHinweis). */
  var STATUS_TEXT = {
    offen:       { n: 'Noch offen – Sie können mitreden', l: 'Noch nicht entschieden. Sie können mitreden.' },
    beraten:     { n: 'Beraten, noch nicht entschieden', l: 'Darüber wurde geredet. Entschieden ist noch nichts.' },
    angenommen:  { n: 'Entschieden: angenommen', l: 'Das ist entschieden: Ja.' },
    abgelehnt:   { n: 'Entschieden: abgelehnt', l: 'Das ist entschieden: Nein.' },
    teilweise:   { n: 'Entschieden: teilweise angenommen', l: 'Das ist entschieden: zum Teil Ja, zum Teil Nein.' },
    unbekannt:   { n: 'Vorberaten, Ausgang nicht bekannt', l: 'Darüber wurde geredet. Wie es ausging, wissen wir nicht.' },
    protokoll:   { n: 'Zur Entscheidung angesetzt, das Ergebnis nennt das Protokoll', l: 'Der Stadt-Rat wollte darüber entscheiden. Das Ergebnis steht im Protokoll.' },
    info:        { n: 'Nur zur Information, keine Entscheidung', l: 'Nur eine Information. Es gibt keine Entscheidung.' }
  };
  /* "Nur besprochen, nichts entschieden" war lange der haeufigste Stand (185 von
     391, bis die Beratungswege ohne TOP-Nummer gelesen wurden). Er fehlte hier, und die Karten fielen auf "noch nicht aufbereitet"
     zurueck — auch wenn eine fertige Zusammenfassung darunter stand. */
  var STAND_ZU_STATUS = {
    'Noch nicht terminiert': ['offen', 'status-offen'],
    'Wird noch beraten': ['offen', 'status-offen'],
    'Entscheidung geplant': ['offen', 'status-offen'],
    'Nur besprochen, nichts entschieden': ['beraten', 'status-beraten'],
    'Vorberaten, Ausgang unbekannt': ['unbekannt', 'status-beraten'],
    'Beschlossen': ['angenommen', 'status-entschieden'],
    'Abgelehnt': ['abgelehnt', 'status-entschieden abgelehnt'],
    'Teilweise beschlossen': ['teilweise', 'status-entschieden'],
    'Entscheidung angesetzt': ['protokoll', 'status-protokoll'],
    'Bekanntgabe': ['info', 'status-info']
  };

  function standBadge(a) {
    var st = STAND_ZU_STATUS[a.stand];
    if (st) {
      return el('span', 'stand ' + st[1], STATUS_TEXT[st[0]][leicht ? 'l' : 'n']);
    }
    if (a.in_beratung) {
      return el('span', 'stand stand-unaufbereitet', leicht ? 'Steht auf einer Tagesordnung' : 'Auf einer Tagesordnung');
    }
    return el('span', 'stand stand-eingereicht',
      leicht ? 'Eingereicht' : 'Eingereicht, noch nicht beraten');
  }

  function quellLinks(a) {
    var links = el('div', 'antrag-links');
    var l1 = el('a', null, leicht ? 'Im Rats-Info-Portal ansehen' : 'Im Ratsinfoportal prüfen');
    l1.href = a.vorlage_url;
    l1.target = '_blank';
    l1.rel = 'noopener';
    links.appendChild(l1);
    if (a.pdf_url) {
      var l2 = el('a', null, leicht ? 'Original-Dokument' : 'Antragstext (PDF)');
      l2.href = a.pdf_url;
      l2.target = '_blank';
      l2.rel = 'noopener';
      links.appendChild(l2);
    }
    return links;
  }

  /* "Antrag" steht fast ueberall und sagt nichts. Nur die anderen Arten
     (Dringlichkeits-, Pruef-, Aenderungsantrag …) werden genannt. */
  function artZeigen(a) {
    return a.antragsart && a.antragsart !== 'Antrag' ? a.antragsart : '';
  }

  var KURZ_BIS = 230;   // laengere Texte zuerst auf drei Zeilen gekuerzt
  var kartenNr = 0;

  function antragKarte(a) {
    var c = el('article', 'antrag');

    var kopf = el('div', 'antrag-kopf');
    var links = el('span', 'antrag-wer');
    links.appendChild(el('span', 'antrag-partei', a._partei));
    var art = artZeigen(a);
    if (art) links.appendChild(el('span', 'antrag-art', art));
    kopf.appendChild(links);
    if (a.datum_anzeige) kopf.appendChild(el('span', 'antrag-datum', a.datum_anzeige));
    c.appendChild(kopf);

    var titelLeicht = leicht && a.klartext_titel_leicht;
    c.appendChild(el('h3', null, titelLeicht ? a.klartext_titel_leicht : (a.klartext_titel || a.titel)));
    c.appendChild(standBadge(a));

    var text = (leicht && a.klartext_leicht) ? a.klartext_leicht : a.klartext;
    var p = el('p', 'antrag-text', text);
    c.appendChild(p);
    var weiter = el('div', 'antrag-weiter');
    weiter.appendChild(quellLinks(a));

    if (text.length > KURZ_BIS) {
      kartenNr += 1;
      p.id = 'antrag-text-' + kartenNr;
      p.classList.add('gekuerzt');
      weiter.hidden = true;
      var knopf = el('button', 'aufklappen', leicht ? 'Ganz lesen' : 'Weiterlesen');
      knopf.type = 'button';
      knopf.setAttribute('aria-expanded', 'false');
      knopf.setAttribute('aria-controls', p.id);
      knopf.addEventListener('click', function () {
        var auf = knopf.getAttribute('aria-expanded') !== 'true';
        knopf.setAttribute('aria-expanded', auf ? 'true' : 'false');
        p.classList.toggle('gekuerzt', !auf);
        weiter.hidden = !auf;
        knopf.textContent = auf ? (leicht ? 'Weniger zeigen' : 'Weniger') : (leicht ? 'Ganz lesen' : 'Weiterlesen');
      });
      c.appendChild(knopf);
    }
    c.appendChild(weiter);
    return c;
  }

  /* Antraege ohne Zusammenfassung: eine Zeile statt einer leeren Karte. */
  function antragZeile(a) {
    var li = el('li', 'roh');
    var kopf = el('span', 'roh-kopf');
    kopf.appendChild(el('span', 'antrag-partei', a._partei));
    if (a.datum_anzeige) kopf.appendChild(el('span', 'antrag-datum', a.datum_anzeige));
    kopf.appendChild(el('span', 'roh-stand', a.in_beratung ? 'auf einer Tagesordnung' : 'eingereicht'));
    li.appendChild(kopf);
    var t = el('a', 'roh-titel', a.titel);
    t.href = a.vorlage_url;
    t.target = '_blank';
    t.rel = 'noopener';
    li.appendChild(t);
    return li;
  }

  var aktivePartei = null;
  var suchwoerter = [];
  var ALLE = [];

  /* Alle Antraege in eine Liste, neueste zuerst. Suchtext je Antrag einmalig
     vorberechnen: normale und leichte Fassung, amtlicher Titel, Partei,
     Vorlagennummer — unabhaengig vom Sprachmodus. */
  if (D && D.parteien) {
    Object.keys(D.parteien).forEach(function (partei) {
      D.parteien[partei].forEach(function (a) {
        a._partei = partei;
        a._suchtext = [
          partei, a.klartext_titel, a.klartext, a.klartext_titel_leicht, a.klartext_leicht,
          a.titel, a.antragsart, a.vorlage
        ].filter(Boolean).join(' ').toLowerCase();
        ALLE.push(a);
      });
    });
    ALLE.sort(function (x, y) {
      var dx = x.datum || '', dy = y.datum || '';
      if (dx !== dy) return dx < dy ? 1 : -1;   // ohne Datum ans Ende
      return Number(y.kvonr) - Number(x.kvonr);
    });
  }

  /* Mehrere Suchwoerter gelten zusammen (UND), in beliebiger Reihenfolge. */
  function passtSuche(a) {
    for (var i = 0; i < suchwoerter.length; i++) {
      if (a._suchtext.indexOf(suchwoerter[i]) === -1) return false;
    }
    return true;
  }

  function sichtbare() {
    return ALLE.filter(function (a) {
      return (!aktivePartei || a._partei === aktivePartei) && passtSuche(a);
    });
  }

  function baueFilter() {
    var box = document.getElementById('partei-filter');
    box.textContent = '';
    var alle = el('button', 'chip-btn', leicht ? 'Alle' : 'Alle Parteien');
    alle.type = 'button';
    alle.setAttribute('aria-pressed', aktivePartei === null ? 'true' : 'false');
    alle.addEventListener('click', function () { waehle(null); });
    box.appendChild(alle);

    Object.keys(D.parteien).forEach(function (partei) {
      var anzahl = ALLE.filter(function (a) { return a._partei === partei && passtSuche(a); }).length;
      if (!anzahl && aktivePartei !== partei) return;
      var btn = el('button', 'chip-btn');
      btn.type = 'button';
      btn.appendChild(document.createTextNode(partei));
      btn.appendChild(el('span', 'count', ' ' + anzahl));
      btn.setAttribute('aria-pressed', aktivePartei === partei ? 'true' : 'false');
      btn.addEventListener('click', function () { waehle(aktivePartei === partei ? null : partei); });
      box.appendChild(btn);
    });
  }

  function waehle(partei) {
    aktivePartei = partei;
    zeigeKarten = SCHRITT;
    zeigeRoh = SCHRITT_ROH;
    baueFilter();
    baueListe();
  }

  var SCHRITT = 15, SCHRITT_ROH = 10;
  var zeigeKarten = SCHRITT, zeigeRoh = SCHRITT_ROH;

  function mehrKnopf(text, beiKlick) {
    var b = el('button', 'mehr-knopf', text);
    b.type = 'button';
    b.addEventListener('click', beiKlick);
    return b;
  }

  /* Fokus auf das erste neu erschienene Element, damit Tastatur und
     Screenreader dort weitermachen, wo die Liste laenger wurde. */
  function fokusAuf(selektor, index) {
    var ziel = listeEl.querySelectorAll(selektor)[index];
    if (ziel) { ziel.setAttribute('tabindex', '-1'); ziel.focus(); }
  }

  function baueListe() {
    listeEl.textContent = '';
    kartenNr = 0;
    var treffer = sichtbare();
    var mitText = treffer.filter(function (a) { return a.klartext; });
    var ohneText = treffer.filter(function (a) { return !a.klartext; });

    if (!treffer.length) {
      listeEl.appendChild(el('p', 'ladehinweis', 'Keine Anträge gefunden.'));
    }

    if (mitText.length) {
      var karten = el('section', 'antrag-block');
      karten.setAttribute('aria-labelledby', 'kopf-karten');
      var h2 = el('h2', 'block-titel', leicht ? 'Anträge, kurz erklärt' : 'Anträge, kurz zusammengefasst');
      h2.id = 'kopf-karten';
      karten.appendChild(h2);
      mitText.slice(0, zeigeKarten).forEach(function (a) { karten.appendChild(antragKarte(a)); });
      if (mitText.length > zeigeKarten) {
        var rest = mitText.length - zeigeKarten;
        karten.appendChild(mehrKnopf(
          (leicht ? 'Mehr zeigen' : 'Weitere anzeigen') + ' (' + Math.min(rest, SCHRITT) + ' von ' + rest + ')',
          function () {
            var alt = zeigeKarten;
            zeigeKarten += SCHRITT;
            baueListe();
            fokusAuf('.antrag', alt);
          }));
      }
      listeEl.appendChild(karten);
    }

    if (ohneText.length) {
      var roh = el('section', 'antrag-block roh-block');
      roh.setAttribute('aria-labelledby', 'kopf-roh');
      var h2r = el('h2', 'block-titel',
        (leicht ? 'Noch ohne Erklärung' : 'Noch ohne Zusammenfassung') + ' (' + ohneText.length + ')');
      h2r.id = 'kopf-roh';
      roh.appendChild(h2r);
      roh.appendChild(el('p', 'block-hinweis', leicht
        ? 'Hier steht nur der Titel aus dem Rats-Info-Portal. Klicken Sie darauf, dann sehen Sie das Original.'
        : 'Amtlicher Titel aus dem Ratsinfoportal. Ein Klick öffnet den Antrag dort.'));
      var ul = el('ul', 'roh-liste');
      ohneText.slice(0, zeigeRoh).forEach(function (a) { ul.appendChild(antragZeile(a)); });
      roh.appendChild(ul);
      if (ohneText.length > zeigeRoh) {
        var restR = ohneText.length - zeigeRoh;
        roh.appendChild(mehrKnopf(
          (leicht ? 'Mehr zeigen' : 'Weitere anzeigen') + ' (' + Math.min(restR, 20) + ' von ' + restR + ')',
          function () {
            var alt = zeigeRoh;
            zeigeRoh += 20;
            baueListe();
            fokusAuf('.roh-titel', alt);
          }));
      }
      listeEl.appendChild(roh);
    }

    document.getElementById('such-status').textContent = suchwoerter.length
      ? (treffer.length === 1 ? '1 Antrag passt zur Suche.' : treffer.length + ' Anträge passen zur Suche.')
      : '';
  }

  /* Kennzahlen ueber die Politik, nicht ueber den Stand dieser Seite. */
  function baueStatRow() {
    var box = document.getElementById('stat-row');
    box.textContent = '';
    var stichtag = new Date(D.abgerufen_am + 'T00:00:00');
    stichtag.setMonth(stichtag.getMonth() - 3);
    var grenze = stichtag.getFullYear() + '-' + String(stichtag.getMonth() + 1).padStart(2, '0') +
      '-' + String(stichtag.getDate()).padStart(2, '0');
    var neu = ALLE.filter(function (a) { return a.datum && a.datum >= grenze; }).length;
    var beraten = ALLE.filter(function (a) { return a.in_beratung; }).length;
    var wartend = ALLE.length - beraten;
    [
      [neu, leicht ? 'neue Anträge in 3 Monaten' : 'neu in den letzten 3 Monaten'],
      [beraten, leicht ? 'schon im Stadtrat beraten' : 'standen auf einer Tagesordnung'],
      [wartend, leicht ? 'warten noch' : 'warten noch auf Beratung'],
    ].forEach(function (paar) {
      var s = el('div');
      s.appendChild(el('div', 'stat-num', String(paar[0])));
      s.appendChild(el('div', 'stat-label', paar[1]));
      box.appendChild(s);
    });
  }

  function texteAnwenden() {
    document.getElementById('txt-lede').textContent = txt('lede');
    document.getElementById('txt-hinweis').innerHTML = txt('hinweis');
    document.getElementById('suche-label').textContent = txt('sucheLabel');
    document.getElementById('suche').setAttribute('placeholder', txt('suchePlaceholder'));
    document.getElementById('quellen-block').textContent =
      (D.quelle_hinweis || '') + ' Abgerufen am ' + datumDe(D.abgerufen_am) + '.';
  }

  function allesBauen() {
    if (!D || !D.parteien) return;
    baueStatRow();
    baueFilter();
    baueListe();
  }

  allesBauen();
  texteAnwenden();

  var sucheInput = document.getElementById('suche');
  var sucheTimer = null;
  sucheInput.addEventListener('input', function () {
    var wert = sucheInput.value;
    clearTimeout(sucheTimer);
    sucheTimer = setTimeout(function () {
      var begriff = wert.trim().toLowerCase();
      suchwoerter = begriff ? begriff.split(/\s+/) : [];
      zeigeKarten = SCHRITT;
      zeigeRoh = SCHRITT_ROH;
      if (D && D.parteien) { baueFilter(); baueListe(); }
    }, 120);
  });

  var btnLeicht = document.getElementById('btn-leicht');
  btnLeicht.setAttribute('aria-pressed', leicht ? 'true' : 'false');
  btnLeicht.addEventListener('click', function () {
    leicht = !leicht;
    btnLeicht.setAttribute('aria-pressed', leicht ? 'true' : 'false');
    try { localStorage.setItem(LS_KEY_LEICHT, leicht ? '1' : '0'); } catch (err) { /* Storage kann gesperrt sein */ }
    texteAnwenden();
    allesBauen();
  });
})();
