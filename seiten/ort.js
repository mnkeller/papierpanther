/* Vor Ort: eine Karte und daneben alles, was es zu einer Adresse, einem Ort
   oder einem Bezirk gibt. Drei Zustaende, eine Ergebnisspalte:
     Adresse   Bezirkstermin, Waermeplan, Beratungen, Plaene, Baustellen,
               Unfaelle in der Umgebung
     Bezirk    Termine, neueste Themen, meistberatene Orte
     Ort       alle Beratungen zu dieser Strasse oder Einrichtung
   In die Webadresse kommen nur Bezirk und Ort (#bezirk=IV, #ort=...), nie
   die eingegebene Adresse. */
import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';

const { PP, PP_HILFEN: H, TITELSEITE: T, BEZIRKE: BEZ } = window;
const { L, el, link } = PP;
const $ = (id) => document.getElementById(id);
const NAHE = 500, PLAN_NAHE = 300;                       // Meter Luftlinie
const MY = 111195, MX = 111320 * Math.cos(48.763 * Math.PI / 180);   // Meter je Grad bei Ingolstadt

let I = null;                                            // Suchindex (Orte, Eintraege, Plaene)
let karte = null, karteBereit = false, marke = null;
let zustand = { art: '' };                               // {art: 'adresse'|'bezirk'|'ort', ...}
const an = { orte: true, plaene: false, baustellen: false, unfaelle: false };

PP.texte({
  'disclaimer-text': [
    '<strong>Privates Projekt, kein Angebot der Stadt.</strong> Die Zusammenfassungen entstehen mit KI-Unterstützung und können Fehler enthalten. Verbindlich ist das verlinkte Original.',
    '<strong>Diese Seite ist nicht von der Stadt.</strong> Ein Computer schreibt die Texte. Dabei können Fehler passieren.'],
  'o-h1': ['Vor Ort', 'Vor Ort'],
  'o-unter': ['Straße eingeben oder auf die Karte tippen. Ihre Adresse bleibt in Ihrem Browser.', 'Schreiben Sie Ihre Straße in das Feld. Ihre Adresse bleibt auf Ihrem Gerät.'],
  'o-label': ['Straße und Hausnummer oder ein Ort', 'Ihre Straße und Haus-Nummer'],
  'o-bezirk': ['Oder Stadtbezirk wählen', 'Oder Stadt-Bezirk wählen'],
});

/* ------------------------------------------------------------ Geometrie */
const meter = (lat1, lon1, lat2, lon2) => Math.hypot((lat1 - lat2) * MY, (lon1 - lon2) * MX);
function abstandStrecke(lat, lon, a, b) {                // a, b: [lon, lat]
  const px = (lon - a[0]) * MX, py = (lat - a[1]) * MY, bx = (b[0] - a[0]) * MX, by = (b[1] - a[1]) * MY;
  const q = bx * bx + by * by, t = q ? Math.max(0, Math.min(1, (px * bx + py * by) / q)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}
const abstandLinie = (lat, lon, pts) => pts.reduce((m, p, i) => (i ? Math.min(m, abstandStrecke(lat, lon, pts[i - 1], p)) : m), Infinity);
function linienVon(o) {                                  // Format: data/orte.js, erster Punkt absolut, dann Differenzen
  if (!o.pts) {
    o.pts = (o.linien || []).map((flach) => {
      let a = 0, b = 0;
      const p = [];
      for (let i = 0; i < flach.length; i += 2) { a += flach[i]; b += flach[i + 1]; p.push([b / 1e5, a / 1e5]); }
      return p;
    }).filter((p) => p.length > 1);
  }
  return o.pts;
}
const abstandOrt = (lat, lon, o) => linienVon(o).reduce((m, p) => Math.min(m, abstandLinie(lat, lon, p)), meter(lat, lon, o.lat, o.lon));
const polygone = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const abstandFlaeche = (lat, lon, g) => (PP.inGeometrie(lon, lat, g) ? 0
  : Math.min(...polygone(g).flat().map((ring) => abstandLinie(lat, lon, ring))));
const bezirke = Object.keys(T.bezirke);
const vollerName = (roem) => bezirke.find((b) => b.split('-')[0] === roem) || '';
const flaecheVon = (b) => BEZ.features.find((f) => PP.ROEM[+f.properties.beznr] === b.split('-')[0]);
function bezirkVon(lat, lon) {
  const f = BEZ.features.find((x) => PP.inGeometrie(lon, lat, x.geometry));
  return f ? vollerName(PP.ROEM[+f.properties.beznr]) : '';
}
const rund = (m) => (m < 30 ? L('direkt hier', 'direkt hier') : L('rund ', 'ungefähr ') + Math.round(m / 50 || 1) * 50 + L(' m entfernt', ' Meter weg'));

/* ------------------------------------------------------------ Bausteine der Ergebnisspalte */
const box = $('ort-ergebnis');
function block(titel) {
  const s = el('section', 'block');
  s.appendChild(el('h3', null, titel));
  box.appendChild(s);
  return s;
}
function liste(s, zeilen) {
  const ul = el('ul', 'zeilen');
  zeilen.forEach((z) => ul.appendChild(z));
  s.appendChild(ul);
}
function ortZeile(o, zusatz) {
  const li = el('li'), k = el('button', 'zeile ort-knopf');
  k.type = 'button';
  k.appendChild(el('b', null, o.name));
  k.appendChild(el('span', null, o.eintraege.length + (o.eintraege.length === 1 ? ' Beratung' : ' Beratungen') + (zusatz ? ', ' + zusatz : '')));
  k.addEventListener('click', () => waehleOrt(o, true));
  li.appendChild(k);
  return li;
}
function textZeile(titel, unter, href) {
  const li = el('li'), z = href ? link(href, null, 'zeile') : el('div', 'zeile');
  z.appendChild(el('b', null, titel));
  if (unter) z.appendChild(el('span', null, unter));
  li.appendChild(z);
  return li;
}
function termine(b) {
  const info = T.bezirke[b], s = block(L('Mitreden im Bezirk', 'Mitreden')), kommt = [info.termin, info.versammlung].filter(PP.kommend);
  if (info.termin && PP.kommend(info.termin)) s.appendChild(PP.terminZeile(info.termin, L('Sitzung des Bezirksausschusses', 'Treffen vom Bezirks-Ausschuss'), L('Öffentlich, Sie können zuhören.', 'Sie dürfen zuhören.')));
  if (info.versammlung && PP.kommend(info.versammlung)) s.appendChild(PP.terminZeile(info.versammlung, L('Bürgerversammlung', 'Bürger-Versammlung'), L('Hier können Sie sich selbst zu Wort melden.', 'Dort dürfen Sie selbst etwas sagen.')));
  if (!kommt.length) s.appendChild(el('p', null, L('Der nächste Termin des Bezirksausschusses ist noch nicht veröffentlicht.', 'Der nächste Termin steht noch nicht fest.')));
  s.appendChild(link('beteiligen.html', L('Wer im Bezirksausschuss sitzt', 'Wer ist im Bezirks-Ausschuss?'), 'mehr'));
}
function zurueckKnopf() {
  const k = el('button', 'zurueck', L('Auswahl aufheben', 'Zurück'));
  k.type = 'button';
  k.addEventListener('click', () => { $('adresse').value = ''; $('bezirk').value = ''; setze({ art: '' }, true); zeigeStadt(); });
  return k;
}

/* ------------------------------------------------------------ Ergebnis je Zustand */
const PLANSTAND = { grundsatz: ['Grundsatzbeschluss', 'Die Stadt will hier planen'], aufstellung: ['in Aufstellung', 'Der Plan fängt an'], entwurf: ['Entwurf liegt vor', 'Es gibt einen Entwurf'], satzung: ['beschlossen, noch nicht in Kraft', 'Der Plan ist beschlossen'], kraft: ['in Kraft', 'Der Plan gilt'] };
// Ohne Protokoll ist nur die Beratung belegt
const PLANSTAND_OFFEN = { satzung: ['Satzung beraten', 'Über den Plan wurde gesprochen'], aufstellung: ['Aufstellung beraten', 'Über den Plan wurde gesprochen'], grundsatz: ['Grundsatz beraten', 'Über den Plan wurde gesprochen'] };
const WAERME = {
  netz: ['Fernwärme ist hier vorgesehen', 'Hier ist Fern-Wärme geplant', 'Der Plan hält einen Anschluss für gut machbar. Eine Zusage ist das nicht.', 'Das ist aber kein Versprechen.', '#b8430f'],
  netz_spaeter: ['Fernwärme ist möglich, mit geringer Priorität', 'Fern-Wärme kommt vielleicht später', 'Das Netz müsste erst hierher gebaut werden. Einen Termin gibt es nicht.', 'Das Netz muss erst gebaut werden.', '#dba23a'],
  gas_wp: ['Keine Fernwärme vorgesehen, Gasleitung in der Nähe', 'Hier ist keine Fern-Wärme geplant', 'Im Zielbild heizt hier jedes Haus für sich, vor allem mit einer Wärmepumpe. Was aus dem Gasnetz wird, ist offen.', 'Jedes Haus braucht eine eigene Heizung.', '#2f5f86'],
  einzel: ['Weder Fernwärme noch Gasleitung', 'Hier gibt es keine Fern-Wärme und kein Gas', 'Jedes Haus braucht eine eigene Lösung, im Zielbild vor allem eine Wärmepumpe.', 'Jedes Haus braucht eine eigene Heizung.', '#6b4c93'],
  ohne: ['In keiner Fläche des Wärmeplans', 'Dazu steht nichts im Wärme-Plan', 'Auskunft geben die Stadtwerke oder die Energieberatung.', 'Fragen Sie bitte die Stadt-Werke.', '#8f8779'],
};

const lade = (...dateien) => Promise.all(dateien.map((d) => H.ladeSkript(d)));
const baustellenAktuell = () => window.BAUSTELLEN.liste.filter((b) => !b[5] || b[5] >= PP.heute);
function unfallPunkte() {
  const U = window.UNFAELLE;
  if (!U.fertig) {
    let a = 0, b = 0;
    U.fertig = U.punkte.map((p) => { a += p[0]; b += p[1]; return { lat: a / 1e5, lon: b / 1e5, schwer: p[3] < 3 }; });
  }
  return U.fertig;
}

let lauf = 0;
function zeichneErgebnis() {
  const nr = ++lauf;
  box.textContent = '';
  if (!I) { box.appendChild(el('p', null, L('Daten werden geladen …', 'Bitte warten …'))); return; }
  if (zustand.art === 'adresse') adresseZeigen(nr);
  else if (zustand.art === 'bezirk') bezirkZeigen();
  else if (zustand.art === 'ort') ortZeigen();
  else {
    const s = block(L('Orte, über die am häufigsten beraten wurde', 'Über diese Orte wurde oft gesprochen'));
    liste(s, I.orte.slice(0, 8).map((o) => ortZeile(o)));
  }
}

function kopf(titel, lage) {
  box.appendChild(el('h2', null, titel));
  if (lage) box.appendChild(el('p', 'lage', lage));
  box.appendChild(zurueckKnopf());
}

function bezirkZeigen() {
  const b = zustand.bezirk, nr = b.split('-')[0];
  kopf(L('Bezirk ', 'Stadt-Bezirk ') + PP.bezirkName(b));
  termine(b);
  const s = block(L('Zuletzt Thema im Bezirk', 'Das war zuletzt Thema'));
  const neu = I.eintraege.filter((e) => e.bezirke.includes(b) && !e.nurTitel).slice(0, 5);
  liste(s, neu.map((e) => PP.eintragZeile(e)));
  s.appendChild(link('beratungen.html#bezirk=' + nr, L('Alle Beratungen aus dem Bezirk', 'Alle Themen aus dem Bezirk'), 'mehr'));
  const f = flaecheVon(b).geometry, orte = I.orte.filter((o) => PP.inGeometrie(o.lon, o.lat, f)).slice(0, 5);
  if (orte.length) liste(block(L('Meistberatene Orte im Bezirk', 'Über diese Orte wurde oft gesprochen')), orte.map((o) => ortZeile(o)));
}

function ortZeigen() {
  const o = zustand.ort, b = bezirkVon(o.lat, o.lon);
  kopf(o.name, b ? L('Bezirk ', 'Stadt-Bezirk ') + PP.bezirkName(b) : '');
  const mit = o.eintraege.filter((e) => !e.nurTitel), ohne = o.eintraege.filter((e) => e.nurTitel);
  const s = block(L('Beratungen zu diesem Ort', 'Was dort Thema war'));
  liste(s, mit.concat(ohne).slice(0, 12).map((e) => PP.eintragZeile(e)));
  s.appendChild(link('beratungen.html#ort=' + encodeURIComponent(o.name), L('Alle mit Zusammenfassung lesen', 'Alle Texte lesen'), 'mehr'));
}

async function adresseZeigen(nr) {
  const { lat, lon, text } = zustand, b = bezirkVon(lat, lon);
  kopf(text, L('Bezirk ', 'Stadt-Bezirk ') + PP.bezirkName(b));
  const warte = el('p', null, L('Umgebung wird geladen …', 'Bitte warten …'));
  box.appendChild(warte);
  try { await lade('data/waerme.js', 'data/plangebiete.js', 'data/baustellen.js', 'data/unfaelle.js'); } catch (err) {
    if (nr === lauf) warte.textContent = 'Die Daten zur Umgebung konnten nicht geladen werden. Bitte laden Sie die Seite neu.';
    return;
  }
  if (nr !== lauf) return;
  warte.remove();

  /* Beratungen in der Umgebung */
  const nah = I.orte.map((o) => [abstandOrt(lat, lon, o), o]).filter((x) => x[0] <= NAHE).sort((x, y) => x[0] - y[0]);
  let s = block(L('In Ihrer Nähe beraten', 'Das war in Ihrer Nähe Thema'));
  if (nah.length) {
    s.appendChild(el('p', null, nah.length + L(nah.length === 1 ? ' Ort im Umkreis von 500 Metern:' : ' Orte im Umkreis von 500 Metern, die nächsten zuerst:', nah.length === 1 ? ' Ort in der Nähe:' : ' Orte in der Nähe:')));
    liste(s, nah.slice(0, 5).map((x) => ortZeile(x[1], rund(x[0]))));
    if (nah.length > 5) {
      const mehr = el('button', 'zurueck', L('Alle ' + nah.length + ' Orte zeigen', 'Alle zeigen')), teil = s;
      mehr.type = 'button';
      mehr.addEventListener('click', () => { teil.querySelector('.zeilen').remove(); mehr.remove(); liste(teil, nah.map((x) => ortZeile(x[1], rund(x[0])))); });
      s.appendChild(mehr);
    }
  } else s.appendChild(el('p', null, L('Im Umkreis von 500 Metern ist kein Ort erfasst, über den beraten wurde.', 'In Ihrer Nähe war kein Ort Thema.')));

  /* Bebauungsplaene: laufende im Umkreis, dazu der geltende an der Adresse selbst */
  const plan = Object.fromEntries(I.plaene.map((p) => [p.nr, p]));
  const plaene = window.PLANGEBIETE.features.map((f) => ({ p: plan[f.properties.nr], m: abstandFlaeche(lat, lon, f.geometry) }))
    .filter((x) => x.p && (x.p.schritt === 'kraft' ? x.m === 0 : x.p.schritt !== 'offen' && x.m <= PLAN_NAHE)).sort((x, y) => x.m - y.m);
  s = block(L('Bebauungspläne', 'Bau-Pläne'));
  const gesehen = new Set(), einmal = plaene.filter((x) => !gesehen.has(x.p.id) && gesehen.add(x.p.id));
  if (einmal.length) {
    liste(s, einmal.slice(0, 6).map((x) => textZeile(x.p.nr + ' ' + x.p.name,
      ((x.p.offen && PLANSTAND_OFFEN[x.p.schritt]) || PLANSTAND[x.p.schritt] || ['', ''])[PP.istLeicht() ? 1 : 0] + (x.m ? ', ' + rund(x.m) : L(', gilt für diese Adresse', ', für Ihre Adresse')).replace(', gilt für', x.p.schritt === 'kraft' ? ', gilt für' : ', betrifft'), 'plaene.html#plan-' + x.p.id)));
  } else s.appendChild(el('p', null, L('Für diese Adresse gibt es im Landesportal keinen Bebauungsplan, und in der Umgebung ist keiner im Verfahren.', 'Hier gibt es keinen Bau-Plan.')));
  s.appendChild(el('p', 'quelle', L('Gebiete: Bauleitpläne Bayern, auf etwa zehn Meter genau. Verbindlich sind die Pläne der Stadt.', 'Die Karte ist nicht ganz genau.')));

  /* Waermeplan */
  const rang = Object.fromEntries(window.WAERME.klassen.map((k, i) => [k, i]));
  const flaeche = window.WAERME.gebiete.features.filter((f) => PP.inGeometrie(lon, lat, f.geometry)).sort((x, y) => rang[x.properties.klasse] - rang[y.properties.klasse])[0];
  const w = WAERME[flaeche ? flaeche.properties.klasse : 'ohne'], feld = el('div', 'waerme-feld');
  s = block(L('Heizen laut Wärmeplan', 'Heizen'));
  feld.style.setProperty('--k', w[4]);
  feld.appendChild(el('b', null, L(w[0], w[1]))); feld.appendChild(el('span', null, L(w[2], w[3])));
  s.appendChild(feld);
  s.appendChild(weiterMitAdresse('waerme.html#adresse-abschnitt', L('Was das für Ihre Heizung heißt', 'Mehr dazu')));

  /* Verkehr: Baustellen und Unfaelle */
  const bau = baustellenAktuell().map((x) => [meter(lat, lon, x[0], x[1]), x]).filter((x) => x[0] <= NAHE).sort((x, y) => x[0] - y[0]);
  s = block(L('Baustellen und Verkehr', 'Baustellen und Verkehr'));
  if (bau.length) liste(s, bau.slice(0, 5).map((x) => textZeile(x[1][2], [x[1][6], x[1][4] > PP.heute ? 'ab ' + H.datum(x[1][4]) : '', x[1][5] ? 'bis ' + H.datum(x[1][5]) : ''].filter(Boolean).join(', '))));
  else if (Date.parse(PP.heute) - Date.parse(window.BAUSTELLEN.stand) > 14 * 864e5) s.appendChild(el('p', null, L('Die gespeicherten Baustellendaten sind älter als 14 Tage. Ob hier gerade gebaut wird, lässt sich daraus nicht sagen.', 'Die Daten zu Baustellen sind alt. Wir wissen nicht, ob hier gerade gebaut wird.')));
  else s.appendChild(el('p', null, L('Keine Baustelle im Umkreis von 500 Metern gemeldet.', 'Es gibt keine Baustelle in der Nähe.')));
  const unf = unfallPunkte().filter((u) => meter(lat, lon, u.lat, u.lon) <= NAHE), schwer = unf.filter((u) => u.schwer).length;
  s.appendChild(el('p', null, L(unf.length + ' Unfälle mit Verletzten im selben Umkreis von ' + window.UNFAELLE.von + ' bis ' + window.UNFAELLE.bis + (schwer ? ', davon ' + schwer + ' mit Schwerverletzten oder Toten.' : '.'),
    'Von ' + window.UNFAELLE.von + ' bis ' + window.UNFAELLE.bis + ' gab es hier ' + unf.length + ' Unfälle mit Verletzten.')));
  s.appendChild(el('p', 'quelle', L('Baustellen: Stadt Ingolstadt, Vorschau für 14 Tage, Stand ' + H.datum(window.BAUSTELLEN.stand) + '. Unfälle: Unfallatlas der Statistischen Ämter, nur polizeilich aufgenommene mit Verletzten.', 'Stand der Baustellen: ' + H.datum(window.BAUSTELLEN.stand))));

  termine(b);

  s = block(L('Weiter mit dieser Adresse', 'Mehr für Ihre Adresse'));
  s.appendChild(weiterMitAdresse('wege.html', L('Was Sie in 15 Minuten zu Fuß erreichen', 'Was ist zu Fuß in der Nähe?')));
  s.appendChild(el('br'));
  s.appendChild(link('ort.html#bezirk=' + b.split('-')[0], L('Alles aus dem Bezirk ', 'Mehr aus dem Stadt-Bezirk ') + PP.bezirkName(b), 'mehr'));
}
function weiterMitAdresse(href, text) {
  const a = link(href, text, 'mehr'), v = zustand;
  a.addEventListener('click', () => PP.adresseUebergeben(v));
  return a;
}

/* ------------------------------------------------------------ Auswahl */
function meldung(text) { $('meldung').textContent = text || ''; $('meldung').hidden = !text; }
function setze(z, ausNutzung) {
  zustand = z;
  meldung('');
  $('bezirk').value = z.art === 'bezirk' ? z.bezirk : '';
  if (z.art !== 'adresse' && z.art !== 'ort') $('adresse').value = '';
  const hash = z.art === 'bezirk' ? '#bezirk=' + z.bezirk.split('-')[0] : z.art === 'ort' ? '#ort=' + encodeURIComponent(z.ort.name) : '';
  if (ausNutzung) try { history.replaceState(null, '', location.pathname + hash); } catch (err) { /* file:// */ }
  zeichneErgebnis();
  zeigeAuswahl();
  if (ausNutzung && z.art) {
    box.focus({ preventScroll: true });
    /* Schmale Anzeige: Karte oben stehen lassen, Ergebnis darunter ins Bild holen */
    const ziel = matchMedia('(max-width: 899px)').matches ? document.querySelector('.ort-karte') : null;
    if (ziel) ziel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else document.documentElement.scrollTop = 0;
  }
}
function waehleAdresse(v, ausNutzung) {
  const b = bezirkVon(v.lat, v.lon);
  if (!b) { meldung(L('Diese Adresse liegt außerhalb der zwölf Stadtbezirke.', 'Diese Adresse ist nicht in Ingolstadt.')); return; }
  PP.gemerkterBezirk(b);
  setze({ art: 'adresse', lat: v.lat, lon: v.lon, text: v.text }, ausNutzung);
  $('adresse').value = v.text;
  flieg([v.lon, v.lat], 15);
}
function waehleBezirk(b, ausNutzung) {
  PP.gemerkterBezirk(b);
  setze({ art: 'bezirk', bezirk: b }, ausNutzung);
  rahmen(polygone(flaecheVon(b).geometry).flatMap((p) => p[0]));
}
function waehleOrt(o, ausNutzung) {
  setze({ art: 'ort', ort: o }, ausNutzung);
  $('adresse').value = o.name;
  const pts = linienVon(o).flat();
  if (pts.length) rahmen(pts, 15.5); else flieg([o.lon, o.lat], 15.5);
}

PP.suchfeld({
  form: $('such'),
  vorladen: () => { PP.ladeAdressen().catch(() => {}); },
  quellen: (q) => PP.ladeAdressen().then((a) => a.vorschlaege(q).slice(0, 6).map((v) => ({ art: L('Adresse', 'Straße'), text: v.text, tun: () => waehleAdresse(v, true) }))
    .concat(I ? PP.filtere(I.orte.filter((o) => o.art !== 's'), q).slice(0, 4).map((o) => ({ art: 'Ort', text: o.name, tun: () => waehleOrt(o, true) })) : [])),
  absenden: (q) => PP.ladeAdressen().then((a) => {
    const v = a.vorschlaege(q)[0], o = I && PP.filtere(I.orte, q)[0];
    if (v) waehleAdresse(v, true);
    else if (o) waehleOrt(o, true);
    else meldung(L('Diese Straße kenne ich nicht. Bitte prüfen Sie die Schreibweise.', 'Diese Straße gibt es hier nicht. Ist sie richtig geschrieben?'));
  }),
});
PP.zeichne(() => {
  const s = $('bezirk'), wert = s.value;
  s.textContent = '';
  const leer = el('option', null, L('Ganz Ingolstadt', 'Ganz Ingolstadt')); leer.value = ''; s.appendChild(leer);
  bezirke.forEach((b) => { const o = el('option', null, PP.bezirkName(b)); o.value = b; s.appendChild(o); });
  s.value = wert;
});
$('bezirk').addEventListener('change', (ev) => { if (ev.target.value) waehleBezirk(ev.target.value, true); else { setze({ art: '' }, true); zeigeStadt(); } });

/* ------------------------------------------------------------ Karte */
const EBENEN = [['orte', 'Beratungen', 'Beratungen', '#00695c'], ['plaene', 'Baupläne im Verfahren', 'Neue Bau-Pläne', '#2f5f86'],
  ['baustellen', 'Baustellen', 'Baustellen', '#b87400'], ['unfaelle', 'Unfälle', 'Unfälle', '#b00e2b']];
const LAGEN = { orte: ['ort-linie', 'ort-linie-klick', 'ort-punkt'], plaene: ['plan-flaeche', 'plan-rand'], baustellen: ['baustelle'], unfaelle: ['unfall'] };
const sammlung = (features) => ({ type: 'FeatureCollection', features });
const merkmal = (geometry, properties) => ({ type: 'Feature', geometry, properties: properties || {} });

function baueEbenen() {
  const g = $('ebenen');
  g.textContent = '';
  EBENEN.forEach(([id, n, l, farbe]) => {
    const k = el('button'), i = el('i');
    k.type = 'button'; k.style.setProperty('--f', farbe);
    k.setAttribute('aria-pressed', an[id] ? 'true' : 'false');
    k.appendChild(i); k.appendChild(document.createTextNode(L(n, l)));
    k.addEventListener('click', () => { an[id] = !an[id]; k.setAttribute('aria-pressed', an[id] ? 'true' : 'false'); zeigeEbene(id); });
    g.appendChild(k);
  });
}
async function zeigeEbene(id) {
  if (!karteBereit) return;
  try {
    if (an[id] && id === 'plaene' && !karte.geladenPlaene) {
      await lade('data/plangebiete.js');
      const plan = Object.fromEntries(I.plaene.map((p) => [p.nr, p]));
      karte.geladenPlaene = true;
      karte.getSource('plaene').setData(sammlung(window.PLANGEBIETE.features.filter((f) => { const p = plan[f.properties.nr]; return p && !['kraft', 'offen'].includes(p.schritt); })
        .map((f) => merkmal(f.geometry, { id: plan[f.properties.nr].id, name: f.properties.nr + ' ' + plan[f.properties.nr].name }))));
    }
    if (an[id] && id === 'baustellen') {
      await lade('data/baustellen.js');
      karte.getSource('baustellen').setData(sammlung(baustellenAktuell().map((b) => merkmal({ type: 'Point', coordinates: [b[1], b[0]] }, { name: b[2] + ': ' + [b[6] || 'Baustelle', b[4] > PP.heute ? 'ab ' + H.datum(b[4]) : '', b[5] ? 'bis ' + H.datum(b[5]) : ''].filter(Boolean).join(', ') }))));
    }
    if (an[id] && id === 'unfaelle') {
      await lade('data/unfaelle.js');
      karte.getSource('unfaelle').setData(sammlung(unfallPunkte().map((u) => merkmal({ type: 'Point', coordinates: [u.lon, u.lat] }, { schwer: u.schwer ? 1 : 0 }))));
    }
  } catch (err) { meldung('Diese Ebene konnte nicht geladen werden.'); return; }
  LAGEN[id].forEach((x) => karte.setLayoutProperty(x, 'visibility', an[id] ? 'visible' : 'none'));
}
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
function flieg(center, zoom) { if (karteBereit) karte.easeTo({ center, zoom, duration: ruhig ? 0 : 700 }); }
function rahmen(pts, maxZoom) {
  if (!karteBereit) return;
  const r = new maplibregl.LngLatBounds();
  pts.forEach((p) => r.extend(p));
  karte.fitBounds(r, { padding: { top: 70, bottom: 40, left: 40, right: 40 }, maxZoom: maxZoom || 15, duration: ruhig ? 0 : 700 });
}
function zeigeStadt() { rahmen(BEZ.features.flatMap((f) => polygone(f.geometry).flatMap((p) => p[0]))); }
function zeigeAuswahl() {
  if (!karteBereit) return;
  const z = zustand;
  if (marke) { marke.remove(); marke = null; }
  if (z.art === 'adresse') marke = new maplibregl.Marker({ color: '#b00e2b' }).setLngLat([z.lon, z.lat]).addTo(karte);
  karte.getSource('auswahl').setData(sammlung(z.art === 'bezirk' ? [flaecheVon(z.bezirk)]
    : z.art === 'ort' ? (linienVon(z.ort).length ? linienVon(z.ort).map((p) => merkmal({ type: 'LineString', coordinates: p })) : [merkmal({ type: 'Point', coordinates: [z.ort.lon, z.ort.lat] })])
      : z.art === 'adresse' ? [merkmal({ type: 'Polygon', coordinates: [Array.from({ length: 65 }, (_, i) => [z.lon + Math.cos(i / 32 * Math.PI) * NAHE / MX, z.lat + Math.sin(i / 32 * Math.PI) * NAHE / MY])] })] : []));
}
function baueKarte() {
  maplibregl.addProtocol('pmtiles', new window.pmtiles.Protocol().tile);
  const basis = new URL('.', location.href).href;
  const lagen = window.basemaps.layers('protomaps', window.basemaps.namedFlavor('light'), { lang: 'de' });
  const vor = (lagen.find((e) => e.type === 'symbol') || {}).id;
  karte = new maplibregl.Map({
    container: 'karte',
    style: { version: 8, glyphs: basis + 'vendor/protomaps/fonts/{fontstack}/{range}.pbf', sprite: basis + 'vendor/protomaps/sprites/light',
      sources: { protomaps: { type: 'vector', url: 'pmtiles://' + basis + 'karten/ingolstadt.pmtiles',
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a> · Protomaps · Pläne: Bauleitpläne Bayern, CC BY-ND 4.0 · Unfallatlas · Stadt Ingolstadt' } },
      layers: lagen },
    center: [11.425, 48.757], zoom: 11.3, minZoom: 10, maxZoom: 18, maxBounds: [[11.20, 48.64], [11.62, 48.87]],
    attributionControl: { compact: true },
    /* Handy: ein Finger scrollt die Seite, zwei bewegen die Karte */
    cooperativeGestures: matchMedia('(pointer: coarse)').matches,
    locale: { 'CooperativeGesturesHandler.MobileHelpText': 'Karte mit zwei Fingern verschieben', 'CooperativeGesturesHandler.WindowsHelpText': 'Strg + Mausrad zum Zoomen',
      'CooperativeGesturesHandler.MacHelpText': '⌘ + Mausrad zum Zoomen', 'NavigationControl.ZoomIn': 'Vergrößern', 'NavigationControl.ZoomOut': 'Verkleinern', 'AttributionControl.ToggleAttribution': 'Quellen anzeigen' },
  });
  karte.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  /* Die Quellenzeile klappt nach der ersten Auswahl ein, sie bleibt ueber das i erreichbar */
  karte.on('movestart', () => { if (zustand.art) document.querySelector('#karte .maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); });
  karte.on('load', () => {
    ['auswahl', 'orte-linien', 'orte-punkte', 'plaene', 'baustellen', 'unfaelle'].forEach((q) => karte.addSource(q, { type: 'geojson', data: sammlung([]) }));
    karte.addSource('bezirke', { type: 'geojson', data: BEZ });
    const zeile = (n) => ['interpolate', ['linear'], ['get', 'n'], 1, 2 * n, 5, 3.5 * n, 15, 5.5 * n, 40, 8 * n];
    karte.addLayer({ id: 'auswahl-flaeche', type: 'fill', source: 'auswahl', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#003e59', 'fill-opacity': 0.05 } }, vor);
    karte.addLayer({ id: 'plan-flaeche', type: 'fill', source: 'plaene', layout: { visibility: 'none' }, paint: { 'fill-color': '#2f5f86', 'fill-opacity': 0.35 } }, vor);
    karte.addLayer({ id: 'plan-rand', type: 'line', source: 'plaene', layout: { visibility: 'none' }, paint: { 'line-color': '#1d4468', 'line-width': 2 } }, vor);
    karte.addLayer({ id: 'bezirke-linie', type: 'line', source: 'bezirke', paint: { 'line-color': '#3d4f59', 'line-width': 1, 'line-opacity': 0.55, 'line-dasharray': [3, 2] } }, vor);
    karte.addLayer({ id: 'ort-linie', type: 'line', source: 'orte-linien', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#00695c', 'line-width': zeile(1), 'line-opacity': 0.75 } }, vor);
    karte.addLayer({ id: 'ort-linie-klick', type: 'line', source: 'orte-linien', paint: { 'line-color': '#000', 'line-width': 18, 'line-opacity': 0 } }, vor);
    karte.addLayer({ id: 'auswahl-linie', type: 'line', source: 'auswahl', paint: { 'line-color': '#003e59', 'line-width': ['case', ['==', ['geometry-type'], 'Polygon'], 2.5, 7] } }, vor);
    karte.addLayer({ id: 'unfall', type: 'circle', source: 'unfaelle', layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 1.8, 15, 4.5], 'circle-color': ['case', ['==', ['get', 'schwer'], 1], '#6d0718', '#b00e2b'], 'circle-opacity': 0.6 } }, vor);
    karte.addLayer({ id: 'ort-punkt', type: 'circle', source: 'orte-punkte', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 1, 5, 5, 8, 15, 12, 40, 17], 'circle-color': '#00695c', 'circle-opacity': 0.85, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    karte.addLayer({ id: 'baustelle', type: 'circle', source: 'baustellen', layout: { visibility: 'none' }, paint: { 'circle-radius': 7, 'circle-color': '#e09a1a', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    karte.addLayer({ id: 'auswahl-punkt', type: 'circle', source: 'auswahl', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 13, 'circle-color': '#003e59', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });

    const tipp = new maplibregl.Popup({ closeButton: false, offset: 12 });
    const klickbar = () => ['baustelle', 'ort-punkt', 'ort-linie-klick', 'plan-flaeche'].filter((x) => karte.getLayoutProperty(x, 'visibility') !== 'none');
    karte.on('mousemove', (e) => { karte.getCanvas().style.cursor = karte.queryRenderedFeatures(e.point, { layers: klickbar() }).length ? 'pointer' : ''; });
    karte.on('click', (e) => {
      tipp.remove();
      const f = karte.queryRenderedFeatures(e.point, { layers: klickbar() })[0];
      if (!f) {
        const b = bezirkVon(e.lngLat.lat, e.lngLat.lng);
        if (b && I) waehleBezirk(b, true);
      } else if (f.layer.id.startsWith('ort')) waehleOrt(I.orte.find((o) => o.i === f.properties.i), true);
      else {
        const inhalt = el('div', null, f.properties.name);
        if (f.properties.id) { inhalt.appendChild(el('br')); inhalt.appendChild(link('plaene.html#plan-' + f.properties.id, L('Steckbrief ansehen', 'Mehr zum Plan'))); }
        tipp.setLngLat(e.lngLat).setDOMContent(inhalt).addTo(karte);
      }
    });
    karteBereit = true;
    if (I) fuelleKarte();
  });
}
function fuelleKarte() {
  const punkt = (o) => !linienVon(o).length;
  karte.getSource('orte-punkte').setData(sammlung(I.orte.filter(punkt).map((o) => merkmal({ type: 'Point', coordinates: [o.lon, o.lat] }, { i: o.i, n: o.eintraege.length }))));
  karte.getSource('orte-linien').setData(sammlung(I.orte.filter((o) => !punkt(o)).map((o) => merkmal({ type: 'MultiLineString', coordinates: linienVon(o) }, { i: o.i, n: o.eintraege.length }))));
  Object.keys(an).forEach(zeigeEbene);
  zeigeAuswahl();
  const z = zustand;
  if (z.art === 'adresse') flieg([z.lon, z.lat], 15);
  else if (z.art === 'bezirk') rahmen(polygone(flaecheVon(z.bezirk).geometry).flatMap((p) => p[0]));
  else if (z.art === 'ort') { const p = linienVon(z.ort).flat(); if (p.length) rahmen(p, 15.5); else flieg([z.ort.lon, z.ort.lat], 15.5); }
  else zeigeStadt();
}

/* ------------------------------------------------------------ Start */
function ausAdresszeile() {
  const m = location.hash.match(/^#(bezirk|ort|ebene)=(.+)$/);
  if (!m) return false;
  let wert = '';
  try { wert = decodeURIComponent(m[2]); } catch (err) { return false; }
  if (m[1] === 'bezirk' && vollerName(wert)) { waehleBezirk(vollerName(wert)); return true; }
  if (m[1] === 'ort') { const o = I.orte.find((x) => x.name === wert); if (o) { waehleOrt(o); return true; } }
  if (m[1] === 'ebene' && wert === 'plaene') { an.plaene = an.baustellen = true; an.orte = false; baueEbenen(); }
  return false;
}
PP.zeichne(baueEbenen);
PP.zeichne(zeichneErgebnis);
try { baueKarte(); } catch (err) {
  $('karte').textContent = '';
  $('karte').appendChild(el('p', 'karte-fehler', L('Ihr Browser kann die Karte nicht anzeigen. Die Suche funktioniert trotzdem.', 'Die Karte geht hier nicht. Die Suche geht trotzdem.')));
}
PP.ladeIndex().then((x) => {
  I = x;
  let v = null;
  try { v = JSON.parse(sessionStorage.getItem(PP.SS_ADRESSE)); sessionStorage.removeItem(PP.SS_ADRESSE); } catch (err) { /* keine Uebergabe */ }
  if (v && v.text && isFinite(v.lat) && isFinite(v.lon)) waehleAdresse(v);
  else if (!ausAdresszeile()) {
    const b = PP.gemerkterBezirk();
    if (T.bezirke[b] && !location.hash) waehleBezirk(b); else zeichneErgebnis();
  }
  if (karteBereit) fuelleKarte();
}).catch(() => { box.textContent = 'Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.'; });
window.addEventListener('hashchange', () => { if (I && ausAdresszeile()) box.focus({ preventScroll: true }); });
