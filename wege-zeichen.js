/* Zeichen fuer „Deine 15 Minuten“ (wege.html): Ziele, Personen, Verkehrsarten.
   Selbst gezeichnet, 24 x 24, nur Linien. Dieselben Pfade stehen in der Liste
   (als <svg>) und auf der Karte (als Bild, siehe zeichenBild()). */
export const ZEICHEN = {
  supermarkt: 'M3 4h2.5l2.3 11h10l2.2-8H6.4M9 19.5h.01M17 19.5h.01',
  baecker: 'M4 13c0-4 3.6-7 8-7s8 3 8 7c0 2.6-1.4 4-3.5 4h-9C5.4 17 4 15.6 4 13zM9 9.5l1.5 3M13 9l1.5 3',
  apotheke: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
  hausarzt: 'M6 4H5v5a4 4 0 0 0 8 0V4h-1M9 13v2.5a4.5 4.5 0 0 0 9 0V13M18 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  grundschule: 'M6 20v-9a6 6 0 0 1 12 0v9zM9.5 5.3V4h5v1.3M9 20v-5h6v5M9.5 10.5h5',
  kita: 'M4 13h7v7H4zM13 13h7v7h-7zM8.5 4h7v7h-7z',
  spielplatz: 'M5 20V5h5v4c0 5 4 9 9 9M10 9H5M5 13h5.5M19 18v2',
  park: 'M12 20v-7M12 16l3-2.5M12 4a5 5 0 0 1 4.5 7.2A3.5 3.5 0 0 1 14 16h-4a3.5 3.5 0 0 1-2.5-4.8A5 5 0 0 1 12 4z',
  haltestelle: 'M5 5h14v12H5zM5 12h14M8 17v2.5M16 17v2.5M8 14.5h.01M16 14.5h.01',
  bank_post: 'M3.5 6h17v12h-17zM3.5 7l8.5 6 8.5-6',
  buecherei: 'M12 7c-2-1.5-5-2-8-2v13c3 0 6 .5 8 2 2-1.5 5-2 8-2V5c-3 0-6 .5-8 2zM12 7v13',
  toilette: 'M7.5 6.5h.01M16.5 6.5h.01M5.5 10h4v5h-1v5h-2v-5h-1zM16.5 10l-2.5 6h1.5v4h2v-4H19zM12 4v16',
  drogerie: 'M8 10h8v10H8zM10 10V7h4v3M11 7V4h5M8 14h8',
  kino: 'M4 9h16v11H4zM4 9l1-4 15-1 .5 3L4 9M9 5l2 3.5M14 4.5l2 3.5',
  fitness: 'M8 12h8M5.5 7.5v9M8 6v12M16 6v12M18.5 7.5v9M3 10.5v3M21 10.5v3',
  bolzplatz: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 8.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9zM12 8.5V4M15.3 10.9l4.3-1.4M14 14.8l2.7 3.7M10 14.8l-2.7 3.7M8.7 10.9L4.4 9.5',
  eis: 'M8 11l4 9.5 4-9.5zM7 11a5 5 0 1 1 10 0z',
  kirche: 'M12 3v5M10 5h4M7 20v-8l5-4 5 4v8zM12 20v-4M3.5 20v-4.5L7 13.5M20.5 20v-4.5L17 13.5M3.5 20h17',
  bahnhof: 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M9 14h.01M15 14h.01M8.5 17L6 20.5M15.5 17l2.5 3.5',
  touristinfo: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 11v5M12 8h.01',
  cafe: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.5h1.5a2.3 2.3 0 0 1 0 4.7H16M8.5 3.5v2.5M12.5 3.5v2.5',
  sehenswuerdigkeit: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  hotel: 'M3.5 6v13M3.5 16h17v3M20.5 16v-2.5a3 3 0 0 0-3-3H11V16M7.2 13.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z',
  trinkwasser: 'M12 3.5c3.5 4.5 5.5 7.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-3 2-6 5.5-10.5z',
  leihrad: 'M6 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM18 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM6 14.5L9.5 8h5.5l3 6.5M9.5 8l3 6.5H6M8 8h3M15 8V6h2',
  treff: 'M8.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM16 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.5 19v-2a5 5 0 0 1 10 0v2M15.5 13.5a4 4 0 0 1 5 4V19',
  // Personen
  erwachsene: 'M12.5 6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM12 8.5l-1 6 3.5 2.5.5 4.5M11 14.5L8 21.5M12 8.5L8 11v3M12.3 9.5l2 2.5 2.7.7',
  kind: 'M12 9.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM12 12v5M12 17l-2.5 4.5M12 17l2.5 4.5M7.5 11.5l4.5 1.5 4.5-1.5',
  aeltere: 'M11 6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM10.5 8.5c-2 1.5-2.5 3.5-2 6.5l3 2 .5 4.5M8.5 15L7 21.5M10.5 9.5l2.5 3 3.5.5M16.5 13v8.5M16.5 13c0-1.5 2-1.5 2 0',
  rollstuhl: 'M10 5.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM10 8v6h5.5l2.5 5.5 2-.7M10 10.5h4.5M8 12a5 5 0 1 0 6.5 6.5',
  besucher: 'M10 6a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 10 6zM10 8.5v6.5l2 6.5M10 15l-2.5 6.5M10 9.5l3 3h3M14.5 14h5v6h-5zM16 14v-1.5h2V14',
  // Verkehrsarten
  fuss: 'M12.5 6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM12 8.5l-1 6 3.5 2.5.5 4.5M11 14.5L8 21.5M12 8.5L8 11v3M12.3 9.5l2 2.5 2.7.7',
  haus: 'M4 11.5L12 5l8 6.5M6.5 10v9.5h11V10',
};
ZEICHEN.bus = ZEICHEN.haltestelle;
ZEICHEN.rad = ZEICHEN.leihrad;

export function zeichenSvg(id, breite = 2) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="' + breite +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' + (ZEICHEN[id] || ZEICHEN.sehenswuerdigkeit) + '"/></svg>';
}

/* Runde Marke fuer die Karte: Zeichen auf farbigem Grund mit weissem Rand. */
export function zeichenBild(id, grund, strich, groesse = 30) {
  const k = 2, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = groesse * k;
  x.scale(k, k);
  x.beginPath(); x.arc(groesse / 2, groesse / 2, groesse / 2 - 1, 0, 7);
  x.fillStyle = '#fff'; x.fill();
  x.beginPath(); x.arc(groesse / 2, groesse / 2, groesse / 2 - 3, 0, 7);
  x.fillStyle = grund; x.fill();
  const s = (groesse - 12) / 24;
  x.translate(6, 6); x.scale(s, s);
  x.strokeStyle = strich; x.lineWidth = 2.3; x.lineCap = x.lineJoin = 'round';
  x.stroke(new Path2D(ZEICHEN[id] || ZEICHEN.sehenswuerdigkeit));
  return { bild: x.getImageData(0, 0, c.width, c.height), dichte: k };
}
