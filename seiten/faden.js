/* Baustein fuer die Seiten "Kurz erklaert": ein roter Faden je Themenseite.

   Eine Buehne, ein Diagramm. Jeder Schritt beschreibt das Diagramm als Liste
   von Marken (Rechteck, Text, Linie, Linienzug), jede mit einem Schluessel.
   Beim Wechsel wandern Marken mit gleichem Schluessel an ihren neuen Platz,
   neue blenden ein, alte aus. Die Seite liefert nur die Schritte:
     { h, p: [..], ueber, titel, fuss, szene: function () { return [Marken]; },
       l: { h, p: [..], ueber } }
   "l" ist die Fassung in Einfacher Sprache. Das Diagramm bleibt in beiden
   Fassungen dasselbe. Feste Texte im HTML tragen ihre einfache Fassung im
   Attribut data-l. Der Knopf #btn-leicht schaltet um; der Zustand liegt wie
   auf den Themenseiten in localStorage.
   Erwartet im Dokument: #schritte, #faden-linie, #buehne-svg, #buehne-titel,
   #buehne-fuss, #txt-lede. Legt genau einen Namen an: PP_FADEN. */
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  function fm(n, stellen) {
    return new Intl.NumberFormat("de-DE", { minimumFractionDigits: stellen || 0, maximumFractionDigits: stellen || 0 }).format(n);
  }

  function R(k, x, y, w, h, fill, mehr) { return Object.assign({ k: k, t: "rect", x: x, y: y, w: w, h: h, fill: fill, o: 1 }, mehr); }
  function T(k, x, y, txt, cls, anker, mehr) { return Object.assign({ k: k, t: "text", x: x, y: y, txt: txt, cls: cls || "d-klein", anker: anker || "start", o: 1 }, mehr); }
  function L(k, x1, y1, x2, y2, stroke, mehr) { return Object.assign({ k: k, t: "line", x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, o: 1 }, mehr); }
  function P(k, pts, stroke, mehr) { return Object.assign({ k: k, t: "path", pts: pts, stroke: stroke, o: 1 }, mehr); }

  /* ---- Buehne: Marken zeichnen und bewegen ----------------------------- */
  var svg = document.getElementById("buehne-svg");
  /* "deck" liegt ueber den Flaechen: helle Unterlage fuer Beschriftungen. */
  var ebenen = { rect: null, deck: null, line: null, path: null, text: null };
  ["rect", "deck", "path", "line", "text"].forEach(function (t) {
    ebenen[t] = document.createElementNS(NS, "g"); svg.appendChild(ebenen[t]);
  });
  var ZAHLEN = { rect: ["x", "y", "w", "h", "o"], text: ["x", "y", "o"], line: ["x1", "y1", "x2", "y2", "o"], path: ["o"] };
  var knoten = {}, lauf = 0;
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function werte(m) {
    var w = {};
    ZAHLEN[m.t].forEach(function (n) { w[n] = m[n]; });
    if (m.t === "path") w.pts = m.pts.slice();
    return w;
  }
  function fest(el, m) {
    if (m.t === "rect") {
      el.setAttribute("fill", m.fill); el.setAttribute("rx", m.rx == null ? 3 : m.rx);
      if (m.stroke) { el.setAttribute("stroke", m.stroke); el.setAttribute("stroke-width", m.sw || 1); }
      if (m.dash) el.setAttribute("stroke-dasharray", m.dash);
    } else if (m.t === "text") {
      el.setAttribute("class", m.cls); el.setAttribute("text-anchor", m.anker); el.textContent = m.txt;
    } else {
      el.setAttribute("stroke", m.stroke); el.setAttribute("stroke-width", m.sw || (m.t === "path" ? 3.5 : 1.2));
      el.setAttribute("fill", "none"); el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round");
      if (m.dash) el.setAttribute("stroke-dasharray", m.dash); else el.removeAttribute("stroke-dasharray");
    }
  }
  function setze(k) {
    var el = k.el, w = k.jetzt;
    if (k.t === "rect") {
      el.setAttribute("x", w.x); el.setAttribute("y", w.y);
      el.setAttribute("width", Math.max(0, w.w)); el.setAttribute("height", Math.max(0, w.h));
    } else if (k.t === "text") {
      el.setAttribute("x", w.x); el.setAttribute("y", w.y);
    } else if (k.t === "line") {
      el.setAttribute("x1", w.x1); el.setAttribute("y1", w.y1); el.setAttribute("x2", w.x2); el.setAttribute("y2", w.y2);
    } else {
      var d = "";
      for (var i = 0; i < w.pts.length; i += 2) d += (i ? "L" : "M") + w.pts[i].toFixed(1) + " " + w.pts[i + 1].toFixed(1);
      el.setAttribute("d", d);
    }
    el.setAttribute("opacity", w.o);
  }
  function misch(a, b, t) { return a + (b - a) * t; }
  function weich(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function zeige(marken, dauer) {
    var ziel = {}, nr = ++lauf;
    marken.forEach(function (m) { ziel[m.k] = m; });
    Object.keys(knoten).forEach(function (key) {
      var k = knoten[key];
      k.von = JSON.parse(JSON.stringify(k.jetzt));
      if (ziel[key] && ziel[key].t === k.t) {
        k.nach = werte(ziel[key]); k.geht = false; fest(k.el, ziel[key]);
        if (k.t === "path" && k.von.pts.length !== k.nach.pts.length) k.von.pts = k.nach.pts.slice();
      } else {
        k.nach = JSON.parse(JSON.stringify(k.jetzt)); k.nach.o = 0; k.geht = true;
      }
    });
    marken.forEach(function (m) {
      if (knoten[m.k] && !knoten[m.k].geht) return;
      if (knoten[m.k]) { knoten[m.k].el.remove(); delete knoten[m.k]; }
      var el = document.createElementNS(NS, m.t === "path" ? "path" : m.t);
      var ebene = ebenen[m.t === "rect" && m.oben ? "deck" : m.t];
      /* "unten" legt eine Flaeche hinter alles, was schon steht. */
      if (m.unten) ebene.insertBefore(el, ebene.firstChild); else ebene.appendChild(el);
      fest(el, m);
      var start = werte(m); start.o = 0;
      /* Neue Saeulen wachsen von der Grundlinie. */
      if (m.t === "rect" && m.h > 80 && m.w < 80) { start.y = m.y + m.h; start.h = 0; }
      knoten[m.k] = { el: el, t: m.t, jetzt: start, von: JSON.parse(JSON.stringify(start)), nach: werte(m), geht: false };
      setze(knoten[m.k]);
    });
    var t0 = null;
    function bild(jetzt) {
      if (nr !== lauf) return;
      if (t0 === null) t0 = jetzt;
      var t = dauer ? Math.min(1, (jetzt - t0) / dauer) : 1, e = weich(t);
      Object.keys(knoten).forEach(function (key) {
        var k = knoten[key];
        ZAHLEN[k.t].forEach(function (n) { k.jetzt[n] = misch(k.von[n], k.nach[n], e); });
        if (k.t === "path") k.jetzt.pts = k.nach.pts.map(function (p, i) { return misch(k.von.pts[i], p, e); });
        setze(k);
        if (t === 1 && k.geht) { k.el.remove(); delete knoten[key]; }
      });
      if (t < 1) window.requestAnimationFrame(bild);
    }
    if (!dauer || document.hidden) bild(0); else window.requestAnimationFrame(bild);
  }

  /* ---- Einfache Sprache ------------------------------------------------- */
  var LS_KEY_LEICHT = "papierpanther-leichte-sprache";
  var leicht = false;
  try { leicht = localStorage.getItem(LS_KEY_LEICHT) === "1"; } catch (err) { /* Storage kann gesperrt sein */ }
  /* Zahlen mit Einheit fuer die einfache Fassung: Einheiten ausgeschrieben. */
  function ls(s) {
    return String(s).replace(/Mio\.\s€/g, "Millionen Euro").replace(/\s%/g, " Prozent")
      .replace(/\s€/g, " Euro").replace(/m²/g, "Quadrat-Meter");
  }
  function festeTexte() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-l]"), function (el) {
      if (el.getAttribute("data-n") == null) el.setAttribute("data-n", el.innerHTML);
      el.innerHTML = el.getAttribute(leicht ? "data-l" : "data-n");
    });
  }

  function start(SCHRITTE, opt) {
    opt = opt || {};
    var liste = document.getElementById("schritte");
    var linie = document.getElementById("faden-linie");
    var titel = document.getElementById("buehne-titel"), fuss = document.getElementById("buehne-fuss");
    var lede = document.getElementById("txt-lede");
    var weiter = document.querySelector(".auftakt .weiter");

    function fuelle(li, s, i) {
      var t = leicht && s.l ? s.l : s;
      li.innerHTML = "<p class=\"nr\">" + (i < 9 ? "0" : "") + (i + 1) + " / " + (SCHRITTE.length < 10 ? "0" : "") + SCHRITTE.length + "</p>" +
        "<h2>" + t.h + "</h2>" + t.p.filter(Boolean).map(function (p) { return "<p>" + p + "</p>"; }).join("") +
        /* Auf dem Handy ist die Fusszeile der Buehne ausgeblendet; Quelle und Vorbehalte stehen dann hier. */
        (s.fuss ? "<p class=\"fuss-mobil\">" + s.fuss + "</p>" : "") +
        (t.ueber ? "<p class=\"ueber\">" + t.ueber + "</p>" : "");
    }
    function texte() {
      document.body.classList.toggle("leicht", leicht);
      if (weiter) weiter.firstChild.textContent = SCHRITTE.length + (leicht ? " Schritte. Ein Bild. " : " Schritte, ein Diagramm ");
      if (lede && opt.lede) lede.textContent = leicht && opt.ledeLeicht ? opt.ledeLeicht : opt.lede;
      festeTexte();
      elemente.forEach(function (li, i) { fuelle(li, SCHRITTE[i], i); });
    }
    var elemente = SCHRITTE.map(function () {
      var li = document.createElement("li");
      li.className = "schritt";
      liste.appendChild(li);
      return li;
    });
    texte();

    var aktiv = -1;
    function schalte(i) {
      if (i === aktiv) return;
      var erst = aktiv < 0;
      aktiv = i;
      elemente.forEach(function (el, n) {
        el.classList.toggle("aktiv", n === i);
        el.classList.toggle("erreicht", n <= i);
      });
      var s = SCHRITTE[i];
      if (erst || ruhig) { titel.textContent = s.titel; fuss.textContent = s.fuss; }
      else {
        titel.classList.add("blass"); fuss.classList.add("blass");
        window.setTimeout(function () {
          titel.textContent = SCHRITTE[aktiv].titel; fuss.textContent = SCHRITTE[aktiv].fuss;
          titel.classList.remove("blass"); fuss.classList.remove("blass");
        }, 220);
      }
      zeige(s.szene(), erst || ruhig ? 0 : 850);
    }

    var wartet = false;
    function messe() {
      wartet = false;
      var schmal = window.matchMedia("(max-width: 860px)").matches;
      var marke = window.innerHeight * (schmal ? 0.82 : 0.6), i = 0;
      elemente.forEach(function (el, n) {
        var r = el.getBoundingClientRect();
        var punkt = schmal ? r.top + r.height * 0.45 : r.top + r.height * 0.3;
        if (punkt < marke) i = n;
      });
      schalte(i);
      var kasten = liste.getBoundingClientRect();
      var laenge = Math.max(0, Math.min(kasten.height, marke - kasten.top));
      linie.style.height = laenge + "px";
    }
    function beiScroll() {
      if (wartet) return;
      wartet = true;
      if (document.hidden) messe(); else window.requestAnimationFrame(messe);
    }
    /* Die Buehne klebt unter der Kopfzeile, solange diese selbst klebt (Breitbild). */
    var kopf = document.querySelector(".site-header");
    function kopfHoehe() {
      if (!kopf) return;
      var klebt = getComputedStyle(kopf).position === "sticky";   // am Handy scrollt sie weg
      document.documentElement.style.setProperty("--kopf-h", (klebt ? Math.round(kopf.getBoundingClientRect().height) : 0) + "px");
    }
    window.addEventListener("scroll", beiScroll, { passive: true });
    window.addEventListener("resize", function () { kopfHoehe(); beiScroll(); });
    window.addEventListener("load", function () { kopfHoehe(); beiScroll(); });
    kopfHoehe();
    messe();

    var knopf = document.getElementById("btn-leicht");
    if (knopf) {
      knopf.setAttribute("aria-pressed", leicht ? "true" : "false");
      knopf.addEventListener("click", function () {
        leicht = !leicht;
        knopf.setAttribute("aria-pressed", leicht ? "true" : "false");
        try { localStorage.setItem(LS_KEY_LEICHT, leicht ? "1" : "0"); } catch (err) { /* Storage kann gesperrt sein */ }
        texte();
        /* Die Schritte sind jetzt anders hoch; Kopfzeile und aktiver Schritt neu bestimmen. */
        window.setTimeout(function () { kopfHoehe(); messe(); }, 0);
      });
    }
  }

  /* Auf schmalen Bildschirmen ist die Diagrammschrift groesser (faden.css); Unterlagen rechnen damit. */
  function schrift() { return window.matchMedia && window.matchMedia("(max-width: 860px)").matches ? 1.33 : 1; }

  window.PP_FADEN = { R: R, T: T, L: L, P: P, fm: fm, start: start, schrift: schrift, ls: ls };
})();
