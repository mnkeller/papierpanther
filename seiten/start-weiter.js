/* Alte Links auf die Startseite weiterreichen.
   Bis Dezember 2026 war index.html die Liste aller Beratungen mit Filtern;
   die steht jetzt auf beratungen.html. Geteilte Links wie
   index.html?bezirk=IV, ?q=Kita oder #filter sollen weiter dort landen.
   Laeuft vor allem anderen, damit die Titelseite gar nicht erst aufbaut. */
(function () {
  'use strict';
  var p = new URLSearchParams(location.search);
  var alt = ['bezirk', 'stand', 'status', 'lebenslage', 'anlass', 'q', 'ebene', 'kette', 'ort', 'ref'];
  var weiter = alt.some(function (k) { return p.has(k); }) || location.hash === '#filter';
  if (!weiter) return;
  /* Filter hinter "#" weitergeben und hier aus der Adresse nehmen: So sieht sie
     weder der Server noch einmal noch die Aufrufzaehlung als Herkunft. */
  var filter = location.search.slice(1), ziel = location.hash.slice(1);
  if (filter && ziel === 'grafisch') filter += '&grafisch';
  try { history.replaceState(null, '', location.pathname); } catch (err) { /* file:// */ }
  location.replace('beratungen.html#' + (filter || ziel));
})();
