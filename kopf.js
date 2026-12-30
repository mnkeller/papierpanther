/* Geruest aller Seiten: Kopfzeile, Leiste am unteren Rand (Handy), Reiter der
   Themen, Abschnittsleiste langer Seiten, KI-Hinweis.

   Der Aufbau des Portals steht genau einmal, hier in BEREICHE und SEITEN.
   Eine neue Themenseite traegt man in SEITEN ein (und in
   scraper/themen_bauen.py, wegen der Kennzahl); Navigation, Themenseite,
   Suche und "Mehr zu ..." ziehen sie dann von selbst. */
(function () {
  'use strict';

  /* Hauptwege: je einer pro Art von Frage. Bewusst nur fuenf, damit sie am
     Handy dauerhaft unten stehen koennen und das Menue nicht mitwaechst. */
  var WEGE = [
    { id: 'start', href: 'index.html', n: 'Start', l: 'Start',
      bild: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>' },
    { id: 'themen', href: 'themen.html', n: 'Themen', l: 'Themen',
      bild: '<rect x="4" y="4.5" width="6.6" height="6.6"/><rect x="13.4" y="4.5" width="6.6" height="6.6"/><rect x="4" y="13.4" width="6.6" height="6.6"/><rect x="13.4" y="13.4" width="6.6" height="6.6"/>' },
    { id: 'ort', href: 'ort.html', n: 'Vor Ort', l: 'Vor Ort',
      bild: '<path d="M12 20.5s-6.5-5.6-6.5-10.4a6.5 6.5 0 0 1 13 0c0 4.8-6.5 10.4-6.5 10.4Z"/><circle cx="12" cy="10" r="2.3"/>' },
    { id: 'rathaus', href: 'rathaus.html', n: 'Rathaus', l: 'Rat-Haus',
      bild: '<path d="M4 9.5 12 4.5l8 5"/><path d="M4 19.5h16M6.5 10v9M11 10v9M13 10v9M17.5 10v9"/>' },
    { id: 'suche', href: 'suche.html', n: 'Suche', l: 'Suche',
      bild: '<circle cx="10.8" cy="10.8" r="5.8"/><path d="m15.2 15.2 4.8 4.8"/>' }
  ];

  var BEREICHE = {
    geld: { farbe: '#003e59', ton: '#dce8ed', n: 'Geld', l: 'Geld',
      text: 'Wie viel die Stadt hat, wo sie sparen muss und was ihre Unternehmen kosten.',
      text_l: 'Wie viel Geld hat die Stadt? Und wo muss sie sparen?', filter: 'anlass=Geb%C3%BChren%20%26%20Preise' },
    wohnen: { farbe: '#8a4b17', ton: '#f3e5d3', n: 'Wohnen und Bauen', l: 'Wohnen und Bauen',
      text: 'Was Wohnungen kosten, wem sie gehören und wo neue entstehen.',
      text_l: 'Was kostet eine Wohnung? Wo wird neu gebaut?', filter: 'lebenslage=Wohnen%20%26%20Miete' },
    energie: { farbe: '#276344', ton: '#dcebdf', n: 'Energie und Klima', l: 'Energie und Klima',
      text: 'Womit Ingolstadt heizt, wie warm es wird und wie viel Strom von der Sonne kommt.',
      text_l: 'Womit heizen wir? Wie ändert sich das Wetter?', filter: 'anlass=Klima%20%26%20Umwelt' },
    unterwegs: { farbe: '#74356a', ton: '#f3e7f0', n: 'Unterwegs', l: 'Unterwegs',
      text: 'Wie die Menschen in Ingolstadt vorankommen und was zu Fuß erreichbar ist.',
      text_l: 'Wie kommen die Menschen von Ort zu Ort?', filter: 'lebenslage=Unterwegs' }
  };

  /* bereich: Themenbereich oder "rathaus". faden: Frage der Seite "Kurz
     erklaert" (<name>-faden.html). worte: Suchwoerter, die nicht im Titel stehen. */
  var SEITEN = [
    { href: 'haushalt.html', bereich: 'geld', n: 'Haushalt', l: 'Das Geld der Stadt',
      faden: ['Warum reicht das Geld nicht mehr?', 'Warum reicht das Geld nicht mehr?'],
      worte: 'budget steuern gewerbesteuer einnahmen ausgaben schulden kredite kameralistik finanzen' },
    { href: 'hsk.html', bereich: 'geld', n: 'Sparplan', l: 'Spar-Plan',
      faden: ['Wie viel muss weg, und wo geht das überhaupt?', 'Wie viel muss die Stadt sparen?'],
      worte: 'haushaltssicherungskonzept hsk kürzungen einsparungen freiwillige leistungen konsolidierung' },
    { href: 'beteiligungen.html', bereich: 'geld', n: 'Unternehmen der Stadt', l: 'Firmen der Stadt',
      faden: ['Wer bezahlt Bus und Hallenbad?', 'Wer bezahlt Bus und Hallen-Bad?'],
      worte: 'stadtwerke klinikum invg bus bäder eishalle ifg gwg beteiligungsbericht comin glasfaser' },
    { href: 'miete.html', bereich: 'wohnen', n: 'Miete', l: 'Miete', werkzeug: ['Mietspiegel-Rechner', 'Miete ausrechnen'],
      faden: ['Wie entsteht die Grenze für eine Miete?', 'Wie hoch darf die Miete sein?'],
      worte: 'mietspiegel mietpreisbremse rechner kappungsgrenze mieterhöhung wohnung' },
    { href: 'wohnen.html', bereich: 'wohnen', n: 'Wohnen', l: 'Wohnen',
      faden: ['Wem gehören die Wohnungen, und was folgt daraus?', 'Wem gehören die Wohnungen?'],
      worte: 'eigentum leerstand zensus eigentümer wohnungen' },
    { href: 'plaene.html', bereich: 'wohnen', n: 'Baugebiete und Pläne', l: 'Bau-Gebiete und Pläne', werkzeug: ['Pläne suchen', 'Pläne suchen'],
      worte: 'bebauungsplan neubau baugebiet flächennutzungsplan bauen satzung' },
    { href: 'waerme.html', bereich: 'energie', n: 'Wärmeplan', l: 'Wärme-Plan', werkzeug: ['Adresse prüfen', 'Adresse prüfen'],
      faden: ['Womit heizt Ingolstadt, und was will der Wärmeplan?', 'Womit heizt Ingolstadt?'],
      worte: 'fernwärme heizung wärmepumpe gas heizen geg stadtwerke' },
    { href: 'klima.html', bereich: 'energie', n: 'Klima', l: 'Klima',
      faden: ['Was verändert sich, und hält das Tempo mit?', 'Was ändert sich beim Klima?'],
      worte: 'wetter hitze solar photovoltaik ladesäulen elektroauto co2 klimaneutral temperatur' },
    { href: 'mobilitaet.html', bereich: 'unterwegs', n: 'Mobilitätsplan', l: 'Verkehrs-Plan',
      faden: ['Wie ist Ingolstadt unterwegs, und warum so?', 'Wie sind die Menschen in Ingolstadt unterwegs?'],
      worte: 'verkehr auto fahrrad radweg bus bahn unfälle verkehrsentwicklungsplan' },
    { href: 'wege.html', bereich: 'unterwegs', n: 'Deine 15 Minuten', l: 'Deine 15 Minuten', werkzeug: ['Karte öffnen', 'Karte öffnen'],
      worte: 'zu fuß apotheke arzt supermarkt spielplatz erreichbarkeit karte nahversorgung' },
    { href: 'beratungen.html', bereich: 'rathaus', n: 'Alle Beratungen', l: 'Alle Themen aus dem Rat-Haus',
      worte: 'stadtrat ausschuss tagesordnung beschluss filter liste' },
    { href: 'antraege.html', bereich: 'rathaus', n: 'Anträge der Fraktionen', l: 'Anträge der Parteien',
      worte: 'csu spd grüne freie wähler afd linke ödp uwg fdp parteien antrag' },
    { href: 'beteiligen.html', bereich: 'rathaus', n: 'Mitreden', l: 'Mitmachen',
      worte: 'beteiligen bezirksausschuss mängelmelder schlagloch müll beschwerde kontakt bürgerbeteiligung' },
    { href: 'so-funktionierts.html', bereich: '', n: 'So funktioniert’s', l: 'So geht diese Seite',
      worte: 'über das projekt ki quellen papierpanther fabrik' }
  ];

  var seite = (location.pathname.split('/').pop() || 'index.html');
  var btn = document.getElementById('btn-leicht');
  function leicht() { return !!(btn && btn.getAttribute('aria-pressed') === 'true'); }
  function t(o) { return leicht() ? o.l : o.n; }
  function beiSprache(fn) {
    fn();
    if (btn) new MutationObserver(fn).observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
  }
  function mach(tag, klasse, text) {
    var e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    return e;
  }

  var istFaden = /-faden\.html$/.test(seite);
  var thema = SEITEN.filter(function (s) { return s.href === seite.replace('-faden.html', '.html'); })[0] || null;
  var bereich = thema && BEREICHE[thema.bereich] ? thema.bereich : '';
  var weg = bereich ? 'themen' : thema && thema.bereich === 'rathaus' ? 'rathaus'
    : (WEGE.filter(function (w) { return w.href === seite; })[0] || {}).id || '';

  window.PP_PORTAL = { WEGE: WEGE, BEREICHE: BEREICHE, SEITEN: SEITEN, leicht: leicht, beiSprache: beiSprache };

  /* ---------------- Hauptnavigation ---------------- */
  function baueNav(klasse, name) {
    var nav = mach('nav', klasse);
    nav.setAttribute('aria-label', name);
    beiSprache(function () {
      nav.textContent = '';
      WEGE.forEach(function (w) {
        var a = mach('a');
        a.href = w.href;
        a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + w.bild + '</svg>';
        a.appendChild(mach('span', null, t(w)));
        if (w.href === seite) a.setAttribute('aria-current', 'page');
        else if (w.id === weg) a.setAttribute('aria-current', 'true');
        nav.appendChild(a);
      });
    });
    return nav;
  }
  /* Eine einzige Navigation im Dokument. Breite Anzeige: in der Kopfzeile;
     schmale Anzeige: per CSS als feste Leiste am unteren Rand. */
  var kopf = document.querySelector('.site-header .container');
  if (kopf) {
    var nav = baueNav('haupt-nav', 'Hauptnavigation');
    if (btn) kopf.insertBefore(nav, btn); else kopf.appendChild(nav);
    document.body.classList.add('hat-nav');
  }

  /* ---------------- Themenseiten: Brotkrume und Reiter ----------------
     "Kurz erklaert", "Zahlen und Details" und "Schaubild" sind drei Ansichten
     desselben Themas. Frueher standen sie als Knopf im Text, als eigene Seite
     und als Schalter unter der Ueberschrift. */
  var kopfzeile = document.querySelector('.site-header');
  function gehtGrafisch() { return !istFaden && document.getElementById('btn-grafisch'); }
  if (thema && kopfzeile && thema.bereich) {
    document.body.classList.add('hat-reiter');
    var leiste = mach('div', 'thema-leiste');
    if (bereich) leiste.style.setProperty('--b', BEREICHE[bereich].farbe);
    var innen = mach('div', 'innen');
    leiste.appendChild(innen);
    kopfzeile.parentNode.insertBefore(leiste, kopfzeile.nextSibling);

    var baueLeiste = function () {
      innen.textContent = '';
      var krume = mach('nav', 'krume');
      krume.setAttribute('aria-label', 'Sie sind hier');
      var a = mach('a', null, bereich ? 'Themen' : t(WEGE[3]));
      a.href = bereich ? 'themen.html' : 'rathaus.html';
      krume.appendChild(a);
      if (bereich) {
        var b = mach('a', null, t(BEREICHE[bereich]));
        b.href = 'themen.html#' + bereich;
        krume.appendChild(b);
      }
      krume.appendChild(mach('span', null, t(thema)));
      innen.appendChild(krume);

      var reiter = mach('nav', 'reiter');
      reiter.setAttribute('aria-label', leicht() ? 'Ansichten' : 'Ansichten dieses Themas');
      var grafik = document.getElementById('btn-grafisch');
      var grafikAn = !!(grafik && grafik.getAttribute('aria-pressed') === 'true');
      function tab(text, href, aktiv, klick) {
        var r = mach('a', null, text);
        r.href = href;
        if (aktiv) r.setAttribute('aria-current', 'page');
        if (klick) r.addEventListener('click', function (ev) { ev.preventDefault(); klick(); });
        reiter.appendChild(r);
      }
      if (thema.faden) tab(leicht() ? 'Kurz erklärt' : 'Kurz erklärt', thema.href.replace('.html', '-faden.html'), istFaden);
      tab(thema.werkzeug ? (leicht() ? thema.werkzeug[1] : thema.werkzeug[0]) : bereich
        ? (leicht() ? 'Alle Zahlen' : 'Zahlen und Details') : (leicht() ? 'Text' : 'Text'),
        thema.href, !istFaden && !grafikAn,
        !istFaden ? function () { if (grafikAn) document.getElementById('btn-text').click(); } : null);
      if (istFaden || grafik) {
        tab('Schaubild', thema.href + '#grafisch', grafikAn, istFaden ? null : function () { if (!grafikAn) grafik.click(); });
      }
      if (reiter.childNodes.length > 1) innen.appendChild(reiter);
    };
    baueLeiste();
    /* grafik/kern.js laeuft nach dieser Datei; erst dann gibt es den Schalter. */
    document.addEventListener('DOMContentLoaded', function () {
      beiSprache(baueLeiste);
      var g = gehtGrafisch();
      if (g) new MutationObserver(baueLeiste).observe(g, { attributes: true, attributeFilter: ['aria-pressed'] });
    });
  }

  /* ---------------- Hinweisband: am Handy eine Zeile, Rest auf Wunsch ---------------- */
  var band = document.querySelector('.disclaimer, .hinweis-band');
  var bandText = band && band.querySelector('p');
  if (bandText) {
    band.classList.add('band-kurz');
    var mehr = mach('button', 'band-mehr');
    mehr.type = 'button';
    mehr.setAttribute('aria-expanded', 'false');
    bandText.parentNode.appendChild(mehr);
    var bandSchrift = function () {
      mehr.textContent = band.classList.contains('band-kurz') ? 'mehr' : 'weniger';
      mehr.setAttribute('aria-expanded', band.classList.contains('band-kurz') ? 'false' : 'true');
    };
    mehr.addEventListener('click', function () { band.classList.toggle('band-kurz'); bandSchrift(); });
    bandSchrift();
  }

  /* ---------------- Lange Seiten: klebende Abschnittsleiste ----------------
     Zeigt, in welchem Abschnitt man gerade ist, und oeffnet auf Tippen die
     Liste aller Abschnitte. */
  function abschnittsleiste() {
    var haupt = document.querySelector('main');
    if (!haupt || !bereich || istFaden || seite === 'wege.html') return;
    /* Seiten mit Fragen zum Aufklappen sind ihr eigenes Inhaltsverzeichnis. */
    if (haupt.querySelector('.frage')) return;
    var teile = [].slice.call(haupt.querySelectorAll('section[id]')).filter(function (s) {
      return s.querySelector('h2') && !s.querySelector('h2.sr-only');
    });
    if (teile.length < 3) return;
    document.body.classList.add('hat-abschnitte');
    var box = mach('details', 'abschnitte');
    box.style.setProperty('--b', BEREICHE[bereich].farbe);
    var kopfteil = mach('summary');
    var nr = mach('span', 'nr'), name = mach('span', 'name');
    kopfteil.appendChild(nr); kopfteil.appendChild(name);
    box.appendChild(kopfteil);
    var liste = mach('ol');
    box.appendChild(liste);
    var strich = mach('i', 'fortschritt');
    strich.setAttribute('aria-hidden', 'true');
    box.appendChild(strich);
    haupt.parentNode.insertBefore(box, haupt);
    var jetzt = -1;
    function titel(s) { return s.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(); }
    function schreib() {
      nr.textContent = jetzt < 0 ? 'Inhalt' : (jetzt + 1) + '/' + teile.length;
      name.textContent = jetzt < 0 ? (leicht() ? teile.length + ' Teile' : teile.length + ' Abschnitte auf dieser Seite') : titel(teile[jetzt]);
    }
    function fuelle() {
      liste.textContent = '';
      teile.forEach(function (s, i) {
        var li = mach('li'), a = mach('a', null, titel(s));
        a.href = '#' + s.id;
        if (i === jetzt) a.setAttribute('aria-current', 'true');
        a.addEventListener('click', function () { box.open = false; });
        li.appendChild(a); liste.appendChild(li);
      });
      schreib();
    }
    function pruefe() {
      var neu = -1, grenze = innerHeight * .4;
      for (var i = 0; i < teile.length; i++) if (teile[i].getBoundingClientRect().top < grenze) neu = i;
      var b = haupt.getBoundingClientRect(), weg = b.height - innerHeight;
      strich.style.transform = 'scaleX(' + Math.max(0, Math.min(1, weg > 0 ? -b.top / weg : 0)).toFixed(3) + ')';
      if (neu !== jetzt) { jetzt = neu; schreib(); }
    }
    var wartet = false;
    window.addEventListener('scroll', function () {
      if (wartet) return;
      wartet = true;
      requestAnimationFrame(function () { wartet = false; pruefe(); });
    }, { passive: true });
    box.addEventListener('toggle', function () { if (box.open) fuelle(); });
    document.addEventListener('click', function (ev) { if (box.open && !box.contains(ev.target)) box.open = false; });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && box.open) { box.open = false; kopfteil.focus(); } });
    beiSprache(function () { setTimeout(function () { fuelle(); pruefe(); }, 0); });
  }

  /* Am Ende einer Themenseite: die anderen Themen desselben Bereichs. */
  function mehrZumBereich() {
    var haupt = document.querySelector('main');
    if (!haupt || !bereich || istFaden) return;
    var B = BEREICHE[bereich];
    var box = mach('nav', 'mehr-zum-bereich');
    box.style.setProperty('--b', B.farbe);
    box.style.setProperty('--ton', B.ton);
    haupt.appendChild(box);
    beiSprache(function () {
      box.textContent = '';
      box.setAttribute('aria-label', 'Mehr zu ' + t(B));
      box.appendChild(mach('p', 'titel', 'Mehr zu ' + t(B)));
      var ul = mach('ul');
      SEITEN.forEach(function (s) {
        if (s.bereich !== bereich || s === thema) return;
        var li = mach('li'), a = mach('a');
        a.href = s.faden ? s.href.replace('.html', '-faden.html') : s.href;
        a.appendChild(mach('b', null, t(s)));
        a.appendChild(mach('span', null, s.faden ? s.faden[leicht() ? 1 : 0] : s.werkzeug[leicht() ? 1 : 0]));
        li.appendChild(a); ul.appendChild(li);
      });
      var li = mach('li'), a = mach('a');
      a.href = 'beratungen.html#' + B.filter;
      a.appendChild(mach('b', null, leicht() ? 'Aus dem Stadt-Rat' : 'Aus dem Stadtrat'));
      a.appendChild(mach('span', null, leicht() ? 'Darüber hat der Stadt-Rat gesprochen' : 'Beratungen zu diesem Bereich'));
      li.appendChild(a); ul.appendChild(li);
      box.appendChild(ul);
    });
  }

  /* Die Fusszeilen der Seiten stehen im HTML; hier kommt nur der Weg zur
     Erklaerseite dazu, wo er fehlt. */
  var fussLinks = document.querySelector('.site-footer .footer-recht, .site-footer .container, .fuss .container');
  if (fussLinks && seite !== 'so-funktionierts.html' && !document.querySelector('footer a[href="so-funktionierts.html"]')) {
    var wie = mach('a');
    wie.href = 'so-funktionierts.html';
    fussLinks.insertBefore(wie, fussLinks.firstChild);
    beiSprache(function () { wie.textContent = leicht() ? 'So geht diese Seite' : 'So funktioniert’s'; });
  }

  mehrZumBereich();
  abschnittsleiste();

  /* ---------------- Fragen zum Aufklappen (.frage in themenseite.css) ----------------
     Ein Link auf #id oeffnet die Frage, in der das Ziel steckt. Beim Drucken
     stehen alle offen. */
  function oeffneZiel() {
    var id = decodeURIComponent(location.hash.slice(1)), ziel = id && document.getElementById(id);
    if (!ziel || !ziel.closest('.frage')) return;
    for (var d = ziel.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    ziel.scrollIntoView();
  }
  if (document.querySelector('.frage')) {
    window.addEventListener('hashchange', oeffneZiel);
    oeffneZiel();
    var vorDruck = [];
    window.addEventListener('beforeprint', function () {
      vorDruck = [].slice.call(document.querySelectorAll('.frage:not([open])'));
      vorDruck.forEach(function (d) { d.open = true; });
    });
    window.addEventListener('afterprint', function () { vorDruck.forEach(function (d) { d.open = false; }); });
  }

  /* KI-Hinweis ueber der Fusszeile der Themenseiten (Transparenzpflicht AI Act). */
  var fuss = document.querySelector('.site-footer');
  var istThema = !!(thema && thema.bereich) && !istFaden;
  if (fuss && istThema) {
    var hinweis = document.createElement('p');
    hinweis.className = 'ki-hinweis';
    hinweis.style.cssText = 'max-width: 860px; margin: 2rem auto 0; padding: 0 1.5rem; box-sizing: border-box; font-size: .85rem; color: var(--text-faint);';
    var ki = ['<strong>Hinweis:</strong> Die Texte entstehen mit KI-Unterstützung. Ich sehe sie vor der Veröffentlichung durch, trotzdem können Fehler vorkommen. Maßgeblich sind die verlinkten Originalquellen. Fehler dürfen Sie mir gern melden, siehe <a href="impressum.html">Impressum</a>.',
      '<strong>Hinweis:</strong> Die Texte schreibt eine KI mit. Ich lese sie vor dem Veröffentlichen durch. Trotzdem kann ein Fehler drin sein. Richtig ist immer die Original-Quelle. Haben Sie einen Fehler gefunden? Schreiben Sie mir. Die Adresse steht im <a href="impressum.html">Impressum</a>.'];
    /* Diese beiden Seiten zeigen die automatische Liste, die nur zum Teil durchgesehen ist (siehe Impressum). */
    if (seite === 'beratungen.html' || seite === 'antraege.html') {
      ki[0] = ki[0].replace('Ich sehe sie vor der Veröffentlichung durch, trotzdem können Fehler vorkommen.', 'Ich sehe nur einen Teil davon durch, deshalb können Fehler vorkommen.');
      ki[1] = ki[1].replace('Ich lese sie vor dem Veröffentlichen durch. Trotzdem kann ein Fehler drin sein.', 'Ich lese nur einen Teil davon durch. Darum können Fehler drin sein.');
    }
    var setzeHinweis = function () { hinweis.innerHTML = ki[leicht() ? 1 : 0]; };
    setzeHinweis();
    /* Ans Ende von <main>, nicht zwischen <main> und Fusszeile: Inhalt
       ausserhalb jeder Landmarke finden Screenreader-Nutzer nicht, wenn sie
       von Bereich zu Bereich springen. */
    var haupt = document.querySelector('main');
    if (haupt) haupt.appendChild(hinweis); else fuss.parentNode.insertBefore(hinweis, fuss);
    if (btn) new MutationObserver(setzeHinweis).observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
  }

  /* Ziel des Sprunglinks fokussierbar machen, damit der naechste Tab im
     Inhalt weitergeht und nicht wieder in der Kopfzeile. */
  var hauptinhalt = document.getElementById('hauptinhalt');
  if (hauptinhalt && !hauptinhalt.hasAttribute('tabindex')) hauptinhalt.setAttribute('tabindex', '-1');

  /* Breite Diagramme und Tabellen scrollen am Handy seitlich in ihrem Rahmen.
     So ein Rahmen muss per Tastatur erreichbar sein, sonst kommt man an den
     abgeschnittenen Teil nicht heran (WCAG 2.1.1). tabindex nur, solange
     wirklich etwas uebersteht — am Desktop waere es ein nutzloser Tab-Stopp. */
  function scrollRahmen() {
    document.querySelectorAll('.diagramm, .svg-scroll, .tabelle-rahmen, [data-scrollbar]').forEach(function (r) {
      var ueber = r.scrollWidth > r.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(r).overflowX);
      if (ueber) {
        if (r.hasAttribute('data-scrollbar')) return;
        r.setAttribute('data-scrollbar', '');
        if (!r.hasAttribute('tabindex')) r.setAttribute('tabindex', '0');
        if (!r.hasAttribute('role')) r.setAttribute('role', 'group');
        if (!r.hasAttribute('aria-label') && !r.hasAttribute('aria-labelledby')) {
          var titel = r.querySelector('.diagramm-titel, caption, h3, h4');
          r.setAttribute('aria-label', (titel ? titel.textContent.trim() + ' – ' : '') + 'seitlich scrollbar');
        }
      } else if (r.hasAttribute('data-scrollbar')) {
        r.removeAttribute('data-scrollbar'); r.removeAttribute('tabindex');
      }
    });
  }
  var scrollTimer = null;
  function scrollRahmenBald() { clearTimeout(scrollTimer); scrollTimer = setTimeout(scrollRahmen, 250); }
  window.addEventListener('load', scrollRahmenBald);
  window.addEventListener('resize', scrollRahmenBald);
  /* Die Seiten zeichnen ihre Diagramme erst nach dem Laden und bei jedem
     Umschalten neu — deshalb auch auf Aenderungen im Inhalt hoeren. */
  if (hauptinhalt && window.MutationObserver) {
    new MutationObserver(scrollRahmenBald).observe(hauptinhalt, { childList: true, subtree: true });
  }
})();
