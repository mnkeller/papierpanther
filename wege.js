/* Deine 15 Minuten — Erreichbarkeitskarte (wege.html).

   Die Seite beantwortet zuerst eine Frage: Was erreiche ich von hier? Zahl,
   Karte und Liste zeigen dasselbe in denselben drei Farben (RINGE). Alles
   Weitere (Personen im Vergleich, Bezirke, neuer Ort) oeffnet sich erst auf
   Wunsch auf derselben Karte, siehe zeigeBlick().

   Die Wegsuche laeuft hier im Browser auf data/wege-netz.js: Jede Person hat
   eigene Kantengewichte, die bei jedem Umschalten neu berechnet werden.
   Nichts verlaesst das Geraet: Klickpunkt, Adresse und Standort bleiben im
   Browser, die Karte kommt aus karten/ingolstadt.pmtiles von derselben Domain.
   Plan und Herkunft der Werte: WEGE-KARTE-PLAN.md, Abschnitt 4. */
import * as maplibregl from './vendor/maplibre-gl/maplibre-gl.mjs';
import { zeichenSvg, zeichenBild } from './wege-zeichen.js';

/* ------------------------------------------------------------- Konstanten
   Werte je Person und Bedingung stehen in data/wege-personen.json (von Hand
   gepflegt); scraper/wege_bauen.py rechnet mit derselben Datei die Minuten je
   Zensus-Zelle und legt sie als data/wege-personen.js bei. Auf der Seite unter
   „So rechnet die Karte“ als Tabelle offengelegt. */
const WP = window.WEGE_PERSONEN || { personen: {}, reihe: [], bedingungen: {}, allgemein: {} };
const PERSONEN = WP.personen, REIHE = WP.reihe, BEDINGUNGEN = WP.bedingungen;
const BANK_ABSTAND_M = WP.allgemein.bank_abstand_m;   // Ältere: alle 300 m ohne Bank +bank_s Sekunden
const BANK_NAEHE_M = WP.allgemein.bank_naehe_m;       // eine Bank so nah an der Kante zählt als Rastplatz
const STUFEN_MIN = WP.allgemein.stufen_min;
const EINRASTEN_M = WP.allgemein.einrasten_m;         // weiter weg vom nächsten Weg rechnet die Karte nicht
const PUFFER_M = 40;          // erreichbare Fläche: so weit links und rechts des Wegs
const RASTER_M = 12;          // Zellgröße der Fläche
const GLAETTEN_M = 70;        // Rand mit runden Ecken: Flächen werden um so viel geschlossen
const LOCH_MIN_M2 = 40000;    // kleinere Löcher füllen
const INSEL_MIN_M2 = 10000;   // kleinere Inseln weglassen
const START = { lat: 48.76338, lon: 11.42514, name: 'Rathausplatz' };
const NAMEN_LEICHT = {
  supermarkt: 'Supermarkt', baecker: 'Bäcker', apotheke: 'Apotheke', hausarzt: 'Haus-Arzt',
  grundschule: 'Grund-Schule', kita: 'Kita', spielplatz: 'Spiel-Platz', park: 'Park',
  haltestelle: 'Halte-Stelle', bank_post: 'Bank oder Post', buecherei: 'Bücherei', toilette: 'Toilette',
  bolzplatz: 'Bolz-Platz', eis: 'Eis-Diele', kirche: 'Kirche', bahnhof: 'Bahnhof', touristinfo: 'Touristen-Info',
  cafe: 'Café', sehenswuerdigkeit: 'Sehens-Wertes', hotel: 'Hotel', trinkwasser: 'Trink-Wasser', treff: 'Treff-Punkt',
  drogerie: 'Drogerie', kino: 'Kino', fitness: 'Fitness-Studio', leihrad: 'Leih-Fahrrad',
};
/* Drei Farben von nah nach weit, fuer jede Person und Verkehrsart gleich. Dieselben Werte stehen als
   --r5, --r10, --r15 in wege.html. f: Flaeche, s: Zeichen darauf */
const RINGE = [{ f: '#74356a', s: '#ffffff' }, { f: '#a9689d', s: '#ffffff' }, { f: '#dcb9d5', s: '#3d1737' }];
const ALPHA_RING = 0.74;   // die Flaeche liegt unter den Strassen, darf also kraeftig sein
const ALPHA_SCHICHT = 0.36;               // Schichtbild: Fläche (die oberste Schicht deckt)
const ALPHA_RAND = 0.9;                   // Schichtbild: Rand jeder Fläche in ihrer Farbe
const BUS_STUFEN_MIN = [10, 20, 30];      // Mit Bus: Ringe
const BUS_WARTEN_MAX_MIN = 10;            // Warten an der Haltestelle: halber Takt, höchstens so viel
const WEIT_RASTER_M = 24, WEIT_RASTER_MAX = 700;   // Raster fuer Bus und Rad, die weiter reichen
const INSEL_KNOTEN_MIN = WP.allgemein.insel_knoten_min || 0;   // kleinere Netzstuecke: dort rastet niemand ein
const RAD = (WP.verkehrsarten || {}).rad;   // Rad: schieben_kmh, treppe_s, nacht, hitze (gilt Bedingung auch auf dem Rad?)

/* ------------------------------------------------------- Einfache Sprache */
const LS_KEY_LEICHT = 'papierpanther-leichte-sprache';
let leicht = false;
try { leicht = localStorage.getItem(LS_KEY_LEICHT) === '1'; } catch (err) { /* Storage kann gesperrt sein */ }
const t = (normal, l) => (leicht ? l : normal);

const NETZ = window.WEGE_NETZ, ORTE = window.WEGE_ORTE, BEZ = window.BEZIRKE, ADR = window.WEGE_ADRESSEN;
const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------- Ortsnahe Meter
   Wie in scraper/wege_bauen.py: x nach Osten, y nach Norden. */
const LAT0 = 48.7630, LON0 = 11.4250;
const P0 = LAT0 * Math.PI / 180;
const MY = 111132.92 - 559.82 * Math.cos(2 * P0) + 1.175 * Math.cos(4 * P0);
const MX = 111412.84 * Math.cos(P0) - 93.5 * Math.cos(3 * P0);
const zuXY = (lat, lon) => [(lon - LON0) * MX, (lat - LAT0) * MY];
const zuGeo = (x, y) => [LON0 + x / MX, LAT0 + y / MY];   // [lon, lat] wie GeoJSON

/* ------------------------------------------------------------ Netz lesen */
const nK = NETZ.knoten_anzahl, nE = NETZ.kanten_anzahl;
const kx = new Float64Array(nK), ky = new Float64Array(nK);
{
  let a = 0, b = 0;
  for (let i = 0; i < nK; i++) {
    a += NETZ.lat[i]; b += NETZ.lon[i];
    const p = zuXY(a / 1e5, b / 1e5);
    kx[i] = p[0]; ky[i] = p[1];
  }
}
const von = new Int32Array(nE), nach = new Int32Array(nE), laenge = new Float32Array(nE), typ = new Uint16Array(nE);
{
  let v = 0;
  for (let e = 0; e < nE; e++) {
    v += NETZ.von[e];
    von[e] = v; nach[e] = v + NETZ.nach[e]; laenge[e] = NETZ.laenge[e]; typ[e] = NETZ.typ[e];
  }
}

/* Merkmale je Kantentyp (wenige hundert Typen) als Zahlenfelder, damit die
   Gewichte je Person in einem Durchlauf entstehen. */
const C = NETZ.codes;
const code = (feld, wert) => C[feld].indexOf(wert);
const wert = (tt, feld) => tt[NETZ.kanten_felder.indexOf(feld)];
const KLASSE = (k) => code('klasse', k);
const HAUPT = new Set([KLASSE('sammelstrasse'), KLASSE('hauptstrasse')]);
const PFADE = new Set([KLASSE('fussweg'), KLASSE('pfad'), KLASSE('feldweg')]);
const DUNKEL_OHNE_TAG = new Set([KLASSE('pfad'), KLASSE('feldweg')]);
const GESICHERT = new Set([code('querung', 'ampel'), code('querung', 'zebrastreifen')]);
const TYPEN = NETZ.kanten_typen.map((tt) => {
  const klasse = wert(tt, 'klasse'), lit = wert(tt, 'lit'), benannt = wert(tt, 'benannt') === 1;
  return {
    gesperrt: wert(tt, 'gesperrt') === 1,
    treppe: wert(tt, 'treppe') === 1,
    haupt: HAUPT.has(klasse),
    ohneGehweg: HAUPT.has(klasse) && [code('gehweg', 'nein'), code('gehweg', 'separat')].includes(wert(tt, 'gehweg')),
    gesicherteQuerung: GESICHERT.has(wert(tt, 'querung')),
    dunkel: lit === code('lit', 'nein') || (lit === code('lit', 'unbekannt') && DUNKEL_OHNE_TAG.has(klasse)),
    schatten: wert(tt, 'schatten') === 1,
    rollstuhlNein: wert(tt, 'rollstuhl') === code('rollstuhl', 'nein'),
    unbefestigt: wert(tt, 'oberflaeche') === code('oberflaeche', 'unbefestigt'),
    pflaster: wert(tt, 'oberflaeche') === code('oberflaeche', 'pflaster_grob'),
    unbenannterPfad: PFADE.has(klasse) && !benannt,
    unbenannteZufahrt: klasse === KLASSE('erschliessung') && !benannt,
    radSchieben: wert(tt, 'rad') === code('rad', 'schieben'),
    radGesperrt: wert(tt, 'rad') === code('rad', 'gesperrt'),
    einbahn: wert(tt, 'einbahn'),   // 0 nein, 1 nur von -> nach, 2 nur nach -> von (fuers Rad)
  };
});

const KN = (feld) => NETZ.knoten_felder.indexOf(feld);
const querungKnoten = new Uint8Array(nK), bordsteinHoch = new Uint8Array(nK), barriere = new Uint8Array(nK);
for (let i = 0, k = 0; i < NETZ.knoten_merkmale.length; i += 2) {
  k += NETZ.knoten_merkmale[i];
  const tt = NETZ.knoten_typen[NETZ.knoten_merkmale[i + 1]];
  querungKnoten[k] = tt[KN('querung')];
  bordsteinHoch[k] = tt[KN('bordstein')] === code('bordstein', 'hoch') ? 1 : 0;
  barriere[k] = tt[KN('barriere')];
}
const AMPEL = code('querung', 'ampel');

// Nachbarschaft als kompakte Liste (CSR): je Knoten die Kanten, die ihn beruehren
const adjStart = new Int32Array(nK + 1), adjKante = new Int32Array(2 * nE);
for (let e = 0; e < nE; e++) { adjStart[von[e] + 1]++; adjStart[nach[e] + 1]++; }
for (let i = 0; i < nK; i++) adjStart[i + 1] += adjStart[i];
{
  const pos = adjStart.slice(0, nK);
  for (let e = 0; e < nE; e++) { adjKante[pos[von[e]]++] = e; adjKante[pos[nach[e]]++] = e; }
}
// Je Knoten: wie viele Haupt-/Sammelstrassen-Kanten ihn beruehren, eine davon als Bezugsrichtung
const hauptGrad = new Uint8Array(nK), hauptBezug = new Int32Array(nK).fill(-1);
for (let k = 0; k < nK; k++) {
  for (let i = adjStart[k]; i < adjStart[k + 1]; i++) {
    const e = adjKante[i];
    if (TYPEN[typ[e]].haupt) { hauptGrad[k]++; if (hauptBezug[k] < 0) hauptBezug[k] = e; }
  }
}
const anderes = (e, k) => (von[e] === k ? nach[e] : von[e]);
// Seite des Punktes q, von a in Richtung b gesehen: 0 links, 1 rechts
const seite = (a, b, qx, qy) => ((kx[b] - kx[a]) * (qy - ky[a]) - (ky[b] - ky[a]) * (qx - kx[a]) > 0 ? 0 : 1);

/* Gitter fuer „naechster Punkt“: Kanten (zum Einrasten) und Baenke */
const MASCHE = 50;
const schluessel = (i, j) => i * 100003 + j;
const kantenGitter = new Map();
for (let e = 0; e < nE; e++) {
  const a = von[e], b = nach[e];
  for (let i = Math.floor(Math.min(kx[a], kx[b]) / MASCHE); i <= Math.floor(Math.max(kx[a], kx[b]) / MASCHE); i++) {
    for (let j = Math.floor(Math.min(ky[a], ky[b]) / MASCHE); j <= Math.floor(Math.max(ky[a], ky[b]) / MASCHE); j++) {
      const s = schluessel(i, j);
      if (!kantenGitter.has(s)) kantenGitter.set(s, []);
      kantenGitter.get(s).push(e);
    }
  }
}

/* Kreuzungen fuers Rad: Ampelknoten, die hoechstens RAD.kreuzung_m auseinanderliegen (auch ueber
   Ketten), gehoeren zu einer Kreuzung. Eine Route wartet je Kreuzung nur einmal, auch wenn sie
   mehrere ihrer Ampelknoten ueberquert (Haltelinie, Fussgaengerfurt, Gegenrichtung). -1: keine Ampel. */
const kreuzung = new Int32Array(nK).fill(-1);
{
  const R = (RAD && RAD.kreuzung_m) || 0, ampeln = [], gitter = new Map();
  for (let k = 0; k < nK; k++) {
    if (querungKnoten[k] !== AMPEL) continue;
    kreuzung[k] = k;
    ampeln.push(k);
    const s = schluessel(Math.floor(kx[k] / MASCHE), Math.floor(ky[k] / MASCHE));
    if (!gitter.has(s)) gitter.set(s, []);
    gitter.get(s).push(k);
  }
  const wurzel = (i) => { while (kreuzung[i] !== i) { kreuzung[i] = kreuzung[kreuzung[i]]; i = kreuzung[i]; } return i; };
  for (const k of ampeln) {
    const ci = Math.floor(kx[k] / MASCHE), cj = Math.floor(ky[k] / MASCHE);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const m of gitter.get(schluessel(i, j)) || []) {
        if (m !== k && Math.hypot(kx[m] - kx[k], ky[m] - ky[k]) <= R) kreuzung[wurzel(k)] = wurzel(m);
      }
    }
  }
  for (const k of ampeln) kreuzung[k] = wurzel(k);
}

/* Naechste Kante, auf der diese Person einrasten kann (g.einrasten, siehe einrastbar()). */
function naechsteKante(x, y, g) {
  const ci = Math.floor(x / MASCHE), cj = Math.floor(y / MASCHE);
  let best = { d: EINRASTEN_M, e: -1, f: 0 };
  for (let r = 0; r <= EINRASTEN_M / MASCHE + 1; r++) {
    if (best.e >= 0 && best.d < (r - 1) * MASCHE) break;
    for (let i = ci - r; i <= ci + r; i++) {
      for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        for (const e of kantenGitter.get(schluessel(i, j)) || []) {
          if (!g.einrasten[e]) continue;
          const a = von[e], b = nach[e];
          const dx = kx[b] - kx[a], dy = ky[b] - ky[a], q = dx * dx + dy * dy;
          const f = q === 0 ? 0 : Math.max(0, Math.min(1, ((x - kx[a]) * dx + (y - ky[a]) * dy) / q));
          const d = Math.hypot(kx[a] + f * dx - x, ky[a] + f * dy - y);
          if (d < best.d) best = { d, e, f };
        }
      }
    }
  }
  return best.e >= 0 ? best : null;
}

// Kanten ohne Bank in der Naehe (fuer die aeltere Person)
const ohneBank = new Uint8Array(nE).fill(1);
{
  const SITZ = ORTE.kategorien.findIndex((k) => k.id === 'sitzbank');
  const g = new Map();
  for (const o of ORTE.orte) {
    if (o[0] !== SITZ) continue;
    const p = zuXY(o[2], o[3]);
    const s = schluessel(Math.floor(p[0] / MASCHE), Math.floor(p[1] / MASCHE));
    if (!g.has(s)) g.set(s, []);
    g.get(s).push(p);
  }
  const nahe = (x, y) => {
    const ci = Math.floor(x / MASCHE), cj = Math.floor(y / MASCHE);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const p of g.get(schluessel(i, j)) || []) if (Math.hypot(p[0] - x, p[1] - y) <= BANK_NAEHE_M) return true;
    }
    return false;
  };
  for (let e = 0; e < nE; e++) {
    const a = von[e], b = nach[e];
    if (nahe(kx[a], ky[a]) || nahe(kx[b], ky[b]) || nahe((kx[a] + kx[b]) / 2, (ky[a] + ky[b]) / 2)) ohneBank[e] = 0;
  }
}

/* Orte je Kategorie */
const KAT = {};
ORTE.kategorien.forEach((k, i) => { KAT[k.id] = { ...k, nr: i, orte: [] }; });
ORTE.orte.forEach((o, i) => { KAT[ORTE.kategorien[o[0]].id].orte.push(i); });
const HBF = (() => {
  const o = KAT.bahnhof.orte.map((i) => ORTE.orte[i]).find((x) => /hbf|hauptbahnhof/i.test(x[1]));
  return o ? { lat: o[2], lon: o[3] } : { lat: 48.74439, lon: 11.43741 };
})();

/* ----------------------------------------------------------- Wegsuche */
function gewichte(person, bed, art = 'fuss') {
  const p = PERSONEN[person];
  const g = art === 'rad' ? gewichteRad(p, bed) : gewichteFuss(p, bed);
  g.einrasten = einrastbar(g);
  return g;
}

function gewichteFuss(p, bed) {
  const v = p.kmh / 3.6;
  const kante = new Float32Array(nE), knoten = new Float32Array(nK);
  for (let e = 0; e < nE; e++) {
    const m = TYPEN[typ[e]];
    if (m.gesperrt || (m.treppe && p.treppe_s === null) || (p.hindernisse_gesperrt && m.rollstuhlNein)
      || (p.gehweg_noetig && m.ohneGehweg) || (bed.nacht && m.dunkel && p.nachts_gesperrt)) { kante[e] = Infinity; continue; }
    let s = laenge[e] / v;
    if (p.faktor_unbefestigt && m.unbefestigt) s *= p.faktor_unbefestigt;
    if (p.faktor_pflaster && m.pflaster) s *= p.faktor_pflaster;
    if (p.faktor_unbenannt && m.unbenannterPfad) s *= p.faktor_unbenannt;
    if (p.faktor_unbenannt_zufahrt && m.unbenannteZufahrt) s *= p.faktor_unbenannt_zufahrt;
    if (bed.nacht && m.dunkel) s *= BEDINGUNGEN.nacht.faktor_unbeleuchtet;
    if (bed.hitze && !m.schatten) s *= BEDINGUNGEN.hitze.faktor_ohne_schatten;
    if (m.treppe && p.treppe_s) s += p.treppe_s;
    if (p.bank_s && ohneBank[e]) s += laenge[e] / BANK_ABSTAND_M * p.bank_s;
    kante[e] = s;
  }
  for (let i = 0; i < nK; i++) {
    knoten[i] = (p.hindernisse_gesperrt && (bordsteinHoch[i] || barriere[i])) ? Infinity
      : querungKnoten[i] === AMPEL ? p.ampel_s : 0;
  }
  return { v, kante, kanteR: kante, knoten, abbiegen: !!p.nur_gesichert_queren };
}

/* Auf dem Rad: eigenes Tempo (rad_kmh). Gehwege, Fussgaengerzonen und Treppen ohne Freigabe nur
   schiebend, gegen eine Einbahnstrasse ebenfalls; Treppen mit Zuschlag fuers Tragen. Darum zwei
   Richtungen: kante von -> nach, kanteR nach -> von. Wie gewichte_rad() in scraper/wege_bauen.py. */
function gewichteRad(p, bed) {
  const v = p.rad_kmh / 3.6, vs = RAD.schieben_kmh / 3.6;
  const kante = new Float32Array(nE), kanteR = new Float32Array(nE), knoten = new Float32Array(nK);
  for (let e = 0; e < nE; e++) {
    const m = TYPEN[typ[e]];
    if (m.radGesperrt) { kante[e] = kanteR[e] = Infinity; continue; }
    let f = 1;
    if (p.faktor_unbenannt && m.unbenannterPfad) f = p.faktor_unbenannt;
    if (p.faktor_unbenannt_zufahrt && m.unbenannteZufahrt) f = p.faktor_unbenannt_zufahrt;
    if (bed.nacht && m.dunkel) f *= BEDINGUNGEN.nacht.faktor_unbeleuchtet;
    const zu = m.treppe ? RAD.treppe_s : 0, fahren = laenge[e] / v * f + zu, schieben = laenge[e] / vs * f + zu;
    kante[e] = m.radSchieben || m.einbahn === 2 ? schieben : fahren;
    kanteR[e] = m.radSchieben || m.einbahn === 1 ? schieben : fahren;
  }
  for (let i = 0; i < nK; i++) knoten[i] = querungKnoten[i] === AMPEL ? p.ampel_s : 0;
  return { v, kante, kanteR, knoten, abbiegen: false, kreuzung };
}

/* Kanten, auf denen ein Startpunkt einrasten darf: nutzbar und Teil eines Netzstuecks mit mindestens
   INSEL_KNOTEN_MIN Knoten, das diese Person nutzen kann. Kleinere Stuecke sind Inseln, etwa ein
   Bahnsteig, der fuer den Rollstuhl nur ueber Treppen angebunden ist: Wer dort einrastet, kommt
   nirgends hin. Wie einrastbar() in scraper/wege_bauen.py. */
function einrastbar(g) {
  const eltern = new Int32Array(nK);
  for (let i = 0; i < nK; i++) eltern[i] = i;
  const wurzel = (i) => { while (eltern[i] !== i) { eltern[i] = eltern[eltern[i]]; i = eltern[i]; } return i; };
  const offen = (e) => g.kante[e] !== Infinity || g.kanteR[e] !== Infinity;
  for (let e = 0; e < nE; e++) {
    if (offen(e) && g.knoten[von[e]] !== Infinity && g.knoten[nach[e]] !== Infinity) eltern[wurzel(von[e])] = wurzel(nach[e]);
  }
  const groesse = new Int32Array(nK);
  for (let i = 0; i < nK; i++) if (g.knoten[i] !== Infinity) groesse[wurzel(i)]++;
  const gross = (i) => g.knoten[i] !== Infinity && groesse[wurzel(i)] >= INSEL_KNOTEN_MIN;
  const aus = new Uint8Array(nE);
  for (let e = 0; e < nE; e++) aus[e] = offen(e) && (gross(von[e]) || gross(nach[e])) ? 1 : 0;
  return aus;
}

class Haufen {   // Minimum-Heap fuer (Zeit, Nummer)
  constructor() { this.z = []; this.k = []; }
  get leer() { return this.z.length === 0; }
  rein(z, k) {
    const Z = this.z, K = this.k;
    let i = Z.length; Z.push(z); K.push(k);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (Z[p] <= z) break;
      Z[i] = Z[p]; K[i] = K[p]; i = p;
    }
    Z[i] = z; K[i] = k;
  }
  raus() {
    const Z = this.z, K = this.k, z0 = Z[0], k0 = K[0], z = Z.pop(), k = K.pop(), n = Z.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && Z[c + 1] < Z[c]) c++;
        if (Z[c] >= z) break;
        Z[i] = Z[c]; K[i] = K[c]; i = c;
      }
      Z[i] = z; K[i] = k;
    }
    this.zuletzt = k0;
    return z0;
  }
}

/* Startpunkte der Wegsuche: {e, f, d, t0, sx, sy} liegt auf Kante e (Anteil f ab von[e],
   d Meter neben dem Weg), {k, t0} beginnt an Knoten k. t0: Sekunden, die schon vergangen sind. */

/* Dijkstra ueber Knoten (alle Personen ohne Abbiegeregel, Rad). g.kante gilt von -> nach, g.kanteR nach -> von.
   Mit g.kreuzung (Rad) merkt sich jeder Knoten die Kreuzung, an der der beste Weg zuletzt gewartet hat;
   ein weiterer Ampelknoten derselben Kreuzung kostet dann nichts. */
function sucheKnoten(g, starts, grenze) {
  const zeit = new Float64Array(nK).fill(Infinity), besucht = [], ab = new Int32Array(nK).fill(-1);
  const kr = g.kreuzung, gewartet = kr ? new Int32Array(nK).fill(-1) : null;
  const h = new Haufen();
  const setze = (k, z) => { if (z < zeit[k] && z <= grenze) { zeit[k] = z; h.rein(z, k); } };
  for (const st of starts) {
    if (st.k !== undefined) { setze(st.k, st.t0); continue; }
    const e = st.e, weg = (st.t0 || 0) + st.d / g.v;
    setze(von[e], weg + st.f * g.kanteR[e]);
    setze(nach[e], weg + (1 - st.f) * g.kante[e]);
  }
  while (!h.leer) {
    const z = h.raus(), k = h.zuletzt;
    if (z > zeit[k]) continue;
    besucht.push(k);
    for (let i = adjStart[k]; i < adjStart[k + 1]; i++) {
      const kante = adjKante[i], hin = von[kante] === k, m = hin ? nach[kante] : von[kante];
      const warten = kr && kr[m] >= 0 && gewartet[k] === kr[m] ? 0 : g.knoten[m];
      const nz = z + (hin ? g.kante : g.kanteR)[kante] + warten;
      if (nz < zeit[m] && nz <= grenze) {
        zeit[m] = nz; ab[m] = k; h.rein(nz, m);
        if (kr) gewartet[m] = kr[m] >= 0 ? kr[m] : gewartet[k];
      }
    }
  }
  const weg = (k) => { const aus = []; for (; k >= 0; k = ab[k]) aus.push(k); return aus.reverse(); };   // Knoten vom Start bis k
  return { zeit, besucht, weg };
}

/* Dijkstra ueber gerichtete Kanten mit Strassenseite (Kind). Haupt- und
   Sammelstrassen sind oft nur als Mittellinie eingetragen; wer auf ihr
   entlanggeht, ist auf einer Seite (links/rechts der Laufrichtung). Auf die
   andere Seite wechseln — also die Strasse queren — darf das Kind nur an einem
   Knoten mit Ampel oder Zebrastreifen; danach ist die Seite frei waehlbar.
   Zustand: (Kante, Richtung, Seite), Seite 0 links, 1 rechts, 2 frei/abseits.
   Ein Start an einem Knoten (Haltestelle) laeuft mit freier Seite los. */
function sucheKanten(g, starts, grenze) {
  const zs = new Float64Array(6 * nE).fill(Infinity), ab = new Int32Array(6 * nE).fill(-1), bester = new Int32Array(nK).fill(-1);
  const zeit = new Float64Array(nK).fill(Infinity), besucht = [];
  const h = new Haufen();
  const rein = (e, rueck, sei, z, her = -1) => {   // rueck 0: bei nach[e] angekommen, 1: bei von[e]
    const s = (2 * e + rueck) * 3 + sei;
    if (z < zs[s] && z <= grenze) { zs[s] = z; ab[s] = her; h.rein(z, s); }
  };
  for (const st of starts) {
    if (st.k !== undefined) {
      const n = st.k;
      if (st.t0 > grenze) continue;
      if (st.t0 < zeit[n]) { if (zeit[n] === Infinity) besucht.push(n); zeit[n] = st.t0; }
      for (let i = adjStart[n]; i < adjStart[n + 1]; i++) {
        const f = adjKante[i], m = anderes(f, n);
        if (g.kante[f] !== Infinity) rein(f, von[f] === n ? 0 : 1, 2, st.t0 + g.kante[f] + g.knoten[m]);
      }
      continue;
    }
    const e0 = st.e, weg = (st.t0 || 0) + st.d / g.v;
    const s0 = TYPEN[typ[e0]].haupt ? seite(von[e0], nach[e0], st.sx, st.sy) : 2;
    rein(e0, 0, s0, weg + (1 - st.f) * g.kante[e0]);
    rein(e0, 1, s0 === 2 ? 2 : 1 - s0, weg + st.f * g.kante[e0]);
  }
  while (!h.leer) {
    const z = h.raus(), s = h.zuletzt;
    if (z > zs[s]) continue;
    const sei = s % 3, ed = (s - sei) / 3, e = ed >> 1, n = ed & 1 ? von[e] : nach[e], vor = anderes(e, n);
    if (z < zeit[n]) { if (zeit[n] === Infinity) besucht.push(n); zeit[n] = z; bester[n] = s; }
    const te = TYPEN[typ[e]], knotenFrei = GESICHERT.has(querungKnoten[n]);
    for (let i = adjStart[n]; i < adjStart[n + 1]; i++) {
      const f = adjKante[i];
      if (f === e) continue;
      const nz = z + g.kante[f], m = anderes(f, n);
      if (nz === Infinity) continue;
      const tf = TYPEN[typ[f]], frei = knotenFrei || te.gesicherteQuerung || tf.gesicherteQuerung;
      let neu = 2;
      if (!te.haupt && !tf.haupt) {
        // ueber einen Strassenknoten hinweg: nur auf derselben Seite der Strasse
        if (hauptGrad[n] && !frei) {
          const r = hauptBezug[n], b = anderes(r, n);
          if (seite(n, b, kx[vor], ky[vor]) !== seite(n, b, kx[m], ky[m])) continue;
        }
      } else if (!te.haupt && tf.haupt) {
        neu = frei ? 2 : seite(n, m, kx[vor], ky[vor]);           // von der Seite, aus der man kommt
      } else if (te.haupt && tf.haupt) {
        neu = frei || sei === 2 ? 2 : hauptGrad[n] === 2 ? sei : seite(n, m, kx[vor], ky[vor]);
      } else if (!frei && sei !== 2 && seite(vor, n, kx[m], ky[m]) !== sei) {
        continue;                                                  // Abbiegen auf die andere Strassenseite
      }
      rein(f, von[f] === n ? 0 : 1, neu, nz + g.knoten[m], s);
    }
  }
  const weg = (k) => {
    const aus = [];
    for (let z = bester[k]; z >= 0; z = ab[z]) { const ed = (z - z % 3) / 3; aus.push(ed & 1 ? von[ed >> 1] : nach[ed >> 1]); }
    return aus.reverse();
  };
  return { zeit, besucht, weg };
}

function naechsteOrte(g, zeit, ziele, ohne, grenze = STUFEN_MIN[2] * 60) {
  const aus = {};
  for (const kat of ziele) {
    let best = null;
    for (const oi of KAT[kat].orte) {
      if (oi === ohne) continue;
      const o = ORTE.orte[oi];
      for (let j = 0; j < o[5].length; j++) {
        const z = zeit[o[5][j]] + o[6][j] / g.v;
        if (z <= grenze && (!best || z < best.z)) best = { z, oi };
      }
    }
    aus[kat] = best;
  }
  return aus;
}

/* ------------------------------------------------------------ Flaechen
   Zu Fuss: ein gemeinsames quadratisches Raster um den Startpunkt, gross genug
   fuer die schnellste Person samt Puffer und Glaettung. Mit Bus: ein Raster
   ueber alles, was in 30 Minuten erreicht wird. Raster: {z, x0, y1, n, m}
   mit n x n Zellen zu m Metern, x0/y1 linke obere Ecke. */
const R_MAX = 5.0 / 3.6 * STUFEN_MIN[2] * 60 + PUFFER_M + GLAETTEN_M + 4 * RASTER_M;
const N = Math.ceil(2 * R_MAX / RASTER_M);
const _punkte = {};
function punkteFuer(m) {   // Zellversatz im Puffer mit Abstand, je Zellweite
  if (!_punkte[m]) {
    const r = Math.ceil(PUFFER_M / m), aus = [];
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const d = Math.hypot(di, dj) * m;
      if (d <= PUFFER_M) aus.push([di, dj, d]);
    }
    _punkte[m] = aus;
  }
  return _punkte[m];
}
const rasterNeu = (x0, y1, n, m) => ({ z: new Float32Array(n * n).fill(Infinity), x0, y1, n, m });
const zelleVon = (r, x, y) => Math.floor((r.y1 - y) / r.m) * r.n + Math.floor((x - r.x0) / r.m);

function tupfe(r, g, x, y, t0) {
  const ci = Math.floor((x - r.x0) / r.m), cj = Math.floor((r.y1 - y) / r.m), n = r.n;
  for (const [di, dj, d] of punkteFuer(r.m)) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= n || j >= n) continue;
    const tt = t0 + d / g.v, c = j * n + i;
    if (tt < r.z[c]) r.z[c] = tt;
  }
}
function tupfeWege(r, g, zeit, besucht, grenze) {
  const fertig = new Uint8Array(nE);
  for (const k of besucht) {
    for (let i = adjStart[k]; i < adjStart[k + 1]; i++) {
      const e = adjKante[i];
      if (fertig[e]) continue;
      fertig[e] = 1;
      const ce = g.kante[e], cr = g.kanteR[e];
      if (ce === Infinity) continue;   // gesperrt ist eine Kante immer in beide Richtungen
      const a = von[e], b = nach[e], za = zeit[a], zb = zeit[b];
      const schritte = Math.max(1, Math.ceil(Math.hypot(kx[b] - kx[a], ky[b] - ky[a]) / r.m));
      for (let s = 0; s <= schritte; s++) {
        const f = s / schritte, tt = Math.min(za + f * ce, zb + (1 - f) * cr);
        if (tt <= grenze) tupfe(r, g, kx[a] + f * (kx[b] - kx[a]), ky[a] + f * (ky[b] - ky[a]), tt);
      }
    }
  }
}
function zeitRaster(g, such, sx, sy) {
  const r = rasterNeu(sx - R_MAX, sy + R_MAX, N, RASTER_M);
  tupfeWege(r, g, such.zeit, such.besucht, STUFEN_MIN[2] * 60);
  tupfe(r, g, sx, sy, 0);
  return r;
}

/* Quadrierter Abstand jeder Zelle zur naechsten Zelle mit maske == 1
   (Felzenszwalb/Huttenlocher, zwei Durchlaeufe zu je einer Dimension). */
const GROSS = 1e20;
let _f, _d, _v, _zz, _platz = 0;
function abstand1(n) {
  let k = 0; _v[0] = 0; _zz[0] = -GROSS; _zz[1] = GROSS;
  for (let q = 1; q < n; q++) {
    let s = ((_f[q] + q * q) - (_f[_v[k]] + _v[k] * _v[k])) / (2 * q - 2 * _v[k]);
    while (s <= _zz[k]) { k--; s = ((_f[q] + q * q) - (_f[_v[k]] + _v[k] * _v[k])) / (2 * q - 2 * _v[k]); }
    k++; _v[k] = q; _zz[k] = s; _zz[k + 1] = GROSS;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (_zz[k + 1] < q) k++;
    _d[q] = (q - _v[k]) * (q - _v[k]) + _f[_v[k]];
  }
}
function abstand2(maske, n) {
  if (n > _platz) { _platz = n; _f = new Float64Array(n); _d = new Float64Array(n); _v = new Int32Array(n); _zz = new Float64Array(n + 1); }
  const d = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) _f[j] = maske[j * n + i] ? 0 : GROSS;
    abstand1(n);
    for (let j = 0; j < n; j++) d[j * n + i] = _d[j];
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) _f[i] = d[j * n + i];
    abstand1(n);
    for (let i = 0; i < n; i++) d[j * n + i] = _d[i];
  }
  return d;
}

/* Zusammenhaengende Gebiete (4er-Nachbarschaft) mit wert: zu kleine umschalten.
   Bei Loechern zaehlen nur Gebiete, die den Rand nicht beruehren. */
let _schlange = new Int32Array(0);
function kleineGebiete(maske, wert, minZellen, behalte, n) {
  if (_schlange.length < n * n) _schlange = new Int32Array(n * n);
  const gesehen = new Uint8Array(n * n);
  for (let s = 0; s < n * n; s++) {
    if (gesehen[s] || maske[s] !== wert) continue;
    let kopf = 0, ende = 0, rand = false, haltet = false;
    _schlange[ende++] = s; gesehen[s] = 1;
    while (kopf < ende) {
      const c = _schlange[kopf++], i = c % n, j = (c / n) | 0;
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) rand = true;
      if (c === behalte) haltet = true;
      if (i > 0 && !gesehen[c - 1] && maske[c - 1] === wert) { gesehen[c - 1] = 1; _schlange[ende++] = c - 1; }
      if (i < n - 1 && !gesehen[c + 1] && maske[c + 1] === wert) { gesehen[c + 1] = 1; _schlange[ende++] = c + 1; }
      if (j > 0 && !gesehen[c - n] && maske[c - n] === wert) { gesehen[c - n] = 1; _schlange[ende++] = c - n; }
      if (j < n - 1 && !gesehen[c + n] && maske[c + n] === wert) { gesehen[c + n] = 1; _schlange[ende++] = c + n; }
    }
    if (ende < minZellen && !rand && !haltet) for (let k = 0; k < ende; k++) maske[_schlange[k]] = 1 - wert;
  }
}

/* Maske glaetten: schliessen (Rand mit runden Ecken), kleine Loecher fuellen,
   kleine Inseln weglassen. Die Insel mit dem Startpunkt bleibt immer; mit Bus
   bleiben auch die Inseln um die Haltestellen (behalte = -1: keine). */
function glaette(maske, startZelle, n, m, inselnLassen) {
  const r2 = (GLAETTEN_M / m) ** 2;
  const zu = abstand2(maske, n), dil = new Uint8Array(n * n);
  for (let c = 0; c < n * n; c++) dil[c] = zu[c] <= r2 ? 0 : 1;   // dil = 1 heisst: ausserhalb der Erweiterung
  const weg = abstand2(dil, n), aus = new Uint8Array(n * n);
  for (let c = 0; c < n * n; c++) aus[c] = weg[c] > r2 ? 1 : 0;
  const zelle = m * m;
  kleineGebiete(aus, 0, LOCH_MIN_M2 / zelle, -1, n);
  if (!inselnLassen) kleineGebiete(aus, 1, INSEL_MIN_M2 / zelle, startZelle, n);
  return aus;
}

function stufenMasken(raster, grenzenS, startZelle, inselnLassen) {
  const n = raster.n;
  if (startZelle === undefined) startZelle = Math.floor(n / 2) * n + Math.floor(n / 2);
  const masken = grenzenS.map((g) => {
    const m = new Uint8Array(n * n);
    for (let c = 0; c < n * n; c++) m[c] = raster.z[c] <= g ? 1 : 0;
    return glaette(m, startZelle, n, raster.m, inselnLassen);
  });
  for (let k = masken.length - 2; k >= 0; k--) {   // innere Stufe liegt immer in der aeusseren
    for (let c = 0; c < n * n; c++) masken[k][c] &= masken[k + 1][c];
  }
  return masken;
}

const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* Bild im Rastermass auf die Kartenleinwand: vergroessert und weich gezeichnet,
   damit der Rand nicht in Zellstufen erscheint. Grosse Raster (Bus) nur doppelt. */
const ROH = document.createElement('canvas');
function aufLeinwand(leinwand, bild, n) {
  const faktor = n > 400 ? 2 : 4;
  ROH.width = n; ROH.height = n;
  ROH.getContext('2d').putImageData(bild, 0, 0);
  leinwand.width = n * faktor; leinwand.height = n * faktor;
  const ctx = leinwand.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'blur(' + faktor * 0.45 + 'px)';
  ctx.drawImage(ROH, 0, 0, leinwand.width, leinwand.height);
  ctx.filter = 'none';
}

/* Drei Ringe: Jede Zelle bekommt die Farbe der innersten Stufe, dazwischen ein weisser Strich.
   masken von innen nach aussen (5, 10, 15 Minuten). */
function maleRinge(leinwand, masken, n) {
  const bild = new ImageData(n, n), d = bild.data, stufe = new Uint8Array(n * n);
  for (let c = 0; c < n * n; c++) stufe[c] = masken[0][c] ? 1 : masken[1][c] ? 2 : masken[2][c] ? 3 : 0;
  const farben = RINGE.map((r) => hexRGB(r.f));
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const c = j * n + i, k = stufe[c];
    if (!k) continue;
    const rand = [stufe[c - 1], stufe[c + 1], stufe[c - n], stufe[c + n]].some((x) => x === 0 || x > k);
    const f = rand ? [255, 255, 255] : farben[k - 1];
    d[4 * c] = f[0]; d[4 * c + 1] = f[1]; d[4 * c + 2] = f[2]; d[4 * c + 3] = Math.round((rand ? 0.85 : ALPHA_RING) * 255);
  }
  aufLeinwand(leinwand, bild, n);
}

/* Schichtbild: Jede Zelle zeigt die oberste (kleinste) Flaeche, die sie
   bedeckt; jede Flaeche bekommt einen schmalen Rand in ihrer Farbe. So bleibt
   die Mitte hell und jede Person auch dort sichtbar, wo Flaechen sich kreuzen. */
function maleSchichten(leinwand, schichten, n) {
  const bild = new ImageData(n, n), d = bild.data;
  const setze = (c, rgb, al) => { d[4 * c] = rgb[0]; d[4 * c + 1] = rgb[1]; d[4 * c + 2] = rgb[2]; d[4 * c + 3] = Math.round(al * 255); };
  for (const s of schichten) {
    const rgb = hexRGB(s.farbe);
    for (let c = 0; c < n * n; c++) if (s.maske[c]) setze(c, rgb, ALPHA_SCHICHT);
  }
  for (const s of schichten) {
    const rgb = hexRGB(s.farbe), m = s.maske;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const c = j * n + i;
      if (m[c] && (!m[c - 1] || !m[c + 1] || !m[c - n] || !m[c + n])) setze(c, rgb, ALPHA_RAND);
    }
  }
  aufLeinwand(leinwand, bild, n);
}

function ecken(raster) {
  const x1 = raster.x0 + raster.n * raster.m, y0 = raster.y1 - raster.n * raster.m;
  return [zuGeo(raster.x0, raster.y1), zuGeo(x1, raster.y1), zuGeo(x1, y0), zuGeo(raster.x0, y0)];
}

/* ------------------------------------------------------------ Mit Bus
   Fussweg zur Haltestelle + Warten (halber Takt, hoechstens 10 Minuten) +
   Fahrt (mit 5 Minuten je Umstieg, aus scraper/oepnv_bauen.py) + Fussweg vom
   Ziel-Halt. Grenze 30 Minuten. Fahrplan: VGI/INVG, CC BY-SA 3.0 DE. */
function rechneBus(person, sx, sy) {
  const B = window.WEGE_BUS, fid = zustand.bus.fenster;
  const g = gewichte(person, zustand.bed);
  const einstieg = naechsteKante(sx, sy, g);
  if (!einstieg) return null;
  const grenze = BUS_STUFEN_MIN[2] * 60 + 1, suche = g.abbiegen ? sucheKanten : sucheKnoten;
  const fuss = suche(g, [{ ...einstieg, t0: 0, sx, sy }], grenze);
  const H = B.haltestellen, takt = B.takt[fid], ziele = B.ziele[fid];
  const an = new Float64Array(H.length).fill(Infinity);
  let genutzt = 0;
  H.forEach((h, o) => {
    if (takt[o] === 255 || !h[3].length) return;
    const hin = Math.min(...h[3].map((k, j) => fuss.zeit[k] + h[4][j] / g.v));
    if (hin > grenze) return;
    genutzt++;
    const ab = hin + Math.min(takt[o] / 2, BUS_WARTEN_MAX_MIN) * 60;
    let d = 0;
    for (const v of ziele[o]) {
      d += Math.floor(v / 32);
      const t = ab + (v % 32) * 60;
      if (t < an[d]) an[d] = t;
    }
  });
  const starts = [];
  H.forEach((h, d) => { if (an[d] < grenze) h[3].forEach((k, j) => starts.push({ k, t0: an[d] + h[4][j] / g.v })); });
  const weiter = starts.length ? suche(g, starts, grenze) : { zeit: new Float64Array(nK).fill(Infinity), besucht: [] };
  const zeit = new Float64Array(nK);
  for (let k = 0; k < nK; k++) zeit[k] = Math.min(fuss.zeit[k], weiter.zeit[k]);
  const besucht = Array.from(new Set(fuss.besucht.concat(weiter.besucht)));
  const raster = rasterUeber(g, zeit, besucht, sx, sy, BUS_STUFEN_MIN[2] * 60);
  return { g, fuss: fuss.zeit, zeit, raster, startZelle: zelleVon(raster, sx, sy), genutzt, angefahren: starts.length / 2 };
}

/* ------------------------------------------------------------- Mit dem Rad
   Dieselbe Wegsuche wie zu Fuss, mit den Gewichten fuers Rad (gewichteRad). Ringe 5, 10, 15 Minuten. */
function rechneRad(person, sx, sy) {
  const g = gewichte(person, bedJetzt(), 'rad');
  const einstieg = naechsteKante(sx, sy, g);
  if (!einstieg) return null;
  const grenze = STUFEN_MIN[2] * 60;
  const such = sucheKnoten(g, [{ ...einstieg, t0: 0, sx, sy }], grenze + 1);
  const raster = rasterUeber(g, such.zeit, such.besucht, sx, sy, grenze);
  return { g, such, raster, startZelle: zelleVon(raster, sx, sy) };
}

/* Raster ueber alles, was bis grenze erreicht wird (Bus und Rad reichen weiter als das feste Fussraster). */
function rasterUeber(g, zeit, besucht, sx, sy, grenze) {
  let x0 = sx, x1 = sx, y0 = sy, y1 = sy;
  for (const k of besucht) {
    if (zeit[k] > grenze) continue;
    if (kx[k] < x0) x0 = kx[k]; if (kx[k] > x1) x1 = kx[k];
    if (ky[k] < y0) y0 = ky[k]; if (ky[k] > y1) y1 = ky[k];
  }
  const rand = PUFFER_M + GLAETTEN_M + 3 * WEIT_RASTER_M, laenge = Math.max(x1 - x0, y1 - y0) + 2 * rand;
  const n = Math.min(WEIT_RASTER_MAX, Math.ceil(laenge / WEIT_RASTER_M)), m = laenge / n;
  const raster = rasterNeu(x0 - rand, y1 + rand, n, m);
  tupfeWege(raster, g, zeit, besucht, grenze);
  tupfe(raster, g, sx, sy, 0);
  return raster;
}

/* -------------------------------------------------------------- Bezirke */
function imRing(lon, lat, ring) {
  let drin = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}
function bezirkVon(lat, lon) {
  for (const f of BEZ.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of polys) {
      if (imRing(lon, lat, p[0]) && !p.slice(1).some((loch) => imRing(lon, lat, loch))) return f.properties;
    }
  }
  return null;
}

/* ------------------------------------------------------------ Adressen */
const norm = (s) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
  .replace(/str\.?(?=\s|$)/g, 'strasse').replace(/[^a-z0-9]+/g, ' ').trim();
const STRASSEN = ADR.strassen.map((s) => {
  const nummern = s[1].split('|'), lat = [], lon = [];
  let a = 0, b = 0;
  for (let i = 0; i < nummern.length; i++) { a += s[2][i]; b += s[3][i]; lat.push(a / 1e5); lon.push(b / 1e5); }
  return { name: s[0], schl: norm(s[0]), nummern, nkey: nummern.map((x) => norm(x).replace(/ /g, '')), lat, lon };
});

function adressVorschlaege(eingabe) {
  const m = eingabe.trim().match(/^(.*?)[\s,]*(\d+\s*[a-zA-Z]?(?:\s*-\s*\d+)?)?$/);
  const strasse = norm(m ? m[1] : eingabe), nr = m && m[2] ? norm(m[2]).replace(/ /g, '') : '';
  if (strasse.length < 3) return [];
  const treffer = STRASSEN.filter((s) => s.schl.includes(strasse))
    .sort((a, b) => (b.schl.startsWith(strasse) - a.schl.startsWith(strasse)) || a.name.localeCompare(b.name, 'de'))
    .slice(0, 8);
  return treffer.map((s) => {
    let i = nr ? s.nkey.indexOf(nr) : -1;
    if (nr && i < 0) {   // naechstliegende Hausnummer
      const z = parseInt(nr, 10);
      i = s.nummern.reduce((best, x, k) => (Math.abs(parseInt(x, 10) - z) < Math.abs(parseInt(s.nummern[best], 10) - z) ? k : best), 0);
    }
    if (i < 0) i = Math.floor(s.nummern.length / 2);
    return { text: s.name + (nr ? ' ' + s.nummern[i] : ''), lat: s.lat[i], lon: s.lon[i] };
  });
}

/* ------------------------------------------------------------- Zustand */
const zustand = {
  start: { lat: START.lat, lon: START.lon, name: START.name },
  ansicht: 'eine',   // eine (mein Punkt), alle (Personen im Vergleich), bezirk
  neuerOrt: false,   // Blick „Ein neuer Ort“: gleiche Rechnung wie „eine“, andere Bedienung
  detail: null,      // Kategorie, deren Kachel aufgeklappt ist
  person: 'erwachsene', bed: { nacht: false, hitze: false },
  bezirk: { person: 'aeltere', kat: 'apotheke', luecken: false, nr: null },
  art: 'fuss',   // Verkehrsart in der Einzelansicht: fuss, bus (zu Fuss und mit Bus) oder rad
  bus: { fenster: 'mo_frueh' },
  wenn: null,   // Ort (Index), dessen Schliessung in der Einzelansicht durchgespielt wird
  neu: { kat: null, setzen: false, ort: null },   // gedachter neuer Ort: Kategorie, Klick-Modus, {lat, lon}
};
let karte = null, kartenBereit = false, letztes = null;
// Rad gibt es nur fuer Personen mit rad_kmh; Bus erst, wenn der Fahrplan geladen ist
const artJetzt = () => (zustand.art === 'rad' && RAD && PERSONEN[zustand.person].rad_kmh ? 'rad'
  : zustand.art === 'bus' && window.WEGE_BUS ? 'bus' : 'fuss');
// Bedingungen, die fuer die gewaehlte Verkehrsart gelten (Hitze nur zu Fuss)
const bedJetzt = () => (zustand.ansicht === 'eine' && artJetzt() === 'rad'
  ? { nacht: zustand.bed.nacht && RAD.nacht, hitze: zustand.bed.hitze && RAD.hitze } : zustand.bed);
const leinwand = document.createElement('canvas');
leinwand.width = leinwand.height = 1;

function rechnePerson(person, sx, sy) {
  const g = gewichte(person, zustand.bed);
  const einstieg = naechsteKante(sx, sy, g);
  if (!einstieg) return null;
  const grenze = STUFEN_MIN[2] * 60 + 1;
  const such = (g.abbiegen ? sucheKanten : sucheKnoten)(g, [{ ...einstieg, t0: 0, sx, sy }], grenze);
  return { g, such, raster: zeitRaster(g, such, sx, sy) };
}

function zieleVon(person) {
  return PERSONEN[person].ziele.concat(bedJetzt().hitze ? ['trinkwasser'] : []);
}

function rechne() {
  const t0 = performance.now();
  const { lat, lon } = zustand.start;
  const [sx, sy] = zuXY(lat, lon);
  const bez = bezirkVon(lat, lon);
  if (zustand.ansicht === 'bezirk') {
    letztes = { bez, bezirk: true };
    zeigePanel();
    zeichneKarte();
    rechneBezirke();
    return;
  }
  if (zustand.ansicht === 'eine' && artJetzt() === 'rad') {
    const r = rechneRad(zustand.person, sx, sy);
    if (!r) {
      letztes = { fehler: true, bez };
    } else {
      const masken = stufenMasken(r.raster, STUFEN_MIN.map((m) => m * 60), r.startZelle);
      maleRinge(leinwand, masken, r.raster.n);
      letztes = { bez, raster: r.raster, g: r.g, zeit: r.such.zeit, weg: r.such.weg, orte: naechsteOrte(r.g, r.such.zeit, zieleVon(zustand.person)), rad: true };
    }
  } else if (zustand.ansicht === 'eine') {
    const r = rechnePerson(zustand.person, sx, sy);
    if (!r) {
      letztes = { fehler: true, bez };
    } else if (artJetzt() === 'bus') {
      const rb = rechneBus(zustand.person, sx, sy), ziele = zieleVon(zustand.person);
      const masken = stufenMasken(rb.raster, BUS_STUFEN_MIN.map((m) => m * 60), rb.startZelle, true);
      maleRinge(leinwand, masken, rb.raster.n);
      const ziel = (zeit, o) => Math.min(...o[3].map((k, j) => zeit[k] + o[4][j] / rb.g.v));
      letztes = { bez, raster: rb.raster, g: r.g, zeit: r.such.zeit, orte: naechsteOrte(r.g, r.such.zeit, ziele),
        bus: { orte: naechsteOrte(rb.g, rb.zeit, ziele, undefined, BUS_STUFEN_MIN[2] * 60), genutzt: rb.genutzt,
          grosse: (ORTE.grosse_ziele || []).map((o) => ({ name: o[0], fuss: ziel(rb.fuss, o), bus: ziel(rb.zeit, o) })) } };
    } else {
      const masken = stufenMasken(r.raster, STUFEN_MIN.map((m) => m * 60));
      maleRinge(leinwand, masken, N);
      letztes = { bez, raster: r.raster, g: r.g, zeit: r.such.zeit, weg: r.such.weg, orte: naechsteOrte(r.g, r.such.zeit, zieleVon(zustand.person)) };
    }
  } else {
    const schichten = [];
    for (const p of REIHE) {
      const r = rechnePerson(p, sx, sy);
      if (!r) continue;
      const maske = stufenMasken(r.raster, [STUFEN_MIN[2] * 60])[0];
      let zellen = 0;
      for (let c = 0; c < N * N; c++) zellen += maske[c];
      schichten.push({ person: p, maske, farbe: PERSONEN[p].farbe, alpha: ALPHA_SCHICHT, km2: zellen * RASTER_M * RASTER_M / 1e6, raster: r.raster });
    }
    schichten.sort((a, b) => b.km2 - a.km2);   // groesste Flaeche unten
    if (schichten.length) maleSchichten(leinwand, schichten, N);
    letztes = schichten.length ? { bez, raster: schichten[0].raster, schichten } : { fehler: true, bez };
  }
  zeigePanel();
  zeichneKarte();
  rechneNeu();
  $('panel').dataset.rechenzeitMs = String(Math.round(performance.now() - t0));
}

const minText = (z) => Math.max(1, Math.ceil(z / 60 - 1e-9)) + ' Min';
/* Alles, was aus fremden Daten stammt und per innerHTML auf die Seite kommt,
   laeuft durch esc(). Ortsnamen kommen aus OpenStreetMap — dort kann jede und
   jeder einen Namen eintragen, auch einen mit HTML darin. Ohne esc() wuerde
   der Browser so einen Namen als Teil der Seite ausfuehren. Die zweite
   Sicherung ist die Content-Security-Policy (keine Inline-Skripte), die
   dritte der Filter beim Bauen (scraper/wege_bauen.py) samt pruefen.py. */
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const katName = (kat) => (leicht ? NAMEN_LEICHT[kat] : KAT[kat].name);
const personName = (p) => t(PERSONEN[p].name, PERSONEN[p].name_l);

const KURZ = { erwachsene: ['Erwachsene', 'Erwachsene'], kind: ['Kind', 'Kind'], aeltere: ['Ältere', 'Ältere'], rollstuhl: ['Rollstuhl', 'Rollstuhl'], besucher: ['Besuch', 'Besuch'] };
const WER = {   // „… erreichen Erwachsene von hier in 15 Minuten“
  erwachsene: 'erreichen Erwachsene', kind: 'erreicht ein Kind', aeltere: 'erreicht eine ältere Person',
  rollstuhl: 'erreicht man mit Rollstuhl oder Kinderwagen',
};
/* Die Blicke neben „mein Punkt“: Ueberschrift und ein Satz */
const BLICKE = {
  alle: [['Wer kommt wie weit?', 'Dieselben 15 Minuten zu Fuß, fünf verschiedene Reichweiten.'], ['Wer kommt wie weit?', 'Alle gehen 15 Minuten zu Fuß.']],
  bezirk: [['Welchem Bezirk fehlt was?', 'So viele Menschen erreichen das Ziel in 15 Minuten zu Fuß.'], ['Wo fehlt etwas?', 'So viele Menschen kommen in 15 Minuten zu Fuß hin.']],
  neu: [['Was würde ein neuer Ort ändern?', 'Wählen Sie, was dazukommen soll, und tippen Sie auf die Karte. Die Punkte zeigen, was es schon gibt.'],
    ['Was wäre mit einem neuen Ort?', 'Wählen Sie etwas aus. Tippen Sie dann auf die Karte. Die Punkte zeigen, was es schon gibt.']],
};
const blickJetzt = () => (zustand.neuerOrt ? 'neu' : zustand.ansicht);

function zeigePanel() {
  const blick = blickJetzt();
  $('ergebnis').hidden = blick !== 'eine';
  $('modus-kopf').hidden = blick === 'eine';
  $('einzel').hidden = blick !== 'eine';
  $('schicht').hidden = blick !== 'alle';
  $('neu-block').hidden = blick !== 'neu';
  $('bezirk-ansicht').hidden = blick !== 'bezirk';
  $('wahl-block').hidden = blick !== 'eine' && blick !== 'neu';
  $('bed-block').hidden = blick === 'bezirk';
  $('art-bus').hidden = blick === 'neu';   // der neue Ort rechnet zu Fuss oder mit dem Rad
  $('hbf').hidden = !(blick === 'eine' && zustand.person === 'besucher');
  if (blick !== 'eine') [$('modus-titel').textContent, $('modus-text').textContent] = BLICKE[blick][leicht ? 1 : 0];
  if (blick === 'eine') { zeigeErgebnis(); zeigeZiele(); zeigeGrosse(); } else if (blick === 'alle') zeigeSchichten();
  zeigeHinweise();
}

function zeigeHinweise() {
  const rad = zustand.ansicht === 'eine' && artJetzt() === 'rad', bus = zustand.ansicht === 'eine' && artJetzt() === 'bus';
  const p = PERSONEN[zustand.person], B = window.WEGE_BUS;
  const f = bus && B.fenster.find((x) => x.id === zustand.bus.fenster);
  $('person-hinweis').innerHTML = rad
    ? t('Mit dem Rad rechnet die Karte mit ' + zahlDE(p.rad_kmh) + ' km/h. Auf Gehwegen und in Fußgängerzonen wird geschoben.', 'Mit dem Fahrrad: Auf dem Geh-Weg schieben Sie.')
    : bus ? t('Mit Bus zählen Gehen, Warten und Fahren zusammen, höchstens 30 Minuten. Fahrplan vom ' +
      f.stichtag.slice(6) + '.' + f.stichtag.slice(4, 6) + '.' + f.stichtag.slice(0, 4) + '.',
      'Mit dem Bus: Sie gehen zur Halte-Stelle. Sie warten. Sie fahren. Alles zusammen höchstens 30 Minuten.')
      : zustand.person === 'erwachsene' ? t('Gerechnet mit 5 km/h.', p.warum_l)
        : t('<strong>' + p.name + '</strong> ' + p.warum + '.', p.warum_l);
  $('bed-hitze').disabled = rad && !RAD.hitze;
  $('hinweis-bed').innerHTML = [
    rad && !RAD.hitze ? t('Mit dem Rad rechnet die Karte ohne Hitze.', 'Mit dem Rad zählt Hitze hier nicht.') : '',
    zustand.bed.nacht ? t('Unbeleuchtete Wege zählen anderthalbfach, für das Kind sind sie gesperrt. Ob ein Weg Licht hat, ist nur an etwa 3.200 von 17.000 Wegen eingetragen.',
      'Wege ohne Licht dauern länger. Die Karte weiß oft nicht, ob ein Weg Licht hat.') : '',
    zustand.bed.hitze && !rad ? t('Wege ohne Schatten dauern hier länger. Der Schatten ist aus Bäumen, Wald und Parks geschätzt. Trinkwasserbrunnen stehen mit auf der Karte.',
      'Wege ohne Schatten dauern länger. Die blauen Punkte sind Trink-Wasser.') : '',
  ].filter(Boolean).join(' ') || t('Dann dauern manche Wege länger.', 'Dann dauern manche Wege länger.');
}

/* Ziele der Person mit Entfernung, in den Stufen der gewaehlten Verkehrsart.
   Mit Bus gilt der schnellere Weg, zu Fuss oder mit Bus. */
function zieleGestuft() {
  const r = letztes, stufen = r.bus ? BUS_STUFEN_MIN : STUFEN_MIN;
  return zieleVon(zustand.person).map((kat) => {
    const a = r.bus ? r.bus.orte[kat] : r.orte[kat];
    return { kat, a, stufe: a ? stufen.findIndex((m) => a.z <= m * 60 + 1e-6) : -1 };
  });
}
const nachZeit = (x, y) => (x.a ? x.a.z : 1e9) - (y.a ? y.a.z : 1e9);

function zeigeErgebnis() {
  const r = letztes, ort = zustand.start.name || t('Punkt auf der Karte', 'Ihr Punkt');
  $('erg-punkte').innerHTML = '';
  if (r.fehler) {
    $('erg-zahl').textContent = '–';
    $('erg-von').textContent = '';
    $('erg-satz').textContent = t('Hier ist kein begehbarer Weg in der Nähe. Bitte näher an eine Straße tippen.', 'Hier ist kein Weg. Bitte tippen Sie näher an eine Straße.');
    $('erg-ort').textContent = '';
    return;
  }
  const alle = zieleGestuft().sort(nachZeit), da = alle.filter((x) => x.a).length;
  const min = r.bus ? BUS_STUFEN_MIN[2] : STUFEN_MIN[2];
  const wie = r.bus ? t('mit Bus', 'mit dem Bus') : r.rad ? t('mit dem Rad', 'mit dem Fahrrad') : t('zu Fuß', 'zu Fuß');
  $('erg-zahl').textContent = da;
  $('erg-von').textContent = t('von ', 'von ') + alle.length;
  $('erg-satz').textContent = t(
    zustand.person === 'besucher' ? 'Zielen für einen Besuch liegen von hier höchstens ' + min + ' Minuten entfernt, gerechnet ' + wie + '.'
      : 'Zielen des Alltags ' + WER[zustand.person] + ' von hier in ' + min + ' Minuten ' + wie + '.',
    'Zielen sind nah. Nah heißt: höchstens ' + min + ' Minuten ' + wie + '.');
  $('erg-punkte').innerHTML = alle.map((x) => (x.a ? '<i style="--f:' + RINGE[x.stufe].f + '"></i>' : '<i class="fehlt"></i>')).join('');
  const M = (window.WEGE_MITTEL || {})[zustand.person], ohne = !r.bus && !r.rad && !zustand.bed.nacht && !zustand.bed.hitze;
  $('erg-ort').innerHTML = '<strong>' + esc(ort) + '</strong>' +
    (r.bez ? t(', Bezirk ', ', Stadt-Bezirk ') + esc(r.bez.bezname) : t(', außerhalb der Stadtbezirke', ', nicht in Ingolstadt')) + '. ' +
    (M && ohne ? t('Im Stadtmittel sind es ' + zahlDE(M.mittel) + '.', 'In der ganzen Stadt sind es im Schnitt etwa ' + Math.round(M.mittel) + '.') : '');
}

function zeigeZiele() {
  const box = $('ziele'), r = letztes;
  box.innerHTML = '';
  if (r.fehler) return;
  const alle = zieleGestuft(), stufen = r.bus ? BUS_STUFEN_MIN : STUFEN_MIN;
  [0, 1, 2, -1].forEach((k) => {
    const teil = alle.filter((x) => x.stufe === k).sort(nachZeit);
    if (!teil.length) return;
    const band = document.createElement('section');
    band.className = k < 0 ? 'band fehlt' : 'band';
    if (k >= 0) { band.style.setProperty('--f', RINGE[k].f); band.style.setProperty('--s', RINGE[k].s); }
    band.innerHTML = '<h3><i aria-hidden="true"></i>' + (k < 0 ? t('Weiter weg als ' + stufen[2] + ' Minuten', 'Zu weit weg')
      : t('Bis ' + stufen[k] + ' Minuten', 'Bis ' + stufen[k] + ' Minuten')) + '</h3>';
    const ul = document.createElement('ul');
    for (const x of teil) {
      const li = document.createElement('li'), b = document.createElement('button'), offen = zustand.detail === x.kat;
      b.type = 'button';
      b.className = 'ziel';
      b.dataset.kat = x.kat;
      b.setAttribute('aria-expanded', offen ? 'true' : 'false');
      b.innerHTML = '<span class="rund">' + zeichenSvg(x.kat) + '</span><span class="name">' + esc(katName(x.kat)).replace('/', '/<wbr>') + '</span>' +
        (x.a ? '<span class="min">' + minText(x.a.z) + '</span>' : '');
      b.addEventListener('click', () => waehleZiel(offen ? null : x.kat));
      li.appendChild(b);
      ul.appendChild(li);
      if (offen) ul.appendChild(detailZeile(x));
    }
    band.appendChild(ul);
    box.appendChild(band);
  });
}

/* Aufgeklappte Kachel: welcher Ort, der Weg dorthin, was ohne ihn waere */
function detailZeile({ kat, a }) {
  const r = letztes, li = document.createElement('li');
  li.className = 'detail';
  const wo = document.createElement('p'), was = document.createElement('p'), knoepfe = document.createElement('div');
  wo.className = 'wo'; knoepfe.className = 'knoepfe';
  const knopf = (text, tun, gedrueckt) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'textknopf'; b.textContent = text;
    if (gedrueckt !== undefined) b.setAttribute('aria-expanded', gedrueckt ? 'true' : 'false');
    b.addEventListener('click', tun);
    knoepfe.appendChild(b);
  };
  li.append(wo, was, knoepfe);
  if (!a) {
    const min = r.bus ? BUS_STUFEN_MIN[2] : STUFEN_MIN[2];
    wo.textContent = katName(kat);
    was.textContent = kat === 'hausarzt'
      ? t('In ' + min + ' Minuten ist von hier keine Hausarztpraxis zu erreichen, die wir kennen. Unsere Liste der Praxen ist nicht vollständig.',
        'Wir kennen hier keinen Haus-Arzt in der Nähe. Manche Praxen fehlen auf der Karte.')
      : kat === 'grundschule'
      ? t('In ' + min + ' Minuten ist von hier keine Grundschule zu erreichen.', 'Hier ist keine Grund-Schule in der Nähe.') +
        (r.bez && +r.bez.beznr === 5 ? t(' Die Grundschule Haunwöhr ist während der Sanierung im Schulzentrum Südwest untergebracht.',
          ' Die Grundschule Haunwöhr wird gerade umgebaut. Die Kinder gehen so lange in das Schul-Zentrum Südwest.') : '')
      : t('In ' + min + ' Minuten ist von hier kein Eintrag dieser Art zu erreichen. Orte, die in OpenStreetMap fehlen, kennt die Karte nicht.',
        'Das ist hier nicht in der Nähe. Manche Orte fehlen auf der Karte.');
    if (kat !== 'trinkwasser') {
      knopf(t('Wem fehlt das noch?', 'Wo fehlt das noch?'), () => {
        zustand.bezirk = { ...zustand.bezirk, person: zustand.person, kat, luecken: false };
        zeigeBlick('bezirk');
      });
      if (kat !== 'haltestelle') knopf(t('Hier einen neuen Ort ausprobieren', 'Einen neuen Ort ausprobieren'), () => { zustand.neu.kat = kat; zeigeBlick('neu'); });
    }
    return li;
  }
  wo.textContent = ORTE.orte[a.oi][1] || katName(kat);
  const fuss = r.orte[kat];
  was.textContent = r.bus && fuss && minText(fuss.z) === minText(a.z)
    ? t(minText(a.z) + ' zu Fuß. Der Bus ist hier nicht schneller.', minText(a.z) + 'uten zu Fuß. Der Bus ist nicht schneller.')
    : r.bus
    ? t(minText(a.z) + ' mit Bus, zu Fuß ' + (fuss ? 'sind es zum nächsten Ort ' + minText(fuss.z) + '.' : 'liegt keiner in 15 Minuten.'),
      minText(a.z) + 'uten. Zu Fuß: ' + (fuss ? minText(fuss.z) + 'uten.' : 'zu weit.'))
    : t(minText(a.z) + (r.rad ? ' mit dem Rad' : ' zu Fuß') + '. Der Weg ist auf der Karte rot eingezeichnet.', minText(a.z) + 'uten. Der rote Strich auf der Karte ist der Weg.');
  if (matchMedia('(max-width: 899px)').matches) knopf(t('Auf der Karte ansehen', 'Auf der Karte ansehen'), () => $('karte').scrollIntoView({ block: 'center', behavior: ruhig() ? 'auto' : 'smooth' }));
  if (!r.bus && !r.rad && kat !== 'trinkwasser') {   // Was-waere-wenn rechnet mit Gehminuten
    const an = zustand.wenn === a.oi;
    knopf(t('Was wäre ohne diesen Ort?', 'Was ist, wenn es das nicht mehr gibt?'), () => { zustand.wenn = an ? null : a.oi; zeigeZiele(); fokusKachel(kat); }, an);
    if (an) li.appendChild(wennZeile(kat, a));
  }
  return li;
}
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fokusKachel = (kat) => { const b = $('ziele').querySelector('[data-kat="' + kat + '"]'); if (b) b.focus({ preventScroll: true }); };

function waehleZiel(kat, vonKarte) {
  zustand.detail = kat;
  zustand.wenn = null;
  zeigeZiele();
  zeichneKarte();
  if (vonKarte) return;
  if (kat) fokusKachel(kat);
}

/* Knoten vom Start zum Ort als Linie; ohne Bus, denn dessen Linienweg kennt die Karte nicht */
function wegLinie(kat) {
  const r = letztes, a = r && r.orte && r.orte[kat];
  if (!a || r.bus || !r.weg) return null;
  const o = ORTE.orte[a.oi];
  let k = -1, best = Infinity;
  o[5].forEach((n, j) => { const z = r.zeit[n] + o[6][j] / r.g.v; if (z < best) { best = z; k = n; } });
  if (k < 0) return null;
  return [[zustand.start.lon, zustand.start.lat], ...r.weg(k).map((n) => zuGeo(kx[n], ky[n])), [o[3], o[2]]];
}

/* Bus: Fahrzeiten zu den grossen Zielen der Stadt */
function zeigeGrosse() {
  const bus = letztes && letztes.bus;
  $('grosse-block').hidden = !bus;
  if (!bus) return;
  const zeit = (z) => (z <= BUS_STUFEN_MIN[2] * 60 ? minText(z) : t('über 30', 'weit'));
  $('grosse').innerHTML = bus.grosse.map((g) => '<li class="zwei-werte"><span>' + esc(g.name) + '</span><span>' + zeit(g.fuss) + '</span><span>' + zeit(g.bus) + '</span></li>').join('');
}

function zeigeSchichten() {
  const ul = $('schichten'), r = letztes;
  ul.innerHTML = '';
  if (r.fehler) {
    ul.innerHTML = '<li class="ziel-fehler">' + t('Hier ist kein begehbarer Weg in der Nähe.', 'Hier ist kein Weg.') + '</li>';
    return;
  }
  const max = Math.max(...r.schichten.map((s) => s.km2));
  for (const s of r.schichten) {   // groesste Reichweite zuerst
    const li = document.createElement('li'), p = PERSONEN[s.person];
    li.innerHTML = '<span class="rund" style="background:' + p.farbe + '">' + zeichenSvg(s.person) + '</span>' +
      '<span class="name">' + personName(s.person) + ' <b>' + s.km2.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' km²</b></span>' +
      '<span class="balken" aria-hidden="true"><i style="width:' + (100 * s.km2 / max).toFixed(1) + '%;background:' + p.farbe + '"></i></span>' +
      '<span class="klein">' + t(p.warum, p.warum_l) + '</span>';
    ul.appendChild(li);
  }
}

/* Zwischen den Blicken wechseln: eine, alle, bezirk, neu */
function zeigeBlick(blick) {
  zustand.neuerOrt = blick === 'neu';
  zustand.ansicht = blick === 'neu' ? 'eine' : blick;
  zustand.detail = zustand.wenn = null;
  zustand.neu.setzen = zustand.neuerOrt && !zustand.neu.ort;   // gleich setzen koennen
  if (zustand.neuerOrt && zustand.art === 'bus') {
    zustand.art = 'fuss';
    document.querySelector('input[name="art"][value="fuss"]').checked = true;
    $('bus-fenster').disabled = $('bus-fenster').hidden = true;
  }
  rechne();
  passeEin();
  $('buehne').scrollIntoView({ block: 'start', behavior: ruhig() ? 'auto' : 'smooth' });
  if (blick !== 'eine') $('modus-titel').focus({ preventScroll: true });
}

/* ------------------------------------------------------ Daten nachladen
   Die Minuten je Zensus-Zelle liegen je Person in einer eigenen Datei und
   kommen erst, wenn eine Ansicht sie braucht; der Feed nur fuer die
   Beschluesse eines angeklickten Bezirks. */
const geladen = {};
// Zellen verweisen auf Ortsnummern in wege-orte.js: nach jedem Datenlauf hier und in wege.html hochsetzen,
// sonst mischt ein Browser alte und neue Dateien.
const STAND_ORTE = '?v=2026-12-28';
function ladeSkript(pfad) {
  if (!geladen[pfad]) {
    geladen[pfad] = new Promise((ok, fehler) => {
      const el = document.createElement('script');
      el.src = pfad;
      el.onload = ok;
      el.onerror = () => { delete geladen[pfad]; fehler(new Error(pfad)); };
      document.head.appendChild(el);
    });
  }
  return geladen[pfad];
}
const zellDaten = (person) => window['WEGE_ZELLEN_' + person.toUpperCase()];
async function ladeZellen(person) {
  await ladeSkript('data/wege-zellen.js');
  await ladeSkript('data/wege-zellen-' + person + '.js' + STAND_ORTE);
  return zellDaten(person);
}
const _dekodiert = {};
function zellFeld(person, kat, feld) {   // n1/n2: Minuten (Uint8), ort1/ort2: Ortsindex (Uint16)
  const k = person + '|' + kat + '|' + feld;
  if (!_dekodiert[k]) {
    const roh = atob(zellDaten(person).kategorien[kat][feld]), b = new Uint8Array(roh.length);
    for (let i = 0; i < roh.length; i++) b[i] = roh.charCodeAt(i);
    _dekodiert[k] = feld.startsWith('ort') ? new Uint16Array(b.buffer) : b;
  }
  return _dekodiert[k];
}
/* Gewicht je Zelle: Einwohner, beim Kind die unter 18-Jaehrigen, bei der
   aelteren Person die ab 65-Jaehrigen (geheim gehaltene Anteile: Stadtmittel). */
const _gewicht = {};
function zellGewicht(art) {
  if (!_gewicht[art]) {
    const Z = window.WEGE_ZELLEN;
    if (art === 'einwohner') {
      _gewicht[art] = Z.einwohner.slice();
    } else {
      let summe = 0, n = 0;
      Z[art].forEach((a, i) => { if (a !== 255) { summe += a * Z.einwohner[i]; n += Z.einwohner[i]; } });
      const mittel = summe / n;
      _gewicht[art] = Z.einwohner.map((e, i) => e * (Z[art][i] === 255 ? mittel : Z[art][i]) / 100);
    }
  }
  return _gewicht[art];
}
const zahlRund = (x) => Math.round(x).toLocaleString('de-DE');
const gewichtWort = (art) => ({
  einwohner: t('Einwohner', 'Menschen'),
  ue65: t('Menschen ab 65', 'ältere Menschen'),
  u18: t('Kinder und Jugendliche unter 18', 'Kinder'),
})[art];

/* ---------------------------------------------------------- Was-waere-wenn
   Vor Ort: dieselbe Wegsuche ohne den Ort. Stadtweit: jede Zelle kennt den
   naechsten und zweitnaechsten Ort; wer diesen Ort als naechsten hat, muesste
   zum zweitnaechsten. Gerechnet bei Tag, ohne Nacht und Hitze. */
function wennStadt(person, kat, oi) {
  const n1 = zellFeld(person, kat, 'n1'), n2 = zellFeld(person, kat, 'n2'), o1 = zellFeld(person, kat, 'ort1');
  const ew = window.WEGE_ZELLEN.einwohner, ab65 = zellGewicht('ue65');
  let N = 0, M = 0, mehr = 0, mitErsatz = 0, raus = 0;
  for (let i = 0; i < o1.length; i++) {
    if (o1[i] !== oi) continue;
    N += ew[i]; M += ab65[i];
    if (n2[i] !== 255) { mehr += ew[i] * (n2[i] - n1[i]); mitErsatz += ew[i]; }
    if (n1[i] <= 15 && n2[i] > 15) raus += ew[i];
  }
  return { N, M, raus, mehr: mitErsatz ? mehr / mitErsatz : null, ohneErsatz: N - mitErsatz };
}

function wennZeile(kat, a) {
  const box = document.createElement('div');
  box.className = 'wenn';
  const neu = naechsteOrte(letztes.g, letztes.zeit, [kat], a.oi)[kat];
  const alt = esc(ORTE.orte[a.oi][1] || katName(kat));
  const vorOrt = document.createElement('p');
  vorOrt.innerHTML = neu
    ? (minText(neu.z) === minText(a.z)
      ? t('Ohne <strong>' + alt + '</strong>: ' + esc(ORTE.orte[neu.oi][1] || katName(kat)) + ', ebenfalls <strong>' + minText(neu.z) + '</strong>.',
        'Ohne ' + alt + ': ' + esc(ORTE.orte[neu.oi][1] || katName(kat)) + '. Das ist genauso nah.')
      : t('Ohne <strong>' + alt + '</strong>: ' + esc(ORTE.orte[neu.oi][1] || katName(kat)) + ', <strong>' + minText(neu.z) + '</strong> statt ' + minText(a.z) + '.',
        'Ohne ' + alt + ': ' + minText(neu.z) + ' statt ' + minText(a.z) + '.'))
    : t('Ohne <strong>' + alt + '</strong> liegt kein solcher Ort mehr in 15 Minuten.', 'Ohne ' + alt + ' ist nichts mehr in der Nähe.');
  const stadt = document.createElement('p');
  stadt.className = 'klein';
  stadt.textContent = t('Rechne stadtweit …', 'Bitte warten …');
  box.append(vorOrt, stadt);
  const person = zustand.person;
  ladeZellen(person).then((P) => {
    if (!P.kategorien[kat]) { stadt.textContent = ''; return; }
    const w = wennStadt(person, kat, a.oi);
    if (!w.N) { stadt.textContent = t('Für keine bewohnte Zelle ist dies der nächste Ort.', 'Für niemanden ist das der nächste Ort.'); return; }
    stadt.innerHTML = t(
      'Stadtweit ist dieser Ort für <strong>' + zahlRund(w.N) + ' Menschen</strong> der nächste (davon ' + zahlRund(w.M) + ' ab 65). ' +
      (w.mehr !== null ? 'Ohne ihn wäre ihr Weg im Mittel <strong>' + w.mehr.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Minuten</strong> länger' : 'Ohne ihn') +
      (w.raus ? '; <strong>' + zahlRund(w.raus) + '</strong> erreichten keinen in 15 Minuten mehr.' : '.') +
      (w.ohneErsatz ? ' ' + zahlRund(w.ohneErsatz) + ' fänden in 60 Minuten keinen anderen.' : '') +
      ' Gerechnet für „' + PERSONEN[person].name + '“ bei Tag.',
      zahlRund(w.N) + ' Menschen haben diesen Ort am nächsten. ' +
      (w.raus ? zahlRund(w.raus) + ' Menschen hätten dann keinen in der Nähe.' : 'Sie hätten dann einen etwas weiteren Weg.'));
  }).catch(() => { stadt.textContent = t('Die Stadtdaten konnten nicht geladen werden.', 'Das geht gerade nicht.'); });
  return box;
}

/* ------------------------------------------------------ Ein neuer Ort
   Gegenstueck zu „Was waere ohne diesen Ort?“: Ein gedachter Ort einer Kategorie
   kommt auf die Karte. Gezaehlt werden die Menschen, die bisher keinen Ort
   dieser Kategorie in 15 Minuten erreichen und mit dem neuen einen haetten,
   fuer die gewaehlte Person und Verkehrsart (zu Fuss oder Rad) und Bedingung.
   Vorher und nachher rechnet der Browser mit derselben Suche, rueckwaerts von
   den Orten zu den Zensus-Zellen: einmal von allen bestehenden Orten zugleich,
   einmal vom neuen Ort. Keine neue Bewertung, nur die 15-Minuten-Regel. */
const NEU_FARBE = '#0b6e99';
const ARTIKEL = {   // unbestimmter Artikel im Akkusativ, fuer „erreichen dann … in 15 Minuten“
  supermarkt: 'einen', baecker: 'eine', apotheke: 'eine', hausarzt: 'einen', grundschule: 'eine', kita: 'eine',
  spielplatz: 'einen', park: 'einen', bank_post: 'eine', buecherei: 'eine', toilette: 'eine', bolzplatz: 'einen',
  eis: 'eine', kirche: 'eine', bahnhof: 'einen', touristinfo: 'eine', cafe: 'ein', sehenswuerdigkeit: 'eine',
  hotel: 'ein', treff: 'einen', drogerie: 'eine', kino: 'ein', fitness: 'ein', leihrad: 'ein',
};
const ARTIKEL_LEICHT = { baecker: 'einen', sehenswuerdigkeit: 'etwas' };   // „Bäcker“, „Sehens-Wertes“
const neuKategorien = () => PERSONEN[zustand.person].ziele.filter((k) => k !== 'haltestelle' && ARTIKEL[k]);
const _zellEinstieg = {};
let neuErgebnis = null, neuSchluessel = '', neuEtikett = null;

function zellenEinstieg(g, schl) {   // je Zelle die naechste Kante (wie die Wohnzellen in wege_bauen.py)
  if (!_zellEinstieg[schl]) {
    const Z = window.WEGE_ZELLEN, aus = [];
    for (let i = 0; i < Z.lat.length; i++) aus.push(naechsteKante(...zuXY(Z.lat[i], Z.lon[i]), g));
    _zellEinstieg[schl] = aus;
  }
  return _zellEinstieg[schl];
}
function zellZeiten(g, einstieg, zeit) {   // Sekunden von jeder Zelle zum naechsten Ort (zeit: Knoten -> Ort)
  return einstieg.map((st) => (st ? Math.min(st.d / g.v + st.f * g.kanteR[st.e] + zeit[von[st.e]],
    st.d / g.v + (1 - st.f) * g.kante[st.e] + zeit[nach[st.e]]) : Infinity));
}

async function rechneNeu() {
  const n = zustand.neu, art = artJetzt();
  if (!n.ort || !zustand.neuerOrt) { neuErgebnis = null; neuSchluessel = ''; zeigeNeu(); zeichneNeu(); return; }
  const bed = bedJetzt(), schl = [zustand.person, art, bed.nacht, bed.hitze, n.kat, n.ort.lat, n.ort.lon].join('|');
  if (schl === neuSchluessel && neuErgebnis) { zeigeNeu(); zeichneNeu(); return; }
  neuSchluessel = schl;
  $('neu-ergebnis').textContent = t('Rechne …', 'Bitte warten …');
  await ladeSkript('data/wege-zellen.js');
  if (schl !== neuSchluessel) return;   // inzwischen umgeschaltet
  const person = zustand.person, g = gewichte(person, bed, art), grenze = STUFEN_MIN[2] * 60;
  const rueck = { ...g, kante: g.kanteR, kanteR: g.kante };   // Weg zum Ort hin: Richtungen tauschen (Rad)
  const suche = g.abbiegen ? sucheKanten : sucheKnoten;
  const [x, y] = zuXY(n.ort.lat, n.ort.lon), st = naechsteKante(x, y, g);
  if (!st) { neuErgebnis = { keinWeg: true }; zeigeNeu(); zeichneNeu(); return; }
  const starts = KAT[n.kat].orte.flatMap((oi) => ORTE.orte[oi][5].map((k, j) => ({ k, t0: ORTE.orte[oi][6][j] / g.v })));
  const einstieg = zellenEinstieg(g, [person, art, bed.nacht].join('|'));
  const vorher = zellZeiten(g, einstieg, suche(rueck, starts, grenze).zeit);
  const nachher = zellZeiten(g, einstieg, suche(rueck, [{ ...st, t0: 0, sx: x, sy: y }], grenze).zeit);
  const w = zellGewicht(PERSONEN[person].gewicht), zellen = [];
  let menschen = 0, schonDa = 0;
  for (let i = 0; i < w.length; i++) {
    if (nachher[i] > grenze) continue;
    if (vorher[i] <= grenze) { schonDa += w[i]; continue; }
    menschen += w[i];
    zellen.push(i);
  }
  neuErgebnis = { menschen, schonDa, zellen, art, person };
  zeigeNeu();
  zeichneNeu();
}

function zeigeNeu() {
  const n = zustand.neu, aus = $('neu-ergebnis');
  const kats = neuKategorien(), sel = $('neu-kat');
  if (!kats.includes(n.kat)) n.kat = kats[0];
  const opts = kats.map((k) => '<option value="' + k + '">' + katName(k) + '</option>').join('');
  if (sel.dataset.opts !== opts) { sel.innerHTML = opts; sel.dataset.opts = opts; }
  sel.value = n.kat;
  $('neu-setzen').setAttribute('aria-pressed', n.setzen ? 'true' : 'false');
  $('neu-weg').hidden = !n.ort;
  document.body.classList.toggle('neu-modus', n.setzen);
  if (n.setzen) { aus.textContent = t('Tippen oder klicken Sie auf die Karte, wo der neue Ort sein soll.', 'Tippen Sie auf die Karte.'); return; }
  const r = neuErgebnis;
  if (!n.ort || !r) { aus.textContent = ''; return; }
  if (r.keinWeg) { aus.textContent = t('Hier ist kein Weg in der Nähe. Bitte näher an eine Straße setzen.', 'Hier ist kein Weg. Bitte näher an eine Straße.'); return; }
  const was = (leicht && ARTIKEL_LEICHT[n.kat] || ARTIKEL[n.kat]) + ' ' + katName(n.kat), wer = gewichtWort(PERSONEN[r.person].gewicht);
  const wie = r.art === 'rad' ? t('mit dem Rad', 'mit dem Fahrrad') : t('zu Fuß', 'zu Fuß');
  if (r.menschen < 0.5 && r.schonDa < 0.5) {
    aus.innerHTML = t('<span class="zahl">0</span>In 15 Minuten ' + wie + ' um den neuen Ort wohnt niemand (laut Zensus).',
      '<span class="zahl">0</span>Hier wohnt niemand in der Nähe.');
    return;
  }
  if (r.menschen < 0.5) {
    aus.innerHTML = t('<span class="zahl">0</span>Niemand kommt neu dazu: Wer den neuen Ort in 15 Minuten ' + wie + ' erreicht, hat schon ' + was + ' in dieser Zeit.',
      '<span class="zahl">0</span>Hier ist schon ' + was + ' in der Nähe.');
    return;
  }
  aus.innerHTML = t(
    '<span class="zahl">' + zahlRund(r.menschen) + '</span>' + wer + ' erreichen dann erstmals ' + was + ' in 15 Minuten ' + wie +
    ' (' + personName(r.person) + '). Die blauen Kästchen zeigen, wo sie wohnen.',
    '<span class="zahl">' + zahlRund(r.menschen) + '</span>So viele ' + wer + ' hätten dann ' + was + ' nah. Sie wohnen in den blauen Kästchen.');
}

function zeichneNeu() {
  if (!kartenBereit) return;
  const n = zustand.neu, r = neuErgebnis, Z = window.WEGE_ZELLEN, f = [];
  if (n.ort && zustand.neuerOrt) {
    if (r && r.zellen) {
      for (const i of r.zellen) {
        const ring = Z.ecken.map(([dla, dlo]) => [Z.lon[i] + dlo, Z.lat[i] + dla]);
        f.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring.concat([ring[0]])] }, properties: {} });
      }
    }
    f.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [n.ort.lon, n.ort.lat] }, properties: { name: t('Neuer Ort: ', 'Neu: ') + katName(n.kat) } });
  }
  karte.getSource('neu').setData({ type: 'FeatureCollection', features: f });
  // Die Zahl auch an der Karte, damit sie beim Setzen im Blick ist
  if (!neuEtikett) neuEtikett = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'karten-tipp neu-tipp', offset: 14 });
  if (f.length && r && r.zellen) {
    neuEtikett.setLngLat([n.ort.lon, n.ort.lat]).setText('+' + zahlRund(r.menschen) + ' ' + gewichtWort(PERSONEN[r.person].gewicht)).addTo(karte);
  } else neuEtikett.remove();
}

/* ------------------------------------------------------------ Mein Bezirk */
const ROEMISCH = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
// wie auf der Hauptkarte: dunkel = viele erreichen es, hell = wenige; eine Farbe (auch ohne Farbsehen lesbar)
const STUFEN_ANTEIL = [[90, '#54204c'], [75, '#74356a'], [60, '#965689'], [45, '#b980ae'], [30, '#d8b0d0'], [0, '#f3e4ef']];
const STUFEN_LUECKE = [[40, '#9c3f28'], [15, '#c9733a'], [5, '#e3ad66'], [0.5, '#f2dfb5']];
const stufenAusdruck = (feld, stufen) => ['step', ['get', feld]].concat(
  stufen.slice().reverse().flatMap(([g, f], k) => (k === 0 ? [f] : [g, f])));
let bezirkWerte = null;

async function rechneBezirke() {
  const b = zustand.bezirk;
  $('bz-status').textContent = t('Lade Daten …', 'Bitte warten …');
  try { await ladeZellen(b.person); } catch (err) {
    $('bz-status').textContent = t('Die Daten konnten nicht geladen werden.', 'Das geht gerade nicht.');
    return;
  }
  $('bz-status').textContent = '';
  if (zustand.ansicht !== 'bezirk') return;
  const t0 = performance.now();
  const P = zellDaten(b.person), Z = window.WEGE_ZELLEN;
  if (!P.kategorien[b.kat]) b.kat = PERSONEN[b.person].ziele.find((k) => P.kategorien[k]);
  const w = zellGewicht(PERSONEN[b.person].gewicht), n1 = zellFeld(b.person, b.kat, 'n1');
  const je = {};
  for (const f of BEZ.features) je[+f.properties.beznr] = { name: f.properties.bezname, summe: 0, gut: 0, betroffen: 0, einwohner: 0 };
  for (let i = 0; i < Z.anzahl; i++) {
    const x = je[Z.bezirk[i]];
    if (!x) continue;
    x.summe += w[i]; x.einwohner += Z.einwohner[i];
    if (n1[i] <= 15) x.gut += w[i]; else x.betroffen += w[i];
  }
  for (const x of Object.values(je)) x.anteil = x.summe ? 100 * x.gut / x.summe : 0;
  bezirkWerte = je;
  zeigeBezirke();
  zeichneBezirke();
  $('panel').dataset.rechenzeitMs = String(Math.round(performance.now() - t0));
}

function baueBezirkWahl() {
  const b = zustand.bezirk;
  $('bz-person').innerHTML = REIHE.map((p) => '<option value="' + p + '"' + (p === b.person ? ' selected' : '') + '>' + personName(p) + '</option>').join('');
  $('bz-kat').innerHTML = PERSONEN[b.person].ziele.map((k) => '<option value="' + k + '"' + (k === b.kat ? ' selected' : '') + '>' + katName(k) + '</option>').join('');
  $('bz-luecken').checked = b.luecken;
}

function zeigeBezirke() {
  const b = zustand.bezirk, je = bezirkWerte;
  baueBezirkWahl();
  if (!je) return;
  const art = PERSONEN[b.person].gewicht;
  $('bz-legende').innerHTML = b.luecken
    ? '<span class="leg-titel">' + t('Betroffene je Zelle (100 × 100 m)', 'So viele Menschen trifft es') + '</span>' +
      STUFEN_LUECKE.slice().reverse().map(([g, f], k, arr) => '<span><i style="background:' + f + '"></i>' +
        (k < arr.length - 1 ? Math.max(1, g) + '–' + (arr[k + 1][0] - 1) : 'ab ' + g) + '</span>').join('')
    : '<span class="leg-titel">' + t('Anteil, der es in 15 Minuten erreicht', 'So viele kommen in 15 Minuten hin') + '</span>' +
      STUFEN_ANTEIL.map(([g, f], k) => '<span><i style="background:' + f + '"></i>' +
        (k === 0 ? 'ab ' + g + ' %' : g + '–' + STUFEN_ANTEIL[k - 1][0] + ' %') + '</span>').join('');
  const reihe = Object.entries(je).sort((x, y) => (b.luecken ? y[1].betroffen - x[1].betroffen : y[1].anteil - x[1].anteil));
  const max = Math.max(...reihe.map(([, x]) => x.betroffen), 1);
  $('bz-rang').innerHTML = reihe.map(([nr, x]) => {
    const wert = b.luecken ? zahlRund(x.betroffen) : Math.round(x.anteil) + ' %';
    const breite = b.luecken ? 100 * x.betroffen / max : x.anteil;
    return '<li><button type="button" data-nr="' + nr + '" aria-pressed="' + (+nr === b.nr ? 'true' : 'false') + '">' +
      '<span class="rang-name">' + esc(x.name) + '</span><span class="rang-balken"><i style="width:' + breite.toFixed(1) + '%"></i></span>' +
      '<span class="rang-wert">' + wert + '</span></button></li>';
  }).join('');
  $('bz-rang').querySelectorAll('button').forEach((k) => k.addEventListener('click', () => waehleBezirk(+k.dataset.nr)));
  $('txt-bz-fuss').innerHTML = t(
    'Gezählt: ' + gewichtWort(art) + ' in bewohnten 100-m-Zellen (Zensus 2022), mit Tempo und Regeln der Person „' +
    PERSONEN[b.person].name + '“, bei Tag. ' + (b.luecken ? 'Betroffen: wer das Ziel nicht in 15 Minuten erreicht.' : ''),
    'Die Zahlen kommen aus der Volks-Zählung 2022.');
  zeigeBezirkDetail();
}

function zeigeBezirkDetail() {
  const b = zustand.bezirk, box = $('bz-detail');
  if (!b.nr || !bezirkWerte) {
    box.innerHTML = '<p class="klein">' + t('Wählen Sie einen Bezirk in der Liste oder auf der Karte, dann sehen Sie hier alle Ziele.', 'Tippen Sie auf einen Stadt-Bezirk.') + '</p>';
    return;
  }
  const x = bezirkWerte[b.nr], art = PERSONEN[b.person].gewicht, Z = window.WEGE_ZELLEN;
  const w = zellGewicht(art), P = zellDaten(b.person);
  const zeilen = PERSONEN[b.person].ziele.filter((k) => P.kategorien[k]).map((k) => {
    const n1 = zellFeld(b.person, k, 'n1');
    let gut = 0;
    for (let i = 0; i < Z.anzahl; i++) if (Z.bezirk[i] === b.nr && n1[i] <= 15) gut += w[i];
    const anteil = x.summe ? 100 * gut / x.summe : 0;
    return '<li' + (k === b.kat ? ' class="aktiv"' : '') + '><span class="rang-name">' + katName(k) + '</span><span class="rang-balken"><i style="width:' +
      anteil.toFixed(1) + '%"></i></span><span class="rang-wert">' + Math.round(anteil) + ' %</span></li>';
  }).join('');
  box.innerHTML = '<h3>' + t('Bezirk ', 'Stadt-Bezirk ') + esc(x.name) + '</h3>' +
    '<p class="klein">' + zahlRund(x.einwohner) + ' ' + t('Einwohner', 'Menschen') +
    (art !== 'einwohner' ? ', ' + t('davon etwa ', 'davon etwa ') + zahlRund(x.summe) + ' ' + gewichtWort(art) : '') + '. ' +
    (b.luecken ? t('Betroffen bei „' + katName(b.kat) + '“: ', 'Ohne ' + katName(b.kat) + ' in der Nähe: ') + '<strong>' + zahlRund(x.betroffen) + '</strong>.' : '') + '</p>' +
    '<ul class="bz-kats">' + zeilen + '</ul>' +
    '<h3>' + t('Zuletzt im Bezirksausschuss', 'Neues aus dem Bezirks-Ausschuss') + '</h3><ul class="bz-feed" id="bz-feed"><li class="klein">' + t('Lade …', 'Bitte warten …') + '</li></ul>' +
    '<p class="klein"><a href="beratungen.html#bezirk=' + ROEMISCH[b.nr] + '">' + t('Alle Beratungen aus diesem Bezirk', 'Mehr zu diesem Stadt-Bezirk') + ' →</a></p>';
  zeigeBeschluesse(b.nr);
}

async function zeigeBeschluesse(nr) {
  try { await ladeSkript('data/feed.js'); } catch (err) { if ($('bz-feed')) $('bz-feed').innerHTML = ''; return; }
  if (zustand.bezirk.nr !== nr || !$('bz-feed')) return;
  const kennung = ROEMISCH[nr] + '-';
  const liste = ((window.FEED && window.FEED.eintraege) || [])
    .filter((e) => (e.bezirk || []).some((b) => b.startsWith(kennung)) && /^Bezirksausschuss/.test(e.gremium || ''))
    .sort((a, b) => (b.datum || '').localeCompare(a.datum || '')).slice(0, 5);
  $('bz-feed').innerHTML = liste.length ? liste.map((e) => '<li><span class="feed-datum">' + esc(e.datum_anzeige || e.datum || '') + '</span> ' +
    esc((leicht && e.klartext_titel_leicht) || e.klartext_titel || e.amtlicher_titel || '') + '</li>').join('')
    : '<li class="klein">' + t('Keine Einträge gefunden.', 'Keine Einträge.') + '</li>';
}

function waehleBezirk(nr) {
  zustand.bezirk.nr = nr;
  zeigeBezirke();
  zeichneBezirke();
}

function zeichneBezirke() {
  if (!kartenBereit || !bezirkWerte) return;
  const b = zustand.bezirk;
  karte.getSource('bezirke-werte').setData({ type: 'FeatureCollection', features: BEZ.features.map((f) => ({
    type: 'Feature', geometry: f.geometry,
    properties: { nr: +f.properties.beznr, name: f.properties.bezname, anteil: bezirkWerte[+f.properties.beznr].anteil } })) });
  karte.setFilter('bezirk-auswahl', ['==', ['get', 'nr'], b.nr || -1]);
  const zellen = [];
  if (b.luecken) {
    const Z = window.WEGE_ZELLEN, w = zellGewicht(PERSONEN[b.person].gewicht), n1 = zellFeld(b.person, b.kat, 'n1');
    for (let i = 0; i < Z.anzahl; i++) {
      if (n1[i] <= 15 || w[i] < 0.5) continue;
      const ring = Z.ecken.map(([dla, dlo]) => [Z.lon[i] + dlo, Z.lat[i] + dla]);
      zellen.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring.concat([ring[0]])] }, properties: { wert: w[i] } });
    }
  }
  karte.getSource('zellen').setData({ type: 'FeatureCollection', features: zellen });
  karte.setLayoutProperty('bezirke-farbe', 'visibility', b.luecken ? 'none' : 'visible');
  karte.setLayoutProperty('zellen', 'visibility', b.luecken ? 'visible' : 'none');
}

/* ------------------------------------------------- Sparplan und Wege */
function sparplan() {
  const M = window.WEGE_MASSNAHMEN, ul = $('sparplan-liste');
  if (!M || !ul) return;
  ul.innerHTML = M.massnahmen.map((m) => {
    const z = m.zahlen, p = PERSONEN[m.person];
    const orte = esc(m.ort_index.map((i) => ORTE.orte[i] && ORTE.orte[i][1]).filter(Boolean).join(', '));
    let zahl;
    if (m.wirkung === 'naechster') {
      zahl = t('<strong>' + zahlRund(z.in_15_min) + ' Menschen</strong> (davon ' + zahlRund(z.in_15_min_ab65) + ' ab 65 und ' +
        zahlRund(z.in_15_min_unter18) + ' unter 18) erreichen eine der beiden in 15 Minuten zu Fuß.' +
        '<br><span class="gedankenspiel">Nur als Gedankenspiel, geplant ist keine Schließung: Für ' + zahlRund(z.einwohner) +
        ' Menschen ist eine der beiden die nächste ' + katName(m.kategorie) + '. Gäbe es beide nicht, wäre ihr Weg im Mittel ' +
        z.mehr_min.toLocaleString('de-DE') + ' Minuten länger.</span>',
        zahlRund(z.in_15_min) + ' Menschen wohnen nah an einer der beiden Büchereien. Sie können zu Fuß hingehen.');
    } else if (p.gewicht === 'ue65') {
      zahl = t('<strong>' + zahlRund(z.ab65) + ' Menschen ab 65</strong> wohnen so nah, dass sie es in ihrem Tempo (' + zahlDE(p.kmh) + ' km/h) in 15 Minuten zu Fuß erreichen.',
        zahlRund(z.ab65) + ' ältere Menschen wohnen nah genug, um zu Fuß hinzugehen.');
    } else {
      zahl = t('<strong>' + zahlRund(z.einwohner) + ' Menschen</strong> (davon ' + zahlRund(z.ab65) + ' ab 65) erreichen es in 15 Minuten zu Fuß.',
        zahlRund(z.einwohner) + ' Menschen wohnen nah genug, um zu Fuß hinzugehen.');
    }
    return '<li><h3>' + t(m.titel, m.titel_leicht) + '</h3><p>' + t(m.text, m.text_leicht) + '</p><p class="sparplan-zahl">' + zahl + '</p>' +
      '<p class="klein">' + t('Ort: ', 'Ort: ') + orte + ' · ' + t('Quelle: ', 'Quelle: ') + m.quelle +
      ' · <a href="hsk.html">' + t('Zum Sparplan', 'Zum Spar-Plan') + ' →</a></p></li>';
  }).join('');
}

/* --------------------------------------------------------------- Karte */
/* Ruhige Grundkarte, damit die drei Ringe und die Zeichen nach vorn kommen */
const KARTENTON = {
  background: '#f1ede6', earth: '#f1ede6', water: '#b5d5e2', park_a: '#e0e8d6', park_b: '#dbe6d0', wood_a: '#d8e3cd', wood_b: '#d3e0c7',
  scrub_a: '#e0e8d6', scrub_b: '#dbe6d0', buildings: '#e2dcd1', hospital: '#efe6e0', industrial: '#eae6df', school: '#efe9dc', pedestrian: '#f1ede6',
  aerodrome: '#e8e5e0', zoo: '#e0e8d6', military: '#eae6df', railway: '#c5bfb4', other: '#fbf9f5', minor_service: '#fbf9f5', minor_a: '#fbf9f5',
};
const LEER = { type: 'FeatureCollection', features: [] };
const sammlung = (features) => ({ type: 'FeatureCollection', features });
const punkt = (lon, lat, properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties });
let wahlEtikett = null;

function markenBild(kat, k, gewaehlt) {   // Bild einmal malen, dann wiederverwenden
  const id = 'z-' + kat + '-' + (gewaehlt ? 'wahl' : k);
  if (!karte.hasImage(id)) {
    const m = gewaehlt ? zeichenBild(kat, '#b00e2b', '#ffffff', 40) : zeichenBild(kat, RINGE[k].f, RINGE[k].s, 32);
    karte.addImage(id, m.bild, { pixelRatio: m.dichte });
  }
  return id;
}

function zeichneKarte() {
  if (!kartenBereit) return;
  const bezirk = zustand.ansicht === 'bezirk';
  for (const id of ['bezirke-farbe', 'zellen', 'bezirk-auswahl']) karte.setLayoutProperty(id, 'visibility', bezirk ? 'visible' : 'none');
  for (const id of ['start', 'ziele', 'ziele-bild', 'ziele-wahl', 'weg', 'weg-rand', 'wasser', 'neu-zellen', 'neu-ort']) karte.setLayoutProperty(id, 'visibility', bezirk ? 'none' : 'visible');
  if (wahlEtikett) wahlEtikett.remove();
  if (bezirk) { karte.setLayoutProperty('flaeche', 'visibility', 'none'); if (neuEtikett) neuEtikett.remove(); zeichneBezirke(); return; }
  karte.getSource('start').setData(sammlung(zustand.neuerOrt ? [] : [punkt(zustand.start.lon, zustand.start.lat, {})]));

  let orte = [], linie = null;
  if (zustand.neuerOrt) {   // was es von dieser Art schon gibt
    const kat = zustand.neu.kat || neuKategorien()[0];
    orte = KAT[kat].orte.map((i) => ORTE.orte[i]).map((o) => punkt(o[3], o[2], { name: katName(kat) + (o[1] ? ': ' + o[1] : ''), farbe: RINGE[0].f, bild: markenBild(kat, 0), rang: 1 }));
  } else if (letztes && letztes.orte) {
    for (const { kat, a, stufe } of zieleGestuft()) {
      if (!a) continue;
      const o = ORTE.orte[a.oi], an = zustand.detail === kat, name = katName(kat) + (o[1] ? ': ' + o[1] : '') + ', ' + minText(a.z);
      orte.push(punkt(o[3], o[2], { kat, name, farbe: an ? '#b00e2b' : RINGE[stufe].f, bild: markenBild(kat, stufe, an), rang: an ? -1 : a.z }));
      if (!an) continue;
      linie = wegLinie(kat);
      // Schild auf der Seite, die vom Startpunkt wegzeigt
      wahlEtikett = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'karten-tipp', offset: 24, anchor: o[2] >= zustand.start.lat ? 'bottom' : 'top' });
      wahlEtikett.setLngLat([o[3], o[2]]).setText(name).addTo(karte);
    }
  }
  karte.getSource('ziele').setData(sammlung(orte));
  karte.getSource('weg').setData(sammlung(linie ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: linie }, properties: {} }] : []));
  if (linie) {   // Ziel ausserhalb des Ausschnitts: Karte nachfuehren
    const sicht = karte.getBounds();
    if (!linie.every((p) => sicht.contains(p))) karte.fitBounds(grenzenVon(linie), { padding: 70, maxZoom: 16, duration: ruhig() ? 0 : 600 });
  }
  karte.getSource('wasser').setData(sammlung(bedJetzt().hitze && !zustand.neuerOrt ? KAT.trinkwasser.orte.map((i) => ORTE.orte[i])
    .map((o) => punkt(o[3], o[2], { name: katName('trinkwasser') + (o[1] ? ': ' + o[1] : '') })) : []));
  zeichneNeu();
  const flaeche = letztes && !letztes.fehler && !zustand.neuerOrt;
  karte.setLayoutProperty('flaeche', 'visibility', flaeche ? 'visible' : 'none');
  if (!flaeche) return;
  const quelle = karte.getSource('flaeche');
  quelle.setCoordinates(ecken(letztes.raster));
  quelle.play(); quelle.pause();   // statische Leinwand: einmal neu einlesen
}

/* Ausschnitt an den Blick anpassen. Zu Fuss immer derselbe Massstab, damit
   man beim Wechsel der Person sieht, wie die Flaeche waechst oder schrumpft. */
function passeEin(sanft = true) {
  if (!kartenBereit || !letztes) return;
  const opt = { padding: 12, duration: sanft && !ruhig() ? 600 : 0 };
  if (zustand.ansicht === 'bezirk' || zustand.neuerOrt) { karte.fitBounds(GRENZEN_STADT, opt); return; }
  if (letztes.fehler || !letztes.raster) return;
  if (letztes.bus || letztes.rad) { karte.fitBounds(grenzenVon(ecken(letztes.raster)), opt); return; }
  zeigeUmgebung(zustand.start.lat, zustand.start.lon, 1150, opt.duration);
}
function zeigeUmgebung(lat, lon, r, duration = ruhig() ? 0 : 600) {   // r Meter in jede Richtung
  const [x, y] = zuXY(lat, lon);
  karte.fitBounds([zuGeo(x - r, y - r), zuGeo(x + r, y + r)], { padding: 12, duration });
}

function baueKarte() {
  const protokoll = new window.pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protokoll.tile);
  const basis = new URL('.', location.href).href;
  const ebenen = window.basemaps.layers('protomaps', { ...window.basemaps.namedFlavor('light'), ...KARTENTON }, { lang: 'de' })
    .filter((e) => !['pois', 'roads_shields', 'roads_oneway', 'address_label'].includes(e.id));   // eigene Zeichen statt fremder
  const ersteSchrift = ebenen.find((e) => e.type === 'symbol');
  karte = new maplibregl.Map({
    container: 'karte',
    style: {
      version: 8,
      glyphs: basis + 'vendor/protomaps/fonts/{fontstack}/{range}.pbf',
      sprite: basis + 'vendor/protomaps/sprites/light',
      sources: {
        protomaps: { type: 'vector', url: 'pmtiles://' + basis + 'karten/ingolstadt.pmtiles',
          attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a> · Protomaps' },
      },
      layers: ebenen,
    },
    center: [START.lon, START.lat], zoom: 13.6, minZoom: 10, maxZoom: 18,
    maxBounds: [[11.20, 48.64], [11.62, 48.87]],
    attributionControl: { compact: true },
    // Auf dem Handy verschiebt ein Finger die Seite, zwei Finger die Karte; Tippen setzt den Startpunkt.
    cooperativeGestures: !!(window.matchMedia && matchMedia('(pointer: coarse)').matches),
    locale: {
      'CooperativeGesturesHandler.MobileHelpText': 'Karte mit zwei Fingern verschieben',
      'CooperativeGesturesHandler.WindowsHelpText': 'Strg + Mausrad zum Zoomen',
      'CooperativeGesturesHandler.MacHelpText': '⌘ + Mausrad zum Zoomen',
      'NavigationControl.ZoomIn': 'Vergrößern', 'NavigationControl.ZoomOut': 'Verkleinern',
      'AttributionControl.ToggleAttribution': 'Quellen anzeigen',
    },
  });
  karte.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  karte.on('load', () => {
    const vor = ersteSchrift ? ersteSchrift.id : undefined;
    karte.addSource('flaeche', { type: 'canvas', canvas: leinwand, animate: false,
      coordinates: [[START.lon, START.lat], [START.lon + 0.001, START.lat], [START.lon + 0.001, START.lat - 0.001], [START.lon, START.lat - 0.001]] });
    karte.addLayer({ id: 'flaeche', type: 'raster', source: 'flaeche', paint: { 'raster-opacity': 1, 'raster-resampling': 'linear', 'raster-fade-duration': 0 } }, 'roads_tunnels_other_casing');
    karte.addSource('bezirke-werte', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    karte.addLayer({ id: 'bezirke-farbe', type: 'fill', source: 'bezirke-werte', layout: { visibility: 'none' },
      paint: { 'fill-color': stufenAusdruck('anteil', STUFEN_ANTEIL), 'fill-opacity': 0.72 } }, vor);
    karte.addSource('zellen', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    karte.addLayer({ id: 'zellen', type: 'fill', source: 'zellen', layout: { visibility: 'none' },
      paint: { 'fill-color': stufenAusdruck('wert', STUFEN_LUECKE), 'fill-opacity': 0.85 } }, vor);
    karte.addSource('bezirke', { type: 'geojson', data: BEZ });
    karte.addLayer({ id: 'bezirke-flaeche', type: 'fill', source: 'bezirke', paint: { 'fill-color': '#000', 'fill-opacity': 0 } }, vor);
    karte.addLayer({ id: 'bezirke-linie', type: 'line', source: 'bezirke',
      paint: { 'line-color': '#3d4f59', 'line-width': 1, 'line-opacity': 0.55, 'line-dasharray': [3, 2] } }, vor);
    karte.addLayer({ id: 'bezirk-auswahl', type: 'line', source: 'bezirke-werte', layout: { visibility: 'none' },
      filter: ['==', ['get', 'nr'], -1], paint: { 'line-color': '#00263a', 'line-width': 3 } }, vor);
    karte.addSource('wasser', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    karte.addLayer({ id: 'wasser', type: 'circle', source: 'wasser',
      paint: { 'circle-radius': 5, 'circle-color': '#1f8fd1', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    karte.addSource('weg', { type: 'geojson', data: LEER });
    karte.addLayer({ id: 'weg-rand', type: 'line', source: 'weg', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 8 } });
    karte.addLayer({ id: 'weg', type: 'line', source: 'weg', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b00e2b', 'line-width': 4 } });
    /* Jedes Ziel ein kleiner Punkt; das runde Zeichen kommt dazu, wo Platz ist, beim Hineinzoomen an allen. */
    karte.addSource('ziele', { type: 'geojson', data: LEER });
    karte.addLayer({ id: 'ziele', type: 'circle', source: 'ziele',
      paint: { 'circle-radius': 4.5, 'circle-color': ['get', 'farbe'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    karte.addLayer({ id: 'ziele-bild', type: 'symbol', source: 'ziele', filter: ['>=', ['get', 'rang'], 0],
      layout: { 'icon-image': ['get', 'bild'], 'icon-padding': 0, 'symbol-sort-key': ['get', 'rang'] } });
    karte.addLayer({ id: 'ziele-wahl', type: 'symbol', source: 'ziele', filter: ['<', ['get', 'rang'], 0], layout: { 'icon-image': ['get', 'bild'], 'icon-allow-overlap': true } });
    karte.addSource('neu', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    karte.addLayer({ id: 'neu-zellen', type: 'fill', source: 'neu', filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': NEU_FARBE, 'fill-opacity': 0.55, 'fill-outline-color': '#ffffff' } });
    karte.addLayer({ id: 'neu-ort', type: 'circle', source: 'neu', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 8, 'circle-color': NEU_FARBE, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
    karte.addSource('start', { type: 'geojson', data: LEER });
    const h = zeichenBild('haus', '#b00e2b', '#ffffff', 40);
    karte.addImage('start', h.bild, { pixelRatio: h.dichte });
    karte.addLayer({ id: 'start', type: 'symbol', source: 'start', layout: { 'icon-image': 'start', 'icon-allow-overlap': true, 'icon-ignore-placement': false } });

    const tipp = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'karten-tipp', offset: 12 });
    karte.on('mousemove', (e) => {
      const z = karte.queryRenderedFeatures(e.point, { layers: ['ziele-wahl', 'ziele-bild', 'ziele', 'wasser', 'neu-ort'] })[0];
      const b = z ? null : karte.queryRenderedFeatures(e.point, { layers: ['bezirke-flaeche'] })[0];
      let text = z ? z.properties.name : b ? t('Bezirk ' + b.properties.bezname, 'Stadt-Bezirk ' + b.properties.bezname) : '';
      if (b && zustand.ansicht === 'bezirk' && bezirkWerte) {
        const x = bezirkWerte[+b.properties.beznr];
        if (x) text += ': ' + (zustand.bezirk.luecken ? zahlRund(x.betroffen) + ' ' + t('betroffen', 'Menschen') : Math.round(x.anteil) + ' %');
      }
      if (text) tipp.setLngLat(e.lngLat).setText(text).addTo(karte); else tipp.remove();
    });
    karte.getCanvas().addEventListener('mouseleave', () => tipp.remove());
    karte.on('click', (e) => {
      if (zustand.ansicht === 'bezirk') {
        const b = bezirkVon(e.lngLat.lat, e.lngLat.lng);
        if (b) waehleBezirk(+b.beznr);
        return;
      }
      if (zustand.neu.setzen) {   // gedachten Ort setzen statt Startpunkt
        zustand.neu = { ...zustand.neu, setzen: false, ort: { lat: e.lngLat.lat, lon: e.lngLat.lng } };
        rechneNeu();
        zeigeUmgebung(e.lngLat.lat, e.lngLat.lng, 1500);
        return;
      }
      const ziel = !zustand.neuerOrt && zustand.ansicht === 'eine' && karte.queryRenderedFeatures(e.point, { layers: ['ziele-wahl', 'ziele-bild', 'ziele'] })[0];
      if (ziel) { waehleZiel(ziel.properties.kat, true); return; }
      if (zustand.neuerOrt) return;   // hier zaehlt nur der neue Ort
      setzeStart(e.lngLat.lat, e.lngLat.lng, null);
    });
    kartenBereit = true;
    zeichneKarte();
    passeEin(false);
  });
}

function grenzenVon(punkte) {   // [[lon, lat], ...] -> [[west, sued], [ost, nord]]
  const lo = punkte.map((p) => p[0]), la = punkte.map((p) => p[1]);
  return [[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]];
}
const GRENZEN_STADT = grenzenVon(BEZ.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates]
  : f.geometry.coordinates).flatMap((p) => p[0])));

function setzeStart(lat, lon, name) {
  zustand.start = { lat, lon, name };
  zustand.wenn = zustand.detail = null;
  rechne();
  passeEin();
}

/* ------------------------------------------------------- Bedienelemente */
function baueBedienung() {
  const wahl = $('personen');
  for (const p of REIHE) {
    const label = document.createElement('label'), r = document.createElement('input');
    r.type = 'radio'; r.name = 'person'; r.value = p; r.checked = p === zustand.person;
    r.addEventListener('change', () => { zustand.person = p; zustand.wenn = null; if (!zieleVon(p).includes(zustand.detail)) zustand.detail = null; rechne(); });
    label.innerHTML = zeichenSvg(p, 1.7) + '<span data-person="' + p + '"></span>';
    label.prepend(r);
    wahl.appendChild(label);
  }
  document.querySelectorAll('input[name="art"]').forEach((r) => r.insertAdjacentHTML('afterend', zeichenSvg(r.value, 1.8)));
  document.querySelectorAll('[data-blick]').forEach((b) => b.addEventListener('click', () => zeigeBlick(b.dataset.blick)));
  $('zurueck').addEventListener('click', () => { zeigeBlick('eine'); $('adresse').focus({ preventScroll: true }); $('adresse').blur(); });
  $('bz-person').addEventListener('change', (e) => {
    const b = zustand.bezirk;
    b.person = e.target.value;
    if (!PERSONEN[b.person].ziele.includes(b.kat)) b.kat = PERSONEN[b.person].ziele[0];
    rechneBezirke();
  });
  $('bz-kat').addEventListener('change', (e) => { zustand.bezirk.kat = e.target.value; rechneBezirke(); });
  $('bz-luecken').addEventListener('change', (e) => { zustand.bezirk.luecken = e.target.checked; rechneBezirke(); });
  const busWahl = $('bus-fenster');
  document.querySelectorAll('input[name="art"]').forEach((el) => el.addEventListener('change', (e) => {
    zustand.art = e.target.value;
    busWahl.disabled = busWahl.hidden = zustand.art !== 'bus';
    zustand.wenn = null;
    if (zustand.art === 'rad' && !PERSONEN[zustand.person].rad_kmh) {   // Kind, Rollstuhl: auf Erwachsene wechseln
      zustand.person = REIHE.find((p) => PERSONEN[p].rad_kmh);
      document.querySelector('input[name="person"][value="' + zustand.person + '"]').checked = true;
    }
    personenBeschriften();
    if (zustand.art !== 'bus' || window.WEGE_BUS) { rechne(); passeEin(); return; }
    $('person-hinweis').textContent = t('Lade Fahrplan …', 'Bitte warten …');
    ladeSkript('data/wege-bus.js').then(() => {
      if (!busWahl.options.length) {
        busWahl.innerHTML = window.WEGE_BUS.fenster.map((f) => '<option value="' + f.id + '">' + t(f.name, f.name_l) + '</option>').join('');
        busWahl.value = zustand.bus.fenster;
      }
      rechne();
      passeEin();
    }).catch(() => { $('person-hinweis').textContent = t('Der Fahrplan konnte nicht geladen werden.', 'Das geht gerade nicht.'); });
  }));
  busWahl.addEventListener('change', () => { zustand.bus.fenster = busWahl.value; rechne(); });
  $('neu-kat').addEventListener('change', (e) => { zustand.neu.kat = e.target.value; rechneNeu(); zeichneKarte(); });
  $('neu-setzen').addEventListener('click', () => {
    zustand.neu.setzen = !zustand.neu.setzen;
    zeigeNeu();
    if (zustand.neu.setzen) $('karte').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('neu-weg').addEventListener('click', () => { zustand.neu = { kat: zustand.neu.kat, setzen: false, ort: null }; rechneNeu(); });
  for (const k of Object.keys(zustand.bed)) {
    $('bed-' + k).addEventListener('change', (e) => { zustand.bed[k] = e.target.checked; rechne(); });
  }

  const feld = $('adresse'), vorschlag = $('vorschlaege');
  let aktuell = [];
  const waehle = (v) => {
    feld.value = v.text; vorschlag.innerHTML = ''; vorschlag.hidden = true;
    setzeStart(v.lat, v.lon, v.text);
    feld.blur();   // Handy: Tastatur weg, Ergebnis sichtbar
  };
  feld.addEventListener('input', () => {
    aktuell = adressVorschlaege(feld.value);
    vorschlag.innerHTML = '';
    aktuell.forEach((v) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = v.text;
      b.addEventListener('click', () => waehle(v));
      li.appendChild(b); vorschlag.appendChild(li);
    });
    vorschlag.hidden = aktuell.length === 0;
  });
  feld.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && aktuell.length) { e.preventDefault(); waehle(aktuell[0]); }
    if (e.key === 'Escape') { vorschlag.hidden = true; }
  });

  $('hbf').addEventListener('click', () => {
    setzeStart(HBF.lat, HBF.lon, t('Hauptbahnhof', 'Haupt-Bahnhof'));
  });
  $('standort').addEventListener('click', () => {
    const meldung = $('standort-meldung');
    if (!navigator.geolocation) { meldung.textContent = t('Ihr Browser kann den Standort nicht bestimmen.', 'Das geht mit Ihrem Browser nicht.'); return; }
    meldung.textContent = t('Standort wird bestimmt …', 'Bitte warten …');
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude: la, longitude: lo } = pos.coords;
      if (!bezirkVon(la, lo)) {
        meldung.textContent = t('Ihr Standort liegt außerhalb von Ingolstadt.', 'Sie sind nicht in Ingolstadt.');
        return;
      }
      meldung.textContent = '';
      setzeStart(la, lo, t('Mein Standort', 'Mein Standort'));
    }, () => {
      meldung.textContent = t('Der Standort ist nicht freigegeben. Klicken Sie stattdessen auf die Karte.',
        'Das hat nicht geklappt. Tippen Sie auf die Karte.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
}

/* ---------------------------------------------------------------- Texte */
const TEXTE = {
  hinweis: {
    n: '<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Wege und Orte stammen aus OpenStreetMap und sind dort so vollständig, wie Freiwillige sie eingetragen haben. Dies ist ein Prototyp.',
    l: '<strong>PapierPanther ist kein Angebot der Stadt Ingolstadt.</strong> Die Wege kommen von einer freien Karte im Internet. Die Seite ist noch ein Test.',
  },
  h1: { n: 'Deine 15 Minuten', l: 'Deine 15 Minuten' },
  lede: {
    n: 'Was erreichen Sie von zu Hause aus? Adresse eingeben oder auf die Karte tippen.',
    l: 'Was ist in Ihrer Nähe? Geben Sie Ihre Adresse ein. Oder tippen Sie auf die Karte.',
  },
  'adresse-label': {
    n: 'Ihre Adresse in Ingolstadt',
    l: 'Ihre Adresse',
  },
  standort: {
    n: 'Meinen Standort verwenden',
    l: 'Meinen Standort nehmen',
  },
  hbf: {
    n: 'Ab Hauptbahnhof starten',
    l: 'Ab Haupt-Bahnhof starten',
  },
  'bz-person-label': { n: 'Person', l: 'Wer geht?' },
  'bz-kat-label': { n: 'Ziel', l: 'Wohin?' },
  'bz-luecken-label': {
    n: 'Zeigen, wo die Menschen wohnen, die es weiter haben',
    l: 'Zeigen: Wo wohnen die Menschen, die weit gehen müssen?',
  },
  'sparplan-h2': { n: 'Was der Sparplan für Wege bedeutet', l: 'Was der Spar-Plan für Wege bedeutet' },
  'sparplan-p': {
    n: 'Das Haushaltssicherungskonzept der Stadt (<a href="hsk.html">Sparplan</a>) betrifft auch Orte, zu denen Menschen zu Fuß gehen. Hier die Maßnahmen, die sich eindeutig einem Ort zuordnen lassen, und wie viele Menschen in seiner Nähe wohnen. Keine dieser Maßnahmen schließt einen Ort.',
    l: 'Die Stadt muss Geld sparen. Das steht im <a href="hsk.html">Spar-Plan</a>. Manches davon betrifft Orte in der Stadt. Hier steht, wie viele Menschen in der Nähe wohnen.',
  },
  'person-h': {
    n: 'Wer ist unterwegs?',
    l: 'Wer ist unterwegs?',
  },
  'bed-h': {
    n: 'Bei Nacht oder Hitze',
    l: 'Nachts oder wenn es heiß ist',
  },
  'bed-nacht-label': {
    n: 'Es ist dunkel',
    l: 'Es ist dunkel',
  },
  'bed-hitze-label': {
    n: 'Es ist heiß',
    l: 'Es ist heiß',
  },
  'ziele-h': {
    n: 'Ziele nach Entfernung',
    l: 'Was ist in der Nähe?',
  },
  'art-h': {
    n: 'Wie sind Sie unterwegs?',
    l: 'Wie sind Sie unterwegs?',
  },
  'art-fuss': { n: 'Zu Fuß', l: 'Zu Fuß' },
  'bus-label': {
    n: 'Bus',
    l: 'Bus',
  },
  'art-rad': {
    n: 'Rad',
    l: 'Fahrrad',
  },
  'grosse-h': { n: 'Große Ziele', l: 'Wichtige Orte in der Stadt' },
  'grosse-kopf-fuss': { n: 'zu Fuß', l: 'zu Fuß' },
  'grosse-kopf-bus': { n: 'mit Bus', l: 'mit Bus' },
  'grosse-fuss': {
    n: 'Minuten bis zum Eingang, „über 30“: nicht in 30 Minuten. Das Audi-Werk ist mit dem Audi Forum vertreten, weil in OpenStreetMap kein Haupttor eingetragen ist.',
    l: 'So viele Minuten brauchen Sie bis dorthin.',
  },
  'schicht-fuss': {
    n: 'Jede Farbe ist die Fläche einer Person, die kleinste liegt oben.',
    l: 'Jede Farbe zeigt einen Menschen. Je kleiner die Farbe, desto weniger weit kommt er.',
  },
  'wie-h2': {
    n: 'So rechnet die Karte',
    l: 'So rechnet die Karte',
  },
  'wie-p1': {
    n: 'Grundlage ist das Fußwegenetz aus OpenStreetMap: Gehwege, Pfade, Treppen und alle Straßen außer Autobahnen und Kraftfahrstraßen. Ihr Browser sucht von Ihrem Startpunkt aus die schnellsten Wege, wie ein Navigationsgerät, nur in alle Richtungen zugleich. Wege, auf denen Fußgänger ausdrücklich nicht gehen dürfen, bleiben für alle gesperrt.',
    l: 'Die Karte kennt alle Fuß-Wege in Ingolstadt. Ihr Handy oder Computer rechnet: Wie lange dauert der kürzeste Weg? Das passiert nur auf Ihrem Gerät.',
  },
  'wie-p2': {
    n: 'Jede Person bekommt eigene Werte. Es sind Startwerte, angelehnt an Fachliteratur zu Gehgeschwindigkeiten, keine Messung in Ingolstadt. „×1,5“ heißt: Ein solcher Weg dauert anderthalbmal so lang.',
    l: 'Menschen gehen verschieden schnell. Das steht in der Tabelle.',
  },
  'wie-p3': {
    n: 'Die Fläche reicht bis 40 Meter neben die erreichten Wege. Danach wird sie geglättet: Lücken zwischen Straßen bis etwa 140 Meter schließen sich, Ecken werden rund, Löcher unter 4 Hektar füllen sich, Inseln unter 1 Hektar fallen weg. So zeigt die Karte ein Viertel statt eines Straßenabdrucks. Die Minuten in der Liste sind davon unberührt.',
    l: 'Die Farbe zeigt: Bis hier kommen Sie.',
  },
  'wie-p4': {
    n: 'Mit Bus rechnet die Karte nach dem Soll-Fahrplan der VGI an je einem Stichtag: Fußweg zur Haltestelle, dort warten (den halben Takt aller Linien, höchstens 10 Minuten), fahren (Fahrzeit je Abschnitt als Mittelwert der Fahrten im Zeitfenster, 5 Minuten je Umstieg, auch zu einem Steig bis 200 Meter entfernt) und vom Ziel-Halt weitergehen. Grenze sind 30 Minuten, die Ringe zeigen 10, 20 und 30 Minuten.',
    l: 'Mit dem Bus rechnet die Karte so: zur Halte-Stelle gehen, warten, fahren, weiter-gehen. Alles zusammen höchstens 30 Minuten.',
  },
  'wie-p5': {
    n: 'Mit dem Rad gilt dieselbe Rechnung wie zu Fuß, mit dem Tempo aus der Tabelle (15 Minuten bei 15 km/h sind knapp 4 Kilometer, ein üblicher Richtwert für flache Städte). Radwege, Radstreifen und Straßen ohne Radverbot sind fahrbar. Auf Gehwegen und in Fußgängerzonen ohne Freigabe für Räder, gegen Einbahnstraßen ohne Freigabe und auf Treppen wird geschoben; Kraftfahrstraßen und Straßen mit Radverbot ohne Gehweg sind gesperrt. An einer Ampelkreuzung wartet das Rad einmal, auch wenn es mehrere Ampeln derselben Kreuzung passiert. Nachts gilt wie zu Fuß der Umweg um dunkle Wege, Hitze zählt auf dem Rad nicht.',
    l: 'Mit dem Fahrrad sind Sie schneller. Auf dem Geh-Weg und in der Fußgänger-Zone schieben Sie. Gegen die Einbahn-Straße auch.',
  },
  'wie-p6': {
    n: 'Das Stadtmittel gibt an, wie viele ihrer Ziele die Menschen in Ingolstadt im Durchschnitt in 15 Minuten zu Fuß erreichen. Grundlage sind die bewohnten 100-Meter-Zellen aus dem Zensus 2022. Beim Kind zählen die unter 18-Jährigen, bei der älteren Person die Menschen ab 65.',
    l: 'Wir vergleichen Ihre Adresse mit der ganzen Stadt. Die Zahlen dafür kommen aus der Volks-Zählung 2022.',
  },
  zurueck: { n: '← Zurück zu meinem Ergebnis', l: '← Zurück' },
  'blicke-h': { n: 'Mehr mit der Karte herausfinden', l: 'Das kann die Karte noch' },
  'blick-alle-b': { n: 'Wer kommt wie weit?', l: 'Wer kommt wie weit?' },
  'blick-alle-s': { n: 'Kind, ältere Person und Rollstuhl im Vergleich, vom selben Punkt aus.', l: 'Kinder, ältere Menschen und Menschen im Rollstuhl im Vergleich.' },
  'blick-alle-l': { n: 'Vergleichen', l: 'Ansehen' },
  'blick-bezirk-b': { n: 'Welchem Bezirk fehlt was?', l: 'Wo fehlt etwas?' },
  'blick-bezirk-s': { n: 'Alle zwölf Bezirke und wie viele Menschen dort zum Beispiel eine Apotheke erreichen.', l: 'Alle Stadt-Bezirke im Vergleich.' },
  'blick-bezirk-l': { n: 'Bezirke ansehen', l: 'Ansehen' },
  'blick-neu-b': { n: 'Was würde ein neuer Ort ändern?', l: 'Was wäre mit einem neuen Ort?' },
  'blick-neu-s': { n: 'Setzen Sie einen Supermarkt oder Spielplatz auf die Karte und sehen Sie, wem er hilft.', l: 'Setzen Sie zum Beispiel einen Spiel-Platz auf die Karte.' },
  'blick-neu-l': { n: 'Ausprobieren', l: 'Ausprobieren' },
  'neu-kat-label': { n: 'Was soll dazukommen?', l: 'Was soll neu sein?' },
  'neu-setzen': { n: 'Auf die Karte setzen', l: 'Auf die Karte setzen' },
  'neu-weg': { n: 'Entfernen', l: 'Weg-nehmen' },
  'luecken-h2': { n: 'Was die Karte nicht weiß', l: 'Was die Karte nicht weiß' },
  'luecken-liste': {
    n: '<li><strong>Fehlende Orte:</strong> Außer bei Hausärzten und Grundschulen kommt nur vor, was in OpenStreetMap steht. Viele Arztpraxen stehen dort ohne Fachrichtung und zählen hier als Hausarzt. Ein Bürgerbüro und Carsharing-Stationen sind gar nicht eingetragen und fehlen deshalb als Ziel.</li>' +
      '<li><strong>Hausärzte:</strong> In OpenStreetMap fehlen viele Praxen, in der Altstadt fehlten alle. Wir haben ' + KAT.hausarzt.orte.filter((i) => ORTE.orte[i][8].startsWith('praxis:')).length + ' Praxen von Hand ergänzt, mit Adressen von ihren eigenen Webseiten oder aus mindestens zwei Verzeichnissen. Die Karte kennt damit ' + KAT.hausarzt.orte.length + ' Praxen. Vollständig ist das wahrscheinlich nicht: Die <a href="https://www.kvb.de/fileadmin/kvb/Ueber-uns/Versorgungssituation/Versorgungsatlas/KVB-Versorgungsatlas-Hausaerzte.pdf" target="_blank" rel="noopener noreferrer">Kassenärztliche Vereinigung Bayerns</a> zählt in Ingolstadt 90 Hausärztinnen und Hausärzte (Stand 7. August 2026), von denen oft mehrere in einer Praxis arbeiten.</li>' +
      '<li><strong>Grundschulen:</strong> Die Karte folgt der <a href="https://www.ingolstadt.de/schulen" target="_blank" rel="noopener noreferrer">Liste der Stadt</a> mit ' + KAT.grundschule.orte.length + ' Schulen, zwei davon sind privat. Förderschulen sind nicht dabei. Gezeigt wird die nächste Schule. Welche Schule zuständig ist, richtet sich nach dem Schulsprengel und kann eine andere sein. Die Grundschule Haunwöhr ist während der Sanierung im Schulzentrum Südwest untergebracht, laut Hochbauamt voraussichtlich bis zum 1. Quartal 2027.</li>' +
      '<li><strong>Stadtgrenze:</strong> Orte in Nachbargemeinden, etwa ein Supermarkt in Gaimersheim, fehlen. Am Stadtrand sieht die Lage deshalb schlechter aus, als sie ist.</li>' +
      '<li><strong>Kind:</strong> Haupt- und Sammelstraßen sind oft nur als Mittellinie eingetragen. Die Karte merkt sich deshalb, auf welcher Straßenseite das Kind geht, und lässt es nur an einer eingetragenen Ampel oder einem Zebrastreifen auf die andere Seite wechseln. Fehlt dort die Angabe zur Querung, sperrt die Karte zu viel; liegt ein Gehweg nur auf einer Seite, merkt sie das nicht. Ob es einen Gehweg gibt, steht nur an rund 2.000 Straßen; ohne Angabe nimmt die Karte einen an.</li>' +
      '<li><strong>Rollstuhl und Kinderwagen:</strong> Ob ein Weg befahrbar ist, steht nur an 86 Wegen, hohe Bordsteine an wenigen Stellen. Treppen sind dagegen fast vollständig eingetragen. Aufzüge an Unterführungen fehlen meist.</li>' +
      '<li><strong>Nacht:</strong> Beleuchtung steht nur an etwa 3.200 von 17.000 Wegen. Ohne Angabe gelten Straßen und Gehwege als hell, Pfade und Feldwege als dunkel.</li>' +
      '<li><strong>Hitze:</strong> Schatten ist geschätzt: Ein Weg gilt als schattig, wenn er durch Wald oder Park führt oder nah an eingetragenen Bäumen. Viele Straßenbäume fehlen in OpenStreetMap. Trinkwasserbrunnen kommen aus OpenStreetMap und dem Datensatz der Stadt (zusammen 15); Brunnen in Parks oder Schulen ohne Eintrag fehlen.</li>' +
      '<li><strong>Bus:</strong> Die Wartezeit nimmt den Takt aller Linien an einer Haltestelle zusammen; fährt die passende Linie seltener, wartet man länger. Verspätungen, Baustellen-Umleitungen und Anschlüsse, die genau passen, kennt die Karte nicht. Ein- und Aussteigen sind für Rollstuhl und Kinderwagen als möglich angenommen.</li>' +
      '<li><strong>Rad:</strong> Die Karte kennt nicht, wie gut ein Radweg ist, ob Räder an einer Ampel länger warten, wo man das Rad abstellen kann und ob eine Einbahnstraße für Räder frei ist, wenn das in OpenStreetMap fehlt (dann wird geschoben). An einer Ampelkreuzung wartet das Rad einmal; Ampelknoten bis ' + RAD.kreuzung_m + ' Meter auseinander gelten als eine Kreuzung.</li>' +
      '<li><strong>Öffnungszeiten:</strong> Die Karte rechnet, als hätte alles offen.</li>' +
      '<li><strong>Bänke und Ampeln:</strong> Sitzbänke sind lückenhaft; wo keine eingetragen ist, rechnet die Karte für ältere Menschen mit Pausen. Ampeln zählen, wo sie eingetragen sind.</li>',
    l: '<li>Manche Orte fehlen auf der Karte. Zum Beispiel Ärzte.</li>' +
      '<li>Die Karte zeigt die nächste Grund-Schule. Ihr Kind muss vielleicht in eine andere Schule gehen. Das bestimmt die Stadt.</li>' +
      '<li>Orte außerhalb von Ingolstadt fehlen.</li>' +
      '<li>Die Karte weiß nicht überall, wo Licht ist. Und wo Schatten ist.</li>' +
      '<li>Kinder gehen auf der Karte nur an der Ampel oder am Zebra-Streifen über große Straßen. Manche Ampeln fehlen auf der Karte.</li>' +
      '<li>Die Karte weiß nicht überall, wo ein Rollstuhl fahren kann.</li>' +
      '<li>Busse kommen manchmal zu spät. Das weiß die Karte nicht.</li>' +
      '<li>Die Karte weiß nicht, wie gut ein Rad-Weg ist.</li>' +
      '<li>Die Karte weiß nicht, wann ein Geschäft offen ist.</li>',
  },
  mithelfen: {
    n: 'Fehlt etwas? Orte und Wege lassen sich in <a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> selbst eintragen, auch Beleuchtung, Gehwege und Bordsteine; nach dem nächsten Daten-Update erscheinen sie hier. Wie das geht, steht auf der Seite <a href="beteiligen.html#wege-eintragen">Beteiligen</a>.',
    l: 'Fehlt etwas? Sie können es bei <a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> eintragen. Wie das geht, steht auf der Seite <a href="beteiligen.html#wege-eintragen">Mitmachen</a>.',
  },
};

const zahlDE = (x) => x.toLocaleString('de-DE');
function tabelle() {
  const faktor = (x) => (x ? '×' + zahlDE(x) : '–');
  const zeilen = [
    [t('Gehtempo', 'So schnell'), (p) => zahlDE(p.kmh) + ' km/h'],
    [t('Mit dem Rad', 'Mit dem Fahrrad'), (p) => (p.rad_kmh ? zahlDE(p.rad_kmh) + ' km/h' : t('kein Rad', 'kein Rad'))],
    [t('Ampel', 'Ampel'), (p) => '+' + p.ampel_s + ' s'],
    [t('Treppe', 'Treppe'), (p) => (p.treppe_s === null ? t('gesperrt', 'geht nicht') : p.treppe_s ? '+' + p.treppe_s + ' s' : '–')],
    [t('Ohne Bank', 'Keine Bank'), (p) => (p.bank_s ? '+' + p.bank_s + ' s je ' + BANK_ABSTAND_M + ' m' : '–')],
    [t('Haupt- und Sammelstraßen queren', 'Über große Straßen'), (p) => (p.nur_gesichert_queren ? t('nur Ampel, Zebrastreifen', 'nur Ampel, Zebra-Streifen') : t('überall', 'überall'))],
    [t('Große Straße ohne Gehweg', 'Große Straße ohne Geh-Weg'), (p) => (p.gehweg_noetig ? t('gesperrt', 'geht nicht') : '–')],
    [t('Hoher Bordstein, Drängelgitter, „nicht rollstuhlgerecht“', 'Hoher Bord-Stein'), (p) => (p.hindernisse_gesperrt ? t('gesperrt', 'geht nicht') : '–')],
    [t('Kies, Schotter, Erde', 'Kies-Weg'), (p) => faktor(p.faktor_unbefestigt)],
    [t('Kopfsteinpflaster', 'Pflaster-Steine'), (p) => faktor(p.faktor_pflaster)],
    [t('Fußweg oder Pfad ohne Namen', 'Weg ohne Namen'), (p) => faktor(p.faktor_unbenannt)],
    [t('Zufahrt ohne Namen', 'Zufahrt ohne Namen'), (p) => faktor(p.faktor_unbenannt_zufahrt)],
    [t('Nacht: unbeleuchteter Weg', 'Nachts: Weg ohne Licht'), (p) => (p.nachts_gesperrt ? t('gesperrt', 'geht nicht') : '×' + zahlDE(BEDINGUNGEN.nacht.faktor_unbeleuchtet))],
    [t('Hitze: Weg ohne Schatten', 'Hitze: Weg ohne Schatten'), () => '×' + zahlDE(BEDINGUNGEN.hitze.faktor_ohne_schatten)],
  ];
  let html = '<div class="tabelle-rahmen"><table class="werte"><thead><tr><th><span class="sr-only">' + t('Annahme', 'Was') + '</span></th>' +
    REIHE.map((k) => '<th><i class="punkt" style="background:' + PERSONEN[k].farbe + '"></i>' + personName(k) + '</th>').join('') + '</tr></thead><tbody>';
  for (const [label, f] of zeilen) html += '<tr><th>' + label + '</th>' + REIHE.map((k) => '<td>' + f(PERSONEN[k]) + '</td>').join('') + '</tr>';
  html += '</tbody></table></div>';
  $('werte').innerHTML = html + '<p class="fuss">' + t(
    '„Ohne Bank“: auf Wegstücken, an denen in ' + BANK_NAEHE_M + ' m Umkreis keine Sitzbank eingetragen ist. Ampel: an jedem Knoten mit Fußgängerampel oder Ampelkreuzung. Die Besucherin startet vom selben Punkt wie alle; „Ab Hauptbahnhof“ setzt den Startpunkt dorthin. Rad: Schieben ' + zahlDE(RAD.schieben_kmh) + ' km/h, Treppe +' + RAD.treppe_s + ' s, Ampel einmal je Kreuzung; von den übrigen Zeilen gelten auf dem Rad nur Ampel, Wege ohne Namen und Nacht. Diese Werte stehen in <code>data/wege-personen.json</code>.',
    'Die Werte sind geschätzt.') + '</p>';
}

function quellen() {
  $('quellen-block').innerHTML = '<p><strong>' + t('Quellen', 'Woher die Daten kommen') + '</strong></p><ul>' +
    '<li>' + t('Wege, Orte und Grundkarte', 'Wege und Karte') + ': © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a>, ODbL 1.0; ' +
    t('Kartenstil und Kacheln', 'Karten-Stil') + ': <a href="https://protomaps.com" target="_blank" rel="noopener noreferrer">Protomaps</a></li>' +
    '<li>' + t('Stadtbezirke', 'Stadt-Bezirke') + ': Stadt Ingolstadt, CC BY 3.0 DE</li>' +
    '<li>' + t('Karte im Browser', 'Karte') + ': <a href="https://maplibre.org" target="_blank" rel="noopener noreferrer">MapLibre GL JS</a> (BSD-3)</li>' +
    '<li>' + t('Fahrplan (Mit Bus)', 'Bus-Fahrplan') + ': Soll-Fahrplandaten der Ingolstädter Verkehrsgesellschaft (INVG) / ' +
    '<a href="https://www.vgi.de" target="_blank" rel="noopener noreferrer">VGI</a>, CC BY-SA 3.0 DE, ' + t('nicht kommerziell; daraus abgeleitet data/wege-bus.js unter derselben Lizenz', 'nicht für Geld') + '</li>' +
    '<li>' + t('Trinkwasserbrunnen', 'Trink-Wasser') + ': ' + t('zusätzlich', 'auch') + ' Stadt Ingolstadt, CC BY 4.0</li>' +
    '<li>' + t('Hausarztpraxen, die in OpenStreetMap fehlen: von Hand ergänzt, Belege je Praxis in data/hausaerzte.json', 'Manche Haus-Ärzte: von uns selbst eingetragen') + '</li>' +
    '<li>' + t('Grundschulen: Liste und Schulwegpläne 2026 der Stadt Ingolstadt', 'Grund-Schulen: Liste der Stadt Ingolstadt') + '</li></ul>' +
    '<p>' + t('Stand der Wegedaten: ', 'Stand: ') + NETZ.erzeugt_am.split('-').reverse().join('.') + '. ' +
    t('Alle Berechnungen laufen in Ihrem Browser; Startpunkt, Adresse und Standort werden nicht übertragen.',
      'Alles bleibt auf Ihrem Gerät.') + '</p>';
}

/* Kurze Namen in der Auswahl; ohne Rad (Kind, Rollstuhl) beim Rad nicht waehlbar. */
function personenBeschriften() {
  document.querySelectorAll('[data-person]').forEach((e) => { e.textContent = t(...KURZ[e.dataset.person]); });
  document.querySelectorAll('input[name="person"]').forEach((e) => { e.disabled = zustand.art === 'rad' && !PERSONEN[e.value].rad_kmh; });
}

function texteAnwenden() {
  for (const id of Object.keys(TEXTE)) {
    const e = $('txt-' + id);
    if (e) e.innerHTML = TEXTE[id][leicht ? 'l' : 'n'];
  }
  personenBeschriften();
  $('adresse').placeholder = t('z. B. Theresienstraße 22', 'Ihre Adresse');
  tabelle();
  quellen();
  sparplan();
  $('standort').title = TEXTE.standort[leicht ? 'l' : 'n'];
  if (letztes) { zeigePanel(); zeichneKarte(); zeigeNeu(); }
  if (zustand.ansicht === 'bezirk') zeigeBezirke();
}

/* ---------------------------------------------------------------- Start */
if (!NETZ || !ORTE || !BEZ || !ADR || !window.pmtiles || !window.basemaps) {
  $('ziele').innerHTML = '<p class="ziel-fehler">' + t('Die Kartendaten konnten nicht geladen werden.', 'Die Karte geht gerade nicht.') + '</p>';
} else {
  const btn = $('btn-leicht');
  btn.setAttribute('aria-pressed', leicht ? 'true' : 'false');
  btn.addEventListener('click', () => {
    leicht = !leicht;
    btn.setAttribute('aria-pressed', leicht ? 'true' : 'false');
    try { localStorage.setItem(LS_KEY_LEICHT, leicht ? '1' : '0'); } catch (err) { /* Storage kann gesperrt sein */ }
    texteAnwenden();
  });
  baueBedienung();
  texteAnwenden();
  rechne();       // Liste sofort, die Karte zeichnet nach, sobald sie geladen ist
  baueKarte();
  const oeffneAnker = () => {   // wege.html#wie, #sparplan, #luecken
    const d = $(location.hash.slice(1));
    if (d && d.matches('details')) { d.open = true; d.scrollIntoView(); }
  };
  window.addEventListener('hashchange', oeffneAnker);
  oeffneAnker();
  /* Von "Vor Ort" kommend: Adresse uebernehmen (seiten/portal.js, adresseUebergeben) */
  try {
    const v = JSON.parse(sessionStorage.getItem('papierpanther-adresse-uebergabe'));
    sessionStorage.removeItem('papierpanther-adresse-uebergabe');
    if (v && isFinite(v.lat) && isFinite(v.lon)) {
      $('adresse').value = v.text;
      setzeStart(v.lat, v.lon, v.text);
    }
  } catch (err) { /* Storage kann gesperrt sein */ }
  window.WEGE_TEST = {   // fuer Pruefungen in der Vorschau
    setzeStart, rechne, zustand, waehleZiel, zeigeBlick, PERSONEN, karte: () => karte, letztes: () => letztes, neu: () => neuErgebnis,
    grosseRad: (person, lat, lon, jederKnoten) => {
      const [sx, sy] = zuXY(lat, lon), g = gewichte(person, { nacht: false, hitze: false }, 'rad');
      if (jederKnoten) delete g.kreuzung;
      const z = sucheKnoten(g, [{ ...naechsteKante(sx, sy, g), t0: 0, sx, sy }], 3600).zeit;
      return Object.fromEntries((ORTE.grosse_ziele || []).map((o) => [o[0], Math.min(...o[3].map((k, j) => z[k] + o[4][j] / g.v)) / 60]));
    },
    zeiten: (person, lat, lon) => rechnePerson(person, ...zuXY(lat, lon)).such.zeit,
    treppen: () => Array.from({ length: nE }, (_, e) => e).filter((e) => TYPEN[typ[e]].treppe).map((e) => [e, von[e], nach[e], zuGeo(kx[von[e]], ky[von[e]])]),
  };   // fuer Pruefungen in der Vorschau
}
