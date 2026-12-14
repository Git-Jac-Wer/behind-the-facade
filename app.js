/* =====================================================================
   BEHIND THE FACADE · APP LOGIC
   You normally don't need to change this file: all content comes from
   stations.js. The sections below are:
     1. Icons for the stamps
     2. Saving stamps on the visitor's phone
     3. Drawing a stamp
     4. Passport page (one double page with all stamps)
     5. Map (a simplified 3D model of the buildings)
     6. Station page
     7. QR code signs
     8. Organiser guide
     9. Switching between pages (the part after # in the address)
   ===================================================================== */
(function () {
  "use strict";

  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const paras = text => String(text || "").split(/\n\s*\n/).map(p => `<p>${esc(p.trim())}</p>`).join("");
  const B = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
  const S = Object.fromEntries(STATIONS.map(s => [s.id, s]));
  const buildingOf = st => B[st.building] || { id: "?", code: "?", address: "", name: "" };
  const numberOf = st => STATIONS.indexOf(st) + 1;
  const inkOf = st => (st.stamp && st.stamp.ink) || "#2447a6";

  const FONT_DISPLAY = '"Big Shoulders Display", "Arial Narrow", "DejaVu Sans Condensed", sans-serif';
  const FONT_MONO = '"IBM Plex Mono", "DejaVu Sans Mono", monospace';
  const FONT_SANS = '"IBM Plex Sans", "Inter", "Segoe UI", sans-serif';


  /* ------------------------------------------------------------------
     1. ICONS
     Each icon is a small drawing on a 24 x 24 grid (SVG path notation).
     Add your own here and use its name as  icon: "name"  in stations.js.
     ------------------------------------------------------------------ */
  const ICONS = {
    pendulum: '<path d="M5 2.5h14"/><path d="M12 2.5l3.6 13"/><circle cx="16.3" cy="18" r="2.6"/><path d="M4.5 21.5c4.5 1.5 10.5 1.5 15 0" stroke-dasharray="1.6 2"/>',
    field:    '<path d="M3 6.5h7M8 4.5l2 2-2 2"/><path d="M17.5 3v7M15.5 8l2 2 2-2"/><path d="M21 17.5h-7M16 15.5l-2 2 2 2"/><path d="M6.5 21v-7M4.5 16l2-2 2 2"/>',
    detector: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5.5"/><path d="M12 12c2.5-3 5.5-4.5 9-4.5"/><path d="M12 12c-.5 3.5-2.5 6.5-6 8"/><path d="M12 12c-3.5-1-6.5-.5-9 1.5"/>',
    prism:    '<path d="M12 4l8 14H4z"/><path d="M0.5 13.5l8-2"/><path d="M15.5 10.5l8-3"/><path d="M16 12.2l8 .3"/><path d="M16.5 14l7 3.5"/>',
    neuron:   '<circle cx="11" cy="12" r="3"/><path d="M11 9V4M11 4L8.5 2M11 4l2.5-2"/><path d="M8.7 14L4 18.5M4 18.5H1.5M4 18.5V21"/><path d="M14 11l8-3.5"/><path d="M18.5 9l1.5 2.5M16.3 10l1 2.3"/><path d="M12.8 14.5l2.7 6"/>',
    printer:  '<path d="M3 3v18M21 3v18"/><path d="M3 6h18"/><path d="M10 6v4h4V6"/><path d="M12 10v2.2"/><path d="M8 20h8M9 17.5h6M10.5 15h3"/><path d="M1.5 21h21"/>',
    star:     '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z"/>',
  };
  const iconSVG = name => `<svg viewBox="-1 -1 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.star}</svg>`;


  /* ------------------------------------------------------------------
     2. SAVING STAMPS
     Stamps are kept in the browser's local storage as
     { "station-id": "time collected" }. Nothing leaves the phone.
     The order of the stamps in the passport is the order they were collected.
     ------------------------------------------------------------------ */
  const KEY = "btf-passport-v1";
  function loadStamps() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  let stamps = loadStamps();
  function saveStamps() { try { localStorage.setItem(KEY, JSON.stringify(stamps)); } catch (e) { /* private mode: stamps last until the tab closes */ } }
  const has = id => Boolean(stamps[id]);
  // Collected stations, oldest first. Older saves hold only a date ("2026-12-09"),
  // newer ones a full time; both sort correctly as text.
  function collectedIds() {
    return Object.keys(stamps).filter(id => S[id])
      .sort((a, b) => (stamps[a] < stamps[b] ? -1 : stamps[a] > stamps[b] ? 1 : 0));
  }
  const collectedCount = () => collectedIds().length;
  const stampsText = n => (n === 1 ? "1 stamp" : `${n} stamps`);
  function collect(id) { if (!stamps[id]) { stamps[id] = new Date().toISOString(); saveStamps(); } }
  function fmtDate(iso) {
    const d = !iso ? new Date() : /T/.test(iso) ? new Date(iso) : new Date(iso + "T12:00:00");
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
  }
  function updatePill() {
    $("#pill").textContent = stampsText(collectedCount());
    $("#brand").textContent = SITE.title;
  }


  /* ------------------------------------------------------------------
     3. DRAWING A STAMP
     Every stamp is an SVG drawing made from the station's
     stamp settings: shape, ink, icon and label.
     ------------------------------------------------------------------ */
  let uid = 0;
  function hash(s) { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
  const rotationFor = id => (hash(id) % 19) - 9;
  const fit = (text, max, width) => Math.min(max, width / (Math.max(text.length, 1) * 0.56)).toFixed(1);

  function stampSVG(st, dateText, extraClass) {
    const s = st.stamp || {};
    const b = buildingOf(st);
    const rot = rotationFor(st.id);
    const cls = "stamp " + (extraClass || "");
    if (s.image) return `<img class="${cls} stamp-img" src="${esc(s.image)}" alt="Stamp: ${esc(st.title)}" style="--r:${rot}deg">`;

    const label = esc(String(s.label || st.title).toUpperCase());
    const foot = esc(`${b.code} · ${dateText || ""}`);
    const icon = ICONS[s.icon] || ICONS.star;
    const u = "st" + (uid++);
    const D = `font-family='${FONT_DISPLAY.replace(/"/g, "")}' font-weight="800"`;
    const M = `font-family='${FONT_MONO.replace(/"/g, "")}'`;
    const iconAt = (cx, cy, k) => `<g transform="translate(${cx} ${cy}) scale(${k}) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="${(2.3 / k).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`;
    const line = `fill="none" stroke="currentColor"`;
    let defs = "", body = "";

    switch (s.shape) {
      case "hexagon": {
        const hex = r => [0, 1, 2, 3, 4, 5].map(k => { const a = (-90 + 60 * k) * Math.PI / 180; return `${(60 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`; }).join(" ");
        body = `<polygon points="${hex(57)}" ${line} stroke-width="3"/><polygon points="${hex(51)}" ${line} stroke-width="1"/>
          <text x="60" y="42" text-anchor="middle" fill="currentColor" ${D} font-size="${fit(label, 14, 64)}" letter-spacing=".6">${label}</text>
          <path d="M26 48H94" ${line} stroke-width="1"/>
          ${iconAt(60, 66, 1.1)}
          <text x="60" y="90" text-anchor="middle" fill="currentColor" ${M} font-size="5.8">${foot}</text>`;
        break;
      }
      case "square":
        body = `<rect x="5" y="5" width="110" height="110" rx="10" ${line} stroke-width="3"/><rect x="10.5" y="10.5" width="99" height="99" rx="6" ${line} stroke-width="1"/>
          <text x="60" y="29" text-anchor="middle" fill="currentColor" ${D} font-size="${fit(label, 17, 86)}" letter-spacing=".6">${label}</text>
          <path d="M10.5 35H109.5M10.5 88H109.5" ${line} stroke-width="1"/>
          ${iconAt(60, 61.5, 1.2)}
          <text x="60" y="101" text-anchor="middle" fill="currentColor" ${M} font-size="7">${foot}</text>`;
        break;
      case "ticket":
        body = `<path d="M12 18H108A9 9 0 0 0 117 27V93A9 9 0 0 0 108 102H12A9 9 0 0 0 3 93V27A9 9 0 0 0 12 18Z" ${line} stroke-width="3"/>
          <rect x="9" y="24" width="102" height="72" rx="3" ${line} stroke-width="1" stroke-dasharray="3 2.4"/>
          <path d="M37 24V96" ${line} stroke-width="1" stroke-dasharray="2 2"/>
          ${iconAt(23, 60, 0.95)}
          <text x="77" y="42" text-anchor="middle" fill="currentColor" ${M} font-size="6" letter-spacing="1">STATION ${numberOf(st) || ""}</text>
          <text x="77" y="64" text-anchor="middle" fill="currentColor" ${D} font-size="${fit(label, 17, 56)}" letter-spacing=".4">${label}</text>
          <text x="77" y="80" text-anchor="middle" fill="currentColor" ${M} font-size="6">${foot}</text>`;
        break;
      default: /* circle */
        defs = `<path id="t${u}" d="M19 60A41 41 0 0 1 101 60"/><path id="b${u}" d="M14 60A46 46 0 0 0 106 60"/>`;
        body = `<circle cx="60" cy="60" r="56" ${line} stroke-width="3"/><circle cx="60" cy="60" r="51" ${line} stroke-width="1"/><circle cx="60" cy="60" r="35" ${line} stroke-width="1"/>
          <text fill="currentColor" ${D} font-size="${fit(label, 13, 104)}" letter-spacing="1"><textPath href="#t${u}" startOffset="50%" text-anchor="middle">${label}</textPath></text>
          <text fill="currentColor" ${M} font-size="6.6" letter-spacing=".8"><textPath href="#b${u}" startOffset="50%" text-anchor="middle">${foot}</textPath></text>
          <circle cx="14" cy="60" r="1.6" fill="currentColor"/><circle cx="106" cy="60" r="1.6" fill="currentColor"/>
          ${iconAt(60, 60, 1.25)}`;
    }

    // The filter gives the print an uneven, inky look.
    defs += `<filter id="g${u}" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${hash(st.id) % 97}" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.5" result="m"/>
      <feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

    return `<svg class="${cls}" viewBox="0 0 120 120" style="--r:${rot}deg;color:${esc(inkOf(st))}" role="img" aria-label="Stamp ${label}${dateText ? ", " + esc(dateText) : ""}">
      <defs>${defs}</defs><g filter="url(#g${u})">${body}</g></svg>`;
  }

  const emptySlot = st => `<div class="empty" aria-hidden="true">${iconSVG(st.stamp && st.stamp.icon)}</div>`;


  /* ------------------------------------------------------------------
     4. PASSPORT PAGE
     ------------------------------------------------------------------ */
  function renderPassport(notice) {
    const view = $("#view-passport");
    const ids = collectedIds(), n = ids.length, N = STATIONS.length;
    view.innerHTML = `
      ${notice ? `<p class="notice">${esc(notice)}</p>` : ""}
      <header class="mast">
        <p class="eyebrow">${esc(SITE.place || "A campus trail")}</p>
        <h1>${esc(SITE.title)}</h1>
        <p class="lead">${esc(SITE.intro)}</p>
      </header>
      <ol class="howto">
        <li><b>Scan</b>the QR code next to an exhibit</li>
        <li><b>Read</b>what it shows and how it works</li>
        <li><b>Collect</b>its stamp in this passport</li>
      </ol>
      <section class="passport" aria-label="${esc(SITE.passportName)}">
        <div class="spread">
          <div class="spread-top"><span>${esc(SITE.passportName)}</span><span>${esc(stampsText(n))}</span></div>
          <ol class="spread-grid" aria-label="Stamps, in the order you collected them">
            ${ids.map(id => `
              <li class="slot">
                ${stampSVG(S[id], fmtDate(stamps[id]))}
                <span class="t">${esc(S[id].title)}</span>
              </li>`).join("")}
          </ol>
          ${n === N && N > 0 ? `<p class="complete">${esc(SITE.completeText)}</p>` : ""}
        </div>
      </section>
      <section id="map" aria-labelledby="map-title" style="display:grid;gap:14px">
        <h2 id="map-title">Where to find them</h2>
        ${mapHTML()}
      </section>
      <div class="tools" id="reset-wrap"></div>`;
    resetButton();
  }

  function resetButton() {
    const wrap = $("#reset-wrap");
    if (!wrap) return;
    wrap.innerHTML = `<button type="button" class="btn small" id="reset">Clear my stamps</button>`;
    $("#reset").onclick = () => {
      wrap.innerHTML = `<span class="confirm"><span>Remove all stamps from this phone?</span>
        <button type="button" class="btn small" id="reset-yes">Remove</button>
        <button type="button" class="btn small" id="reset-no">Keep them</button></span>`;
      $("#reset-yes").onclick = () => { stamps = {}; saveStamps(); updatePill(); renderPassport(); };
      $("#reset-no").onclick = resetButton;
    };
  }


  /* ------------------------------------------------------------------
     5. MAP
     Without a floor plan picture, the map is a small 3D model of the
     buildings, seen from the street. Sizes come from "buildings" in
     stations.js, the pins from "map" of each station. With
     SITE.floorplan set, that picture is shown with numbered dots instead.
     ------------------------------------------------------------------ */
  const FLOOR_H = 2.7, PIN_H = 9, PIN_R = 3.6;   // storey height, pin height, pin head radius
  const PIN_BASE = 4.7;                          // pins stand on the glass front, between the ground floor and the roof
  const ISO_X = Math.cos(Math.PI / 6), ISO_Y = 0.5;   // 30° isometric view

  function mapHTML() {
    return SITE.floorplan ? floorplanHTML() : modelHTML();
  }

  function stationList() {
    return `<ol class="maplist">${STATIONS.filter(s => s.map).map(s => `
        <li><span class="n" style="background:${esc(inkOf(s))}">${numberOf(s)}</span>
          <span class="${has(s.id) ? "done" : ""}">${esc(s.title)}</span>
          <span class="b">${esc(buildingOf(s).code)} · ${esc(buildingOf(s).address)}</span></li>`).join("")}
      </ol>`;
  }

  function modelHTML() {
    const seen = [];   // every point drawn, used to size the picture
    const at = (x, y, z) => { const p = [(x - y) * ISO_X, (x + y) * ISO_Y - z]; seen.push(p); return p; };
    const poly = (corners, attrs) => `<polygon points="${corners.map(c => at(...c).map(v => v.toFixed(2)).join(",")).join(" ")}" ${attrs}/>`;
    const seg = (a, b) => { const [x1, y1] = at(...a), [x2, y2] = at(...b); return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`; };
    const edge = 'stroke="#6b7468" stroke-width=".35" stroke-linejoin="round"';
    const ground = poly([[2, 17, 0], [98, 17, 0], [98, 48, 0], [2, 48, 0]], 'fill="#dde3d8"');
    const street = poly([[0, 48, 0], [100, 48, 0], [100, 54, 0], [0, 54, 0]], 'fill="#c3cabd"');

    let body = "", labels = "";
    const blocks = BUILDINGS.filter(b => b.map).slice().sort((p, q) => p.map.x - q.map.x);
    for (const b of blocks) {
      const { x, y, w, d } = b.map, x1 = x + w, y1 = y + d, n = b.floors || 3, z = n * FLOOR_H;
      // the three faces we can see: right side, front (towards the street), roof
      body += poly([[x1, y, 0], [x1, y1, 0], [x1, y1, z], [x1, y, z]], `fill="#b7c0b3" ${edge}`)
            + poly([[x, y1, 0], [x1, y1, 0], [x1, y1, z], [x, y1, z]], `fill="#d6dcd1" ${edge}`)
            + poly([[x, y, z], [x1, y, z], [x1, y1, z], [x, y1, z]], `fill="#eef1ea" ${edge}`);
      // floors and window columns
      let lines = "";
      for (let k = 1; k < n; k++) lines += seg([x, y1, k * FLOOR_H], [x1, y1, k * FLOOR_H]) + seg([x1, y, k * FLOOR_H], [x1, y1, k * FLOOR_H]);
      for (let k = 1; k < 4; k++) lines += seg([x + w * k / 4, y1, 0], [x + w * k / 4, y1, z]);
      for (let k = 1; k < 3; k++) lines += seg([x1, y + d * k / 3, 0], [x1, y + d * k / 3, z]);
      body += `<g fill="none" stroke="#7d8679" stroke-width=".3">${lines}</g>`;
      // plant room on the roof, at the back
      const rx = x + w * .55, ry = y + d * .1, rw = w * .3, rd = d * .22, rz = z + 2.2;
      body += poly([[rx + rw, ry, z], [rx + rw, ry + rd, z], [rx + rw, ry + rd, rz], [rx + rw, ry, rz]], `fill="#b7c0b3" ${edge}`)
            + poly([[rx, ry + rd, z], [rx + rw, ry + rd, z], [rx + rw, ry + rd, rz], [rx, ry + rd, rz]], `fill="#d6dcd1" ${edge}`)
            + poly([[rx, ry, rz], [rx + rw, ry, rz], [rx + rw, ry + rd, rz], [rx, ry + rd, rz]], `fill="#eef1ea" ${edge}`);
      // building name on the street, under the front
      const [lx, ly] = at(x + w / 2, y1 + 5.4, 0);
      labels += `<text x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" text-anchor="middle" fill="#1b2230" font-family='${FONT_DISPLAY.replace(/"/g, "")}' font-weight="800" font-size="3.6">${esc(b.code)}</text>`;
    }

    // stations: a numbered pin standing on the ground floor at the station's spot
    let pins = "";
    for (const s of STATIONS.filter(s => s.map)) {
      const [rx, ry] = at(s.map.x, s.map.y, PIN_BASE), [hx, hy] = at(s.map.x, s.map.y, PIN_BASE + PIN_H);
      const done = has(s.id), ink = esc(inkOf(s));
      pins += `<line x1="${rx.toFixed(2)}" y1="${ry.toFixed(2)}" x2="${hx.toFixed(2)}" y2="${hy.toFixed(2)}" stroke="${ink}" stroke-width=".6"/>
        <circle cx="${rx.toFixed(2)}" cy="${ry.toFixed(2)}" r="1" fill="${ink}"/>
        <g><circle cx="${hx.toFixed(2)}" cy="${hy.toFixed(2)}" r="${PIN_R}" style="fill:${done ? ink : "#f6f7f3"}" stroke="${ink}" stroke-width=".8"/>
        <text x="${hx.toFixed(2)}" y="${(hy + 1.15).toFixed(2)}" text-anchor="middle" font-family='${FONT_MONO.replace(/"/g, "")}' font-weight="600" font-size="3.2" fill="${done ? "#ffffff" : ink}">${numberOf(s)}</text></g>`;
    }

    // size the picture to what is drawn (so it also fits when buildings or pins move)
    const xs = seen.map(p => p[0]), ys = seen.map(p => p[1]);
    const minX = Math.min(...xs) - 6, minY = Math.min(...ys) - 6;
    const width = Math.max(...xs) + 6 - minX, height = Math.max(...ys) + 6 - minY;
    return `<div class="mapcard">
      <svg viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}" role="img" aria-label="Simplified 3D model of the buildings, seen from the street, with the stations as numbered pins">${ground}${street}${body}${labels}${pins}</svg>
      <p class="hint">Simplified model seen from the street, not to scale. Filled pins are stations you have already collected.</p>
      ${stationList()}
    </div>`;
  }

  function floorplanHTML() {
    const pts = STATIONS.filter(s => s.map);
    const route = pts.map(s => `${s.map.x},${s.map.y}`).join(" ");
    const dots = pts.map(s => {
      const done = has(s.id), ink = esc(inkOf(s));
      return `<g><circle cx="${s.map.x}" cy="${s.map.y}" r="3.5" style="fill:${done ? ink : "#f6f7f3"}" stroke="${ink}" stroke-width=".8"/>
        <text x="${s.map.x}" y="${s.map.y + 1.15}" text-anchor="middle" font-family='${FONT_MONO.replace(/"/g, "")}' font-weight="600" font-size="3.2" fill="${done ? "#ffffff" : ink}">${numberOf(s)}</text></g>`;
    }).join("");
    return `<div class="mapcard">
      <svg viewBox="0 0 100 70" role="img" aria-label="Map of the stations">
        <image href="${esc(SITE.floorplan)}" x="0" y="0" width="100" height="70" preserveAspectRatio="xMidYMid meet"/>
        <polyline points="${route}" fill="none" stroke="#7d857b" stroke-width=".5" stroke-dasharray="1.4 1.2"/>${dots}</svg>
      <p class="hint">Filled dots are stations you have already collected.</p>
      ${stationList()}
    </div>`;
  }


  /* ------------------------------------------------------------------
     6. STATION PAGE
     ------------------------------------------------------------------ */
  /* The 3D printer (see renderStampPanel). The nozzle starts parked in the top
     left corner, moves to the bottom left, and prints for three seconds: it
     sweeps quickly from left to right and back and rises slowly, and the stamp
     appears behind it layer by layer. Then it returns to the top left corner. */
  function printLayers(onDone) {
    const X0 = 60, X1 = 180, TOP = 84, BOTTOM = 204, LAYERS = 14;
    const PARK = { x: X0, y: TOP - 10 };
    const T_TRAVEL = 400, T_PRINT = 3000, T_RETURN = 500;
    const band = (BOTTOM - TOP) / LAYERS;
    const q = id => document.getElementById(id);
    const set = (id, attrs) => { const el = q(id); if (el) for (const k in attrs) el.setAttribute(k, String(attrs[k])); };
    const place = (x, y) => {
      set("pr-carriage", { x: x - 9 });
      set("pr-shaft", { x1: x, x2: x, y2: y - 16 });
      set("pr-nozzle", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
    };
    const smooth = k => k * k * (3 - 2 * k);
    const t0 = performance.now();
    const frame = now => {
      if (!q("pr-head")) return;                       // the visitor has left the page
      const e = now - t0;
      if (e < T_TRAVEL) {                              // travel to the start of the print
        place(PARK.x, PARK.y + (BOTTOM - PARK.y) * smooth(e / T_TRAVEL));
        set("pr-full", { y: BOTTOM + band, height: 300 });
        set("pr-band", { width: 0, height: 0 });
      } else if (e < T_TRAVEL + T_PRINT) {             // the print itself
        const p = (e - T_TRAVEL) / T_PRINT;
        const sweep = p * LAYERS, k = Math.min(LAYERS - 1, Math.floor(sweep)), u = Math.min(1, sweep - k);
        const right = k % 2 === 0;
        const x = right ? X0 + (X1 - X0) * u : X1 - (X1 - X0) * u;
        const y = BOTTOM - (BOTTOM - TOP) * p;         // rises slowly and steadily
        set("pr-full", { y: y + band, height: 300 });  // everything below the nozzle is printed
        set("pr-band", { x: right ? X0 : x, y, width: right ? x - X0 : X1 - x, height: band });
        place(x, y);
      } else if (e < T_TRAVEL + T_PRINT + T_RETURN) {  // back to the top left corner
        const k = smooth((e - T_TRAVEL - T_PRINT) / T_RETURN);
        set("pr-full", { y: 0, height: 300 });         // all printed
        set("pr-band", { width: 0, height: 0 });
        place(X0 + (PARK.x - X0) * k, TOP + (PARK.y - TOP) * k);
      } else {
        set("pr-full", { y: 0, height: 300 });
        place(PARK.x, PARK.y);
        onDone();
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /* Quiz: "choice" (options to pick from) or "number" (a count). Hints can be
     opened at any time; the stamp unlocks only once the right answer is found. */
  function quizHTML(q) {
    const input = q.type === "number"
      ? `<div class="num-row"><input type="number" inputmode="numeric" min="0" step="1" id="q-num" aria-label="Your answer"><button type="button" class="btn small primary" id="q-check">Check</button></div>`
      : `<div class="opts">${q.options.map((o, i) => `<button type="button" class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>`;
    return `<section class="quiz" aria-labelledby="q-title">
        <p class="eyebrow">Quick question</p>
        <h2 id="q-title">${esc(q.question)}</h2>
        ${input}
        <p class="result" id="q-result" aria-live="polite" hidden></p>
        <div class="hints" id="q-hints"></div>
        ${(q.hints || []).length ? `<button type="button" class="btn small" id="q-hint">Show a hint</button>` : ""}
      </section>`;
  }

  function setupQuiz(q, onDone) {
    let finished = false, shown = 0;
    const view = $("#view-station"), result = $("#q-result");
    const say = (ok, text) => { result.hidden = false; result.innerHTML = `<b>${ok ? "Right." : "Not quite."}</b> ${esc(text)}`; };
    const finish = () => { finished = true; onDone(); };

    if (q.type === "number") {
      const input = $("#q-num"), check = $("#q-check");
      check.onclick = () => {
        if (finished || input.value === "") return;
        const v = Number(input.value);
        if (v === q.answer) { input.disabled = true; check.disabled = true; say(true, q.explain || ""); finish(); }
        else say(false, v < q.answer ? "The real number is higher. Try again." : "The real number is lower. Try again.");
      };
    } else {
      view.querySelectorAll(".opt").forEach(btn => btn.onclick = () => {
        if (finished || btn.disabled) return;
        if (Number(btn.dataset.i) === q.answer) {
          view.querySelectorAll(".opt").forEach(o => { o.disabled = true; if (Number(o.dataset.i) === q.answer) o.classList.add("right"); });
          say(true, q.explain || "");
          finish();
        } else {
          btn.disabled = true;
          btn.classList.add("wrong");
          say(false, "Try another answer, or open a hint.");
        }
      });
    }

    const hintBtn = $("#q-hint"), hintBox = $("#q-hints");
    if (hintBtn) hintBtn.onclick = () => {
      if (shown >= q.hints.length) return;
      const p = document.createElement("p");
      p.className = "hint-line";
      p.textContent = `Hint: ${q.hints[shown]}`;
      hintBox.appendChild(p);
      shown++;
      hintBtn.textContent = shown < q.hints.length ? `Another hint (${shown} of ${q.hints.length})` : "No more hints";
      if (shown >= q.hints.length) hintBtn.disabled = true;
    };
  }

  let cleanup = null;   // stops a running widget when the page changes

  function renderStation(st) {
    const view = $("#view-station");
    const b = buildingOf(st);
    const photos = st.photos || [];
    let quizDone = false;

    view.innerHTML = `
      <a class="back" href="#passport">← Passport</a>
      <header class="st-head">
        <div class="chips">
          <span class="chip">${esc(b.code)} · ${esc(b.address)}</span>
          <span class="eyebrow">Station ${numberOf(st)} of ${STATIONS.length}</span>
          ${st.draft ? `<span class="chip draft">Draft text</span>` : ""}
        </div>
        <h1>${esc(st.title)}</h1>
        ${st.teaser ? `<p class="teaser">${esc(st.teaser)}</p>` : ""}
      </header>
      ${photos.length ? `
        <figure class="viewer">
          <button type="button" class="viewer-frame" id="v-frame" aria-label="${photos.length > 1 ? "Show the next photo" : "Photo of the exhibit"}">
            <img id="v-img" alt="">
            ${photos.length > 1 ? `<span class="tap">Tap for photo ${2} of ${photos.length}</span>` : ""}
          </button>
          <figcaption><span id="v-cap"></span>
            ${photos.length > 1 ? `<span class="dots" id="v-dots">${photos.map((p, i) => `<button type="button" aria-label="Photo ${i + 1}"></button>`).join("")}</span>` : ""}
          </figcaption>
        </figure>` : ""}
      <div class="sections">
        ${(st.sections || []).map(sec => `<article>${sec.heading ? `<h2>${esc(sec.heading)}</h2>` : ""}${paras(sec.text)}</article>`).join("")}
      </div>
      ${st.widget ? `<section class="widget" id="widget"></section>` : ""}
      ${st.quiz ? quizHTML(st.quiz) : ""}
      <section class="stamp-panel" id="stamp-panel" aria-live="polite"></section>`;

    // Photo viewer: tap the photo for the next one, or pick one with the dots.
    if (photos.length) {
      let i = 0;
      const img = $("#v-img"), cap = $("#v-cap"), dots = $("#v-dots"), tap = $("#v-frame .tap");
      const showPhoto = k => {
        i = (k + photos.length) % photos.length;
        img.classList.remove("landscape");
        img.src = photos[i].src;
        img.alt = photos[i].caption || st.title;
        cap.textContent = photos[i].caption || "";
        if (dots) [...dots.children].forEach((d, j) => d.setAttribute("aria-current", String(j === i)));
        if (tap) tap.textContent = `Tap for photo ${((i + 1) % photos.length) + 1} of ${photos.length}`;
      };
      img.onload = () => img.classList.toggle("landscape", img.naturalWidth > img.naturalHeight);
      if (photos.length > 1) $("#v-frame").onclick = () => showPhoto(i + 1);
      if (dots) [...dots.children].forEach((d, j) => d.onclick = () => showPhoto(j));
      showPhoto(0);
    }

    // Widget (interactive add-on from widgets.js)
    if (st.widget) {
      const box = $("#widget");
      const fn = typeof WIDGETS !== "undefined" && WIDGETS[st.widget.type];
      if (fn) { const stop = fn(box, st.widget, st); if (typeof stop === "function") cleanup = stop; }
      else box.innerHTML = `<p class="warn">Widget "${esc(st.widget.type)}" is not defined in widgets.js.</p>`;
    }

    // Quiz: the stamp unlocks once the right answer is found.
    if (st.quiz) setupQuiz(st.quiz, () => { quizDone = true; renderStampPanel(st, false, true); });

    renderStampPanel(st, false, quizDone);
  }

  function renderStampPanel(st, justLanded, quizDone) {
    const el = $("#stamp-panel");
    const collectNow = () => { collect(st.id); updatePill(); renderStampPanel(st, true, quizDone); };
    if (has(st.id)) {
      const n = collectedCount();
      const k = STATIONS.indexOf(st);
      const next = STATIONS.slice(k + 1).concat(STATIONS.slice(0, k)).find(s => !has(s.id));
      const more = next
        ? `${esc(stampsText(n))} in your passport. Next on the route: <b>${esc(next.title)}</b> in ${esc(buildingOf(next).code)} (${esc(buildingOf(next).address)}).`
        : esc(SITE.completeText);
      el.innerHTML = `${stampSVG(st, fmtDate(stamps[st.id]), justLanded ? "land" : "")}
        <div class="txt"><p><b>${justLanded ? "Stamp collected." : "This stamp is in your passport."}</b></p><p>${more}</p>
        <a class="btn small" href="#passport">Passport and map</a></div>`;
    } else if (st.reveal === "print") {
      // A 3D printer prints the stamp: the nozzle sweeps quickly from left to
      // right, rises slowly, and the stamp appears behind it layer by layer.
      const locked = st.quiz && !quizDone;
      el.innerHTML = `<div class="print-box">
          <svg class="printer" id="printer" viewBox="0 0 240 250" role="img" aria-label="A 3D printer prints the stamp layer by layer">
            <defs><clipPath id="pr-clip">
              <rect id="pr-full" x="0" y="204" width="240" height="0"/>
              <rect id="pr-band" x="60" y="204" width="0" height="0"/>
            </clipPath></defs>
            <rect x="24" y="18" width="192" height="12" rx="5" fill="#3d4a50"/>
            <rect x="24" y="22" width="12" height="192" rx="4" fill="#3d4a50"/>
            <rect x="204" y="22" width="12" height="192" rx="4" fill="#3d4a50"/>
            <rect x="14" y="214" width="212" height="26" rx="10" fill="#85b8bc" stroke="#3d4a50" stroke-width="2"/>
            <rect x="84" y="222" width="72" height="9" rx="2" fill="#3d4a50"/>
            <rect x="44" y="204" width="152" height="8" rx="2" fill="#b9d3d6" stroke="#3d4a50" stroke-width="1.5"/>
            <g clip-path="url(#pr-clip)">${stampSVG(st, fmtDate(), "printed").replace('<svg class="', '<svg x="60" y="84" width="120" height="120" class="')}</g>
            <g id="pr-head">
              <rect id="pr-carriage" x="51" y="18" width="18" height="16" rx="4" fill="#6f8f94" stroke="#3d4a50" stroke-width="1.5"/>
              <line id="pr-shaft" x1="60" y1="34" x2="60" y2="58" stroke="#3d4a50" stroke-width="5" stroke-linecap="round"/>
              <g id="pr-nozzle" transform="translate(60 74)"><rect x="-6" y="-16" width="12" height="8" rx="2" fill="#3d4a50"/><path d="M-4 -8H4L0 0Z" fill="#2b3439"/></g>
            </g>
          </svg>
        </div>
        <div class="txt"><p><b>${locked ? "Printing comes after the question." : "Your stamp is printed here, layer by layer."}</b></p>
        <p class="hint" id="print-hint">${locked ? "Answer the question above to unlock it." : "Start the printer. It takes a few seconds."}</p>
        <button type="button" class="btn primary" id="print-go" ${locked ? "disabled" : ""}>Start printing</button>
        <button type="button" class="btn primary" id="collect" hidden>Stamp my passport</button></div>`;
      $("#collect").onclick = collectNow;
      $("#print-go").onclick = () => {
        $("#print-go").hidden = true;
        $("#print-hint").textContent = "Printing…";
        printLayers(() => {
          $("#printer").classList.add("done");
          $("#printer").onclick = collectNow;
          $("#print-hint").textContent = "Done. Tap the printer or the button to collect your stamp.";
          $("#collect").hidden = false;
        });
      };
    } else {
      const locked = st.quiz && !quizDone;
      el.innerHTML = `${emptySlot(st)}
        <div class="txt"><p><b>Your stamp for this station</b></p>
        <p class="hint">${locked ? "Answer the question above to unlock it." : "Finished reading? Collect it for your passport."}</p>
        <button type="button" class="btn primary" id="collect" ${locked ? "disabled" : ""}>Stamp my passport</button></div>`;
      $("#collect").onclick = collectNow;
    }
  }


  /* ------------------------------------------------------------------
     7. QR CODE SIGNS
     One printable sign (A6, 300 dpi) per station. The code contains
     website-address#station-id.
     ------------------------------------------------------------------ */
  const BASE_KEY = "btf-qr-base";
  function defaultBase() {
    if (SITE.url) return SITE.url;
    try { const saved = localStorage.getItem(BASE_KEY); if (saved) return saved; } catch (e) {}
    if (/^https?:$/.test(location.protocol) && !/claude|anthropic|usercontent|localhost|127\.0\.0\.1/i.test(location.hostname)) return location.origin + location.pathname;
    return "";
  }
  function normBase(v) {
    v = String(v || "").trim().split("#")[0];
    if (!v) return "";
    if (!/^[a-z]+:/i.test(v)) v = "https://" + v;
    try { const u = new URL(v); if (!/\/$|\.html?$/i.test(u.pathname)) u.pathname += "/"; return u.href; } catch (e) { return v; }
  }
  const isTopWindow = (() => { try { return window.top === window.self; } catch (e) { return false; } })();

  let qrTimer = null;
  function renderQR() {
    const inp = $("#qr-base");
    if (!inp.dataset.ready) {
      inp.dataset.ready = "1";
      inp.value = defaultBase();
      inp.addEventListener("input", () => {
        try { localStorage.setItem(BASE_KEY, inp.value.trim()); } catch (e) {}
        clearTimeout(qrTimer); qrTimer = setTimeout(drawSigns, 350);
      });
    }
    drawSigns();
  }

  async function drawSigns() {
    const base = normBase($("#qr-base").value);
    const hint = $("#qr-hint"), grid = $("#qr-grid");
    if (typeof makeQR !== "function") { hint.innerHTML = `<span class="warn">The QR code file (vendor/qrcode.js) is missing.</span>`; grid.innerHTML = ""; return; }
    if (!base) { hint.textContent = "Enter the public address of the website to make the codes."; grid.innerHTML = ""; return; }
    const local = /^file:|localhost|127\.0\.0\.1/i.test(base);
    hint.innerHTML = local
      ? `<span class="warn">This address only works on this computer. Put the site online first and use that address.</span>`
      : (SITE.url ? "Test every code with a phone before printing." : `Test every code with a phone. Tip: put this address into <code>url</code> in stations.js so it is filled in for everyone.`);
    try { await document.fonts.ready; } catch (e) {}
    grid.innerHTML = STATIONS.map(st => {
      const url = base + "#" + st.id;
      const png = signCanvas(st, url).toDataURL("image/png");
      return `<div class="qr-card">
        <img src="${png}" alt="QR sign for ${esc(st.title)}">
        <div class="row">
          ${isTopWindow ? `<a class="btn small primary" href="${png}" download="sign-${esc(st.id)}.png">Download PNG</a>` : ""}
          <a class="btn small" href="#${esc(st.id)}">Open station</a>
        </div>
        ${isTopWindow ? "" : `<span class="hint">Right-click or long-press the sign to save it.</span>`}
        <span class="u">${esc(url)}</span>
      </div>`;
    }).join("");
  }

  function wrapText(g, text, x, y, maxW, lineH, maxLines) {
    const words = String(text).split(/\s+/); let line = "", lines = [];
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    lines = lines.slice(0, maxLines || 99);
    lines.forEach((l, i) => g.fillText(l, x, y + i * lineH));
    return lines.length;
  }

  function signCanvas(st, url) {
    const W = 1240, H = 1748, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d"), b = buildingOf(st), ink = inkOf(st);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
    // Top band with the trail name
    g.fillStyle = "#6b1d2b"; g.fillRect(0, 0, W, 250);
    g.fillStyle = "#f0e1c0";
    g.font = `800 100px ${FONT_DISPLAY}`; g.fillText(SITE.title.toUpperCase(), 90, 145);
    g.font = `500 34px ${FONT_MONO}`; g.fillText(`STATION ${numberOf(st)} OF ${STATIONS.length}  ·  ${b.code}  ·  ${b.address}`, 90, 207);
    // Station name
    g.fillStyle = "#1b2230"; g.font = `800 96px ${FONT_DISPLAY}`;
    const lines = wrapText(g, st.title.toUpperCase(), 90, 380, W - 180, 96, 2);
    // QR code with a quiet zone of 4 modules
    const q = makeQR(url), cell = Math.floor(720 / (q.size + 8)), qs = cell * (q.size + 8);
    const qx = Math.round((W - qs) / 2), qy = lines > 1 ? 560 : 500;
    g.fillStyle = "#000000";
    for (let r = 0; r < q.size; r++) for (let k = 0; k < q.size; k++) if (q.isDark(r, k)) g.fillRect(qx + (k + 4) * cell, qy + (r + 4) * cell, cell, cell);
    g.strokeStyle = ink; g.lineWidth = 12; g.strokeRect(qx - 6, qy - 6, qs + 12, qs + 12);
    // Instructions and address
    g.fillStyle = "#1b2230"; g.font = `600 46px ${FONT_SANS}`;
    wrapText(g, "Scan with your phone camera to open this station and collect its stamp.", 90, qy + qs + 110, W - 180, 62, 3);
    g.fillStyle = "#5a6372"; g.font = `400 28px ${FONT_MONO}`;
    wrapText(g, url, 90, H - 90, W - 180, 36, 2);
    return c;
  }


  /* ------------------------------------------------------------------
     8. ORGANISER GUIDE
     The text is in index.html; here we only add the live stamp gallery.
     ------------------------------------------------------------------ */
  function renderGuide() {
    const shapes = ["circle", "hexagon", "square", "ticket"];
    const icons = Object.keys(ICONS);
    const samples = icons.map((icon, i) => ({
      id: "sample-" + icon, building: STATIONS[0] ? STATIONS[0].building : "",
      title: icon, stamp: { shape: shapes[i % shapes.length], icon, ink: ["#2447a6", "#1f7a55", "#b0262c", "#c0306f", "#6a3e9e", "#b5561b", "#1b2230"][i % 7], label: icon },
    }));
    $("#stamp-gallery").innerHTML = samples.map(s => `<figure>${stampSVG(s, fmtDate())}<figcaption>shape: "${s.stamp.shape}"<br>icon: "${s.stamp.icon}"</figcaption></figure>`).join("");
    document.querySelectorAll(".toc a").forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }


  /* ------------------------------------------------------------------
     9. SWITCHING PAGES
     The part of the address after # decides what is shown:
       (nothing)                → passport (#passport is removed from the address)
       #map                     → passport, scrolled to the map
       #station-id              → that station
       #qr                      → QR code signs
       #guide                   → this guide
     ------------------------------------------------------------------ */
  const VIEWS = ["passport", "station", "qr", "guide"];
  function show(name) { VIEWS.forEach(v => { $("#view-" + v).hidden = v !== name; }); }

  /* The QR sign page and this guide are for organisers only, so visitors who
     scan a code never see them. An organiser opens the address once with
     ?organiser at the end; the browser remembers it. ?organiser=off forgets it.
     This works the same on your own computer: index.html?organiser */
  const ORG_KEY = "btf-organiser";
  function isOrganiser() {
    try {
      const q = new URLSearchParams(location.search);
      if (q.has("organiser")) {
        if (q.get("organiser") === "off") localStorage.removeItem(ORG_KEY);
        else localStorage.setItem(ORG_KEY, "1");
      }
    } catch (e) {}
    try { return localStorage.getItem(ORG_KEY) === "1"; } catch (e) { return false; }
  }

  function route() {
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    let h = "";
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { h = location.hash.slice(1); }
    // "#passport" is not part of the address: it is removed, and the passport is shown
    if (h === "passport") { history.replaceState(null, "", location.pathname + location.search); h = ""; }
    const org = isOrganiser();
    $(".foot-links").hidden = !org;
    updatePill();
    if (S[h]) { show("station"); renderStation(S[h]); window.scrollTo(0, 0); }
    else if (org && h === "qr") { show("qr"); renderQR(); window.scrollTo(0, 0); }
    else if (org && h === "guide") { show("guide"); renderGuide(); window.scrollTo(0, 0); }
    else if (h === "map") { show("passport"); renderPassport(); const m = $("#map"); if (m) m.scrollIntoView(); }
    else {
      show("passport");
      const unknown = h && !["passport", "qr", "guide"].includes(h);
      renderPassport(unknown ? `"${h}" is not a station of this trail (any more). Here is your passport.` : "");
      window.scrollTo(0, 0);
    }
  }

  window.addEventListener("hashchange", route);
  window.addEventListener("storage", e => { if (e.key === KEY) { stamps = loadStamps(); route(); } });
  route();
})();
