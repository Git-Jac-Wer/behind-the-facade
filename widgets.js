/* =====================================================================
   BEHIND THE FACADE · WIDGETS (interactive add-ons)
   ---------------------------------------------------------------------
   A widget is one function in the WIDGETS list below. A station uses it
   by adding to its block in stations.js:

       widget: { type: "pendulumTimeline", pins: 48, latitude: 49.41 },

   "type" is the name of the function; everything else are settings that
   the function receives as "opt".

   Each function gets:
     box   an empty box on the station page to draw into
     opt   the widget settings from stations.js
     st    the whole station (title, stamp colour, ...)
   It may return a function that stops animations when the visitor
   leaves the page.
   ===================================================================== */
const WIDGETS = {

  /* -------------------------------------------------------------------
     Foucault pendulum: how many pins are down after a chosen time?

     Settings
       pins      number of pins around the ring (count the real ones!)
       latitude  latitude of the building in degrees (Heidelberg: 49.41)

     The physics
       The swing direction turns at  rate = 15.04° per hour × sin(latitude)
       - 15.04° per hour: the Earth turns once (360°) in 23.93 hours
       - sin(latitude): only this part of the Earth's turn happens
         "underneath" the pendulum; 1 at the pole, 0 at the equator
       The swing hits pins at both ends, so after turning 180° every
       pin is down.
     ------------------------------------------------------------------- */
  pendulumTimeline(box, opt, st) {
    const pins = opt.pins || 48;
    const lat = opt.latitude != null ? opt.latitude : 49.41;
    const rate = 15.04 * Math.sin(lat * Math.PI / 180);   // degrees per hour
    const allDown = 180 / rate;                           // hours until every pin is down
    const ink = (st.stamp && st.stamp.ink) || "#2447a6";
    const R = 46;
    const angles = Array.from({ length: pins }, (_, k) => (k + 0.5) * 360 / pins);

    box.innerHTML = `
      <p class="eyebrow">Try it</p>
      <h2>How many pins are down?</h2>
      <p>Move the slider to jump forward in time. The dashed line is the direction of the swing, seen from above.</p>
      <div class="pt" style="display:grid;gap:12px">
        <svg viewBox="-60 -60 120 120" role="img" aria-label="Ring of pins seen from above">
          <circle r="${R + 6}" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="8"/>
          <g id="pt-pins"></g>
          <line id="pt-swing" x1="-${R - 4}" y1="0" x2="${R - 4}" y2="0" stroke="currentColor" stroke-opacity=".55" stroke-width="1" stroke-dasharray="2.5 2"/>
          <circle id="pt-bob" r="4.2" fill="#b8902f" stroke="#7a5d18" stroke-width=".8"/>
          <circle r="1.2" fill="currentColor"/>
        </svg>
        <label class="readout" for="pt-h" id="pt-out"></label>
        <input type="range" id="pt-h" min="0" max="${Math.ceil(allDown)}" step="0.25" value="3">
        <p class="formula">The swing turns by 15.04° per hour × sin(latitude). 15.04° per hour is how fast the Earth turns (360° in 23.93 hours). The latitude here is ${lat}°, so the swing turns about ${rate.toFixed(1)}° per hour, and all ${pins} pins are down after about ${Math.round(allDown)} hours. The model assumes evenly spaced pins and a swing that never gets shorter.</p>
      </div>`;

    const g = box.querySelector("#pt-pins"), out = box.querySelector("#pt-out");
    const slider = box.querySelector("#pt-h"), swing = box.querySelector("#pt-swing"), bob = box.querySelector("#pt-bob");
    let theta = 0;

    function draw() {
      const h = Number(slider.value);
      theta = Math.min(rate * h, 180);
      let down = 0;
      g.innerHTML = angles.map(a => {
        const r = a * Math.PI / 180, x = R * Math.cos(r), y = R * Math.sin(r);
        const fallen = (a % 180) < theta;
        if (fallen) {
          down++;
          const x2 = (R + 7) * Math.cos(r), y2 = (R + 7) * Math.sin(r);
          return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/>`;
        }
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="${ink}"/>`;
      }).join("");
      swing.setAttribute("transform", `rotate(${theta})`);
      const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      out.textContent = `After ${hh} h ${String(mm).padStart(2, "0")} min: turned ${theta.toFixed(0)}°, ${down} of ${pins} pins down`;
    }

    // The bob swings along the current direction (just for illustration).
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    function swingBob(t) {
      const s = still ? 0.6 : Math.sin(t / 900);
      const r = theta * Math.PI / 180, d = (R - 8) * s;
      bob.setAttribute("cx", (d * Math.cos(r)).toFixed(2));
      bob.setAttribute("cy", (d * Math.sin(r)).toFixed(2));
      if (!still) raf = requestAnimationFrame(swingBob);
    }

    slider.addEventListener("input", () => { draw(); if (still) swingBob(0); });
    draw();
    swingBob(0);
    return () => cancelAnimationFrame(raf);
  },

  /* -------------------------------------------------------------------
     ALICE: a video of a collision. The visitor can play and pause it,
     or move the time bar to any moment.
     Settings: src (the video file), credit (shown under it), creditLink (a link after the credit).
     ------------------------------------------------------------------- */
  collisionVideo(box, opt, st) {
    box.innerHTML = `
      <p class="eyebrow">Watch it</p>
      <h2>A collision in the detector</h2>
      <p>Press play, or move the time bar to any moment of the collision.</p>
      <div class="wgt">
        <video id="cv" playsinline preload="metadata"></video>
        <div class="cs-bar">
          <button type="button" class="btn small" id="cv-play">Play</button>
        </div>
        <input type="range" id="cv-t" min="0" max="1" step="0.05" value="0" aria-label="Time in the video">
        <p class="readout" id="cv-time" aria-live="off">0.0 s</p>
        <p class="hint-line" id="cv-credit"></p>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const v = $("#cv"), bar = $("#cv-t"), btn = $("#cv-play"), time = $("#cv-time");
    v.src = opt.src;
    v.setAttribute("aria-label", "Video of a collision in the ALICE detector");
    const credit = $("#cv-credit");
    credit.textContent = opt.credit ? `${opt.credit} ` : "";
    if (opt.creditLink) {
      const link = document.createElement("a");
      link.href = opt.creditLink; link.target = "_blank"; link.rel = "noopener";
      link.textContent = opt.creditLink;
      credit.appendChild(link);
    }
    const fmt = s => `${(Math.round(s * 10) / 10).toFixed(1)} s`;
    const show = () => { time.textContent = v.duration ? `${fmt(v.currentTime)} of ${fmt(v.duration)}` : fmt(v.currentTime); };
    v.addEventListener("loadedmetadata", () => { bar.max = String(v.duration); show(); });
    v.addEventListener("timeupdate", () => { bar.value = String(v.currentTime); show(); });
    v.addEventListener("play", () => { btn.textContent = "Pause"; });
    v.addEventListener("pause", () => { btn.textContent = "Play"; });
    v.addEventListener("ended", () => { btn.textContent = "Play again"; });
    btn.onclick = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
    bar.addEventListener("input", () => { v.currentTime = Number(bar.value); show(); });
    show();
    return () => v.pause();
  },

  /* -------------------------------------------------------------------
     Kirchhoff and Bunsen's spectroscope, built from drawn parts on an
     optical bench. The parts are always shown in the tray. The visitor
     places them on the bench; their order decides what the eyepiece shows.
     ------------------------------------------------------------------- */
  spectroscopeBuild(box, opt, st) {
    const PADS = [56, 124, 192, 260], BEAM = 96;          // places on the bench, and the height of the light
    const NAME = { flame: "Flame", slit: "Slit", prism: "Prism", telescope: "Telescope" };
    const TRAY = ["telescope", "prism", "slit", "flame"];  // not in light order, on purpose
    const SAMPLES = {
      sodium:  { name: "Sodium (table salt)", nm: [589.0, 589.6], line: "#ffd23f", flame: "#ffb000" },
      caesium: { name: "Caesium", nm: [455.5, 459.3], line: "#4d7cff", flame: "#7aa8ff" },
    };
    let slots = [null, null, null, null], selected = null, sample = "sodium";

    box.innerHTML = `
      <p class="eyebrow">Build it</p>
      <h2>Build the spectroscope</h2>
      <p>Tap a part, then tap a place on the bench. The light goes from the flame, through the slit and the prism, to the telescope. Tap a placed part to take it back.</p>
      <div class="wgt">
        <svg id="sp-bench" viewBox="0 0 320 170" role="group" aria-label="Optical bench with the parts"></svg>
        <p class="label">Parts</p>
        <div class="sp-row" id="sp-tray"></div>
        <p class="label">What you see through the telescope</p>
        <svg id="sp-eye" class="spectrum" viewBox="0 0 300 36" role="img" aria-label="Eyepiece view"></svg>
        <div class="seg">${Object.keys(SAMPLES).map(k => `<button type="button" class="seg-btn" data-s="${k}" aria-pressed="${k === sample}">${SAMPLES[k].name}</button>`).join("")}</div>
        <p class="readout" id="sp-out" aria-live="polite"></p>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const B = 27;   // beam height inside the small part drawings

    // one part, drawn with its light axis at height b, centred on x
    function part(k, x, b) {
      const s = SAMPLES[sample];
      if (k === "flame") return `<path d="M${x - 8} ${b + 8} Q${x - 11} ${b - 12} ${x} ${b - 24} Q${x + 11} ${b - 12} ${x + 8} ${b + 8} Z" fill="${s.flame}"/><rect x="${x - 12}" y="${b + 8}" width="24" height="7" rx="2" fill="#5b6770"/>`;
      if (k === "slit") return `<rect x="${x - 3}" y="${b - 34}" width="6" height="30" fill="#2c383e"/><rect x="${x - 3}" y="${b + 4}" width="6" height="30" fill="#2c383e"/>`;
      if (k === "prism") return `<polygon points="${x - 16},${b + 14} ${x + 16},${b + 14} ${x},${b - 18}" fill="#dff3f7" fill-opacity=".75" stroke="#5a7a85" stroke-width="1.5" stroke-linejoin="round"/>`;
      // telescope: a cylinder, the light coming in at its left end, and the eye from the sketch
      // next to it, looking the other way
      return `<path d="M${x - 22} ${b - 7} L${x + 12} ${b - 7} L${x + 15} ${b - 3} L${x + 15} ${b + 3} L${x + 12} ${b + 7} L${x - 22} ${b + 7} Z" fill="#c9d6da" stroke="#3d4a50" stroke-width="1.4" stroke-linejoin="round"/>
        <ellipse cx="${x - 22}" cy="${b}" rx="3.5" ry="7" fill="#e6e9ff" stroke="#3d4a50" stroke-width="1.4"/>
        <path d="M${x + 22.5} ${b - 9.5} L${x + 31} ${b} L${x + 22.5} ${b + 9.5}" fill="none" stroke="#2c383e" stroke-width="1.6" stroke-linejoin="round"/>
        <ellipse cx="${x + 20}" cy="${b}" rx="1.6" ry="3.4" fill="#2c383e"/>
        <path d="M${x + 22.5} ${b - 9.5} Q${x + 21} ${b - 12} ${x + 21.5} ${b - 14.5}" fill="none" stroke="#2c383e" stroke-width="1.3" stroke-linecap="round"/> fill="none" stroke="#2c383e" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M${x + 22.5} ${b - 9.5} A 3.5 9.5 0 0 0 ${x + 22.5} ${b + 9.5}" fill="none" stroke="#2c383e" stroke-width="1.4" stroke-linecap="round"/>`;
    }
    const icon = k => `<svg class="sp-icon" viewBox="0 -12 70 66" aria-hidden="true">${part(k, 35, B)}</svg>`;

    // What the light does, for the parts as they stand on the bench.
    function optics() {
      if (slots.some(k => k === null)) return { kind: "incomplete", text: "Place all four parts on the bench. The light path appears once they are all in place." };
      const at = k => slots.indexOf(k);
      if (slots[0] !== "flame") return { kind: "dark", text: "Not quite. Without a light at the start, no light reaches the prism, and the screen stays dark." };
      if (at("prism") < at("slit")) return { kind: "smear", text: "Not quite. The prism comes before the slit, so the light is not narrowed first. The colours smear into one band with no sharp lines." };
      if (at("telescope") < at("prism")) return { kind: "white", text: "Not quite. You look before the light is split, so you only see a white glow." };
      return { kind: "sharp", text: "Sharp lines! Each element leaves its own pattern of coloured lines, like a fingerprint. Kirchhoff and Bunsen found new elements this way." };
    }

    function draw() {
      const state = optics(), x0 = PADS[0], x1 = PADS[3];
      const beam = {
        smear: `<rect x="${x0}" y="${BEAM - 9}" width="${x1 - x0}" height="18" fill="url(#sp-rb)" opacity=".8"/>`,
        white: `<rect x="${x0}" y="${BEAM - 5}" width="${x1 - x0}" height="10" fill="#f4f7f9" opacity=".75"/>`,
        sharp: `<line x1="${x0}" y1="${BEAM}" x2="${x1 - 22}" y2="${BEAM}" stroke="${SAMPLES[sample].line}" stroke-width="2.4"/><line x1="${x0}" y1="${BEAM}" x2="${x1 - 22}" y2="${BEAM}" stroke="#fff" stroke-width=".8" opacity=".8"/>`,
      }[state.kind] || "";
      const pads = PADS.map((x, i) => {
        const k = slots[i];
        return `<g data-pad="${i}" style="cursor:pointer">
          ${k ? "" : `<rect x="${x - 22}" y="${BEAM - 44}" width="44" height="96" rx="8" fill="rgba(127,134,140,.08)" stroke="${selected ? "#2447a6" : "#9aa196"}" stroke-width="1.2" stroke-dasharray="4 3"/>`}
          ${k ? part(k, x, BEAM) : ""}
          <rect x="${x - 22}" y="${BEAM - 44}" width="44" height="96" fill="transparent"/>
          <text x="${x}" y="${BEAM + 64}" text-anchor="middle" font-size="9" fill="#586274" font-family="monospace">${i + 1}</text>
        </g>`;
      }).join("");
      $("#sp-bench").innerHTML = `<defs><linearGradient id="sp-rb" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#8a3dff"/><stop offset=".2" stop-color="#3d6bff"/><stop offset=".45" stop-color="#3ad17a"/>
          <stop offset=".65" stop-color="#ffd23f"/><stop offset=".85" stop-color="#ff7a3d"/><stop offset="1" stop-color="#d12c2c"/></linearGradient></defs>
        <rect x="20" y="${BEAM + 46}" width="280" height="6" rx="2" fill="#9aa196"/>
        ${beam}${pads}`;

      // the tray always shows all four parts; the ones on the bench are faded
      $("#sp-tray").innerHTML = TRAY.map(k => `<button type="button" class="sp-part${slots.includes(k) ? " on" : ""}" data-k="${k}" aria-pressed="${selected === k}">${icon(k)}<span>${NAME[k]}</span></button>`).join("");

      const eyeLines = state.kind === "sharp"
        ? SAMPLES[sample].nm.map(nm => `<rect x="${(nm - 401).toFixed(1)}" y="4" width="2.4" height="28" fill="${SAMPLES[sample].line}"/>`).join("")
        : state.kind === "smear" ? `<rect width="300" height="36" fill="url(#sp-rb)"/>`
        : state.kind === "white" ? `<rect width="300" height="36" fill="#f4f7f9"/>` : "";
      $("#sp-eye").innerHTML = `<rect width="300" height="36" fill="#07090d"/>${eyeLines}`;
      $("#sp-out").textContent = state.text;
    }

    box.addEventListener("click", e => {
      const part = e.target.closest(".sp-part"), pad = e.target.closest("[data-pad]"), pick = e.target.closest("[data-s]");
      if (part) selected = selected === part.dataset.k ? null : part.dataset.k;
      else if (pad) {
        const i = Number(pad.dataset.pad);
        if (selected) {
          const from = slots.indexOf(selected);
          if (from >= 0) slots[from] = null;
          slots[i] = selected;                 // a part standing here goes back to the tray
          selected = null;
        } else if (slots[i]) slots[i] = null;  // tap a placed part to take it back
      }
      else if (pick) sample = pick.dataset.s;
      else return;
      draw();
    });
    draw();
  },

  /* -------------------------------------------------------------------
     A network of nerve cells in a cube, drawn in 3D on a canvas. Drag to
     turn the cube and move it up and down; pinch, scroll or use the sliders
     to zoom. Tap a cell body to send a spike: it runs along the axons from
     cell to cell, and the path it takes stays lit, with a gradient from
     pink to orange along its length. Illustration only: the cells are
     made up.
     ------------------------------------------------------------------- */
  neuronCube(box, opt, st) {
    let seed = 4242;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const len = a => Math.hypot(a[0], a[1], a[2]);
    const unit = a => mul(a, 1 / (len(a) || 1));
    const inside = a => a.map(v => Math.max(-0.95, Math.min(0.95, v)));
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const ZOOM_MIN = 0.6, ZOOM_MAX = 1.6;

    // the 12 edges of the cube
    const corner = i => [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    const CUBE = [];
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
      if ([0, 1, 2].filter(k => ((i >> k) & 1) !== ((j >> k) & 1)).length === 1) CUBE.push([corner(i), corner(j)]);
    }

    // the network: 44 cells, each with a branching tree of dendrites and an axon to a nearby cell
    const edges = [];
    const newEdge = (a, b, w, axon) => { const e = { a, b, w, id: edges.length, axon }; edges.push(e); return e; };
    const cells = Array.from({ length: 44 }, () => ({
      soma: [-0.75 + 1.5 * rnd(), -0.75 + 1.5 * rnd(), -0.75 + 1.5 * rnd()], leaves: [], axon: [], target: -1,
    }));
    const grow = (p, d, depth, w, leaves, trail) => {
      if (depth === 0) { leaves.push(trail); return; }
      const kids = rnd() < 0.6 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const dd = unit([d[0] + (rnd() - 0.5) * 1.8, d[1] + (rnd() - 0.5) * 1.8, d[2] + (rnd() - 0.5) * 1.8]);
        const q = inside(add(p, mul(dd, 0.11 + 0.1 * rnd())));
        const e = newEdge(p, q, w, false);
        grow(q, dd, depth - 1, w * 0.7, leaves, [...trail, e]);
      }
    };
    cells.forEach(c => grow(c.soma, unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), 4, 2.0, c.leaves, []));
    cells.forEach((c, i) => {
      const near = cells.map((m, j) => ({ j, d: len(add(c.soma, mul(m.soma, -1))) }))
        .filter(o => o.j !== i).sort((x, y) => x.d - y.d).slice(0, 4);
      const j = near[Math.floor(rnd() * near.length)].j;
      const a = c.soma, b = cells[j].soma;
      const ctrl = add(mul(add(a, b), 0.5), [(rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9]);
      const pts = [0, 0.25, 0.5, 0.75, 1].map(t => [0, 1, 2].map(k =>
        (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * ctrl[k] + t * t * b[k]).map(v => Math.max(-0.95, Math.min(0.95, v))));
      for (let k = 0; k < pts.length - 1; k++) c.axon.push(newEdge(pts[k], pts[k + 1], 1.1, true));
      c.target = j;
    });
    // edges with the same thickness are drawn together, which keeps drawing fast
    const buckets = new Map();
    for (const e of edges) {
      const key = e.w.toFixed(2);
      if (!buckets.has(key)) buckets.set(key, { w: e.w, list: [] });
      buckets.get(key).list.push(e);
    }
    const BUCKETS = [...buckets.values()];

    // a spike runs down the axons to up to three more cells, then into the last cell's dendrites
    function route(i) {
      const chain = [i];
      while (chain.length < 4) {
        const j = cells[chain[chain.length - 1]].target;
        if (chain.includes(j)) break;
        chain.push(j);
      }
      const last = cells[chain[chain.length - 1]];
      let path = [];
      chain.slice(0, -1).forEach(k => { path = path.concat(cells[k].axon); });
      path = path.concat(last.leaves[Math.floor(rnd() * last.leaves.length)]);
      return { chain, edges: path };
    }

    box.innerHTML = `
      <p class="eyebrow">Try it</p>
      <h2>Send a spike through the cube</h2>
      <p>Tap the body of a nerve cell to send a spike. It runs along the axons from cell to cell, and the path it takes stays lit. Drag to turn the cube and move it up and down. Pinch, scroll or use the zoom slider to zoom in.</p>
      <div class="wgt">
        <canvas role="img" aria-label="A cube with a network of nerve cells. Tap a cell body to send a spike."></canvas>
        <div class="nc-controls">
          <label class="label" for="nc-turn">Turn</label><input type="range" id="nc-turn" min="0" max="360" value="34">
          <label class="label" for="nc-tilt">Up and down</label><input type="range" id="nc-tilt" min="-80" max="80" value="14">
          <label class="label" for="nc-zoom">Zoom</label><input type="range" id="nc-zoom" min="60" max="160" value="100">
        </div>
        <p class="readout" id="nc-out" aria-live="polite">Tap a cell body to start.</p>
        <div><button type="button" class="btn small" id="nc-clear">Clear the lit paths</button></div>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const canvas = $("canvas"), g = canvas.getContext("2d"), out = $("#nc-out");
    const litEdges = new Map(), litCells = new Set();   // lit edge id -> its place along the spike (0 to 1)
    // colour along a spike: pink where it starts, orange where it ends, with a slight shimmer over time
    const hueAt = (p, now) => ((330 + 50 * p + 10 * Math.sin(now / 1500 + 3 * p)) % 360 + 360) % 360;
    let W = 300, H = 270, turn = 0.6, tilt = 0.25, zoom = 1, pulse = null, raf = 0;

    // turn around the up-down axis, tilt towards or away from you, then draw in perspective
    const proj = a => {
      const c = Math.cos(turn), s = Math.sin(turn);
      const x1 = a[0] * c + a[2] * s, z1 = -a[0] * s + a[2] * c;
      const ct = Math.cos(tilt), sn = Math.sin(tilt);
      const y2 = a[1] * ct - z1 * sn, z2 = a[1] * sn + z1 * ct;
      const k = W * 0.2 * zoom / (1 + z2 * 0.12);
      return [W / 2 + x1 * k, H / 2 - y2 * k];
    };
    function resize() {
      W = Math.min(canvas.parentElement.clientWidth, 360) || 300;
      H = Math.round(W * 0.9);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const sync = () => {
      $("#nc-turn").value = String(Math.round(((turn * 180 / Math.PI) % 360 + 360) % 360));
      $("#nc-tilt").value = String(Math.round(tilt * 180 / Math.PI));
      $("#nc-zoom").value = String(Math.round(zoom * 100));
    };

    function render() {
      const sc = W / 360, now = performance.now(), cellLit = "hsl(340 100% 70%)";
      g.fillStyle = "#07090d";
      g.fillRect(0, 0, W, H);
      g.lineCap = "round";
      g.lineJoin = "round";
      g.strokeStyle = "rgba(150,160,175,.35)";
      g.lineWidth = 1;
      g.beginPath();
      for (const [a, b] of CUBE) { const p = proj(a), q = proj(b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      g.stroke();
      g.strokeStyle = "rgba(185,191,202,.45)";
      for (const bk of BUCKETS) {
        g.lineWidth = Math.max(0.3, bk.w * sc * zoom * 0.7);
        g.beginPath();
        for (const e of bk.list) {
          if (litEdges.has(e.id)) continue;
          const p = proj(e.a), q = proj(e.b);
          g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
        }
        g.stroke();
      }
      if (litEdges.size) {
        // every lit edge keeps its own colour along the spike: the lines are drawn together by
        // colour and thickness, so the spike shows a gradient from pink to orange
        const groups = new Map();
        for (const [id, p] of litEdges) {
          const e = edges[id], hue = Math.round(hueAt(p, now) / 4) * 4, key = hue + "|" + e.w.toFixed(2);
          if (!groups.has(key)) groups.set(key, { hue, w: e.w, list: [] });
          groups.get(key).list.push(e);
        }
        for (const pass of [0, 1]) {
          for (const gr of groups.values()) {
            g.strokeStyle = `hsl(${gr.hue} 100% ${pass === 0 ? 60 : 80}%)`;
            g.globalAlpha = pass === 0 ? 0.3 : 1;
            g.lineWidth = Math.max(0.6, gr.w * sc * zoom * 0.7 * (pass === 0 ? 4.5 : 1.6));
            g.beginPath();
            for (const e of gr.list) { const p = proj(e.a), q = proj(e.b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
            g.stroke();
          }
        }
        g.globalAlpha = 1;
      }
      cells.forEach((c, i) => {
        const [x, y] = proj(c.soma), on = litCells.has(i);
        g.beginPath();
        g.arc(x, y, (on ? 3.4 : 2.6) * sc * zoom, 0, Math.PI * 2);
        g.fillStyle = on ? cellLit : "#8d95a3";
        g.shadowColor = cellLit;
        g.shadowBlur = on ? 10 * sc : 0;
        g.fill();
      });
      g.shadowBlur = 0;
      if (pulse && pulse.head) {
        const [x, y] = proj(pulse.head);
        g.beginPath();
        g.arc(x, y, 2.8 * sc * zoom, 0, Math.PI * 2);
        g.fillStyle = "#ffffff";
        g.shadowColor = `hsl(${hueAt(pulse.p || 0, now).toFixed(0)} 100% 70%)`;
        g.shadowBlur = 14 * sc;
        g.fill();
        g.shadowBlur = 0;
      }
    }

    // one animation frame: move the spike, draw, and keep going while there is something lit
    function frame(now) {
      raf = 0;
      if (pulse) {
        const D = Math.min(1, (now - pulse.t0) / 3200) * pulse.total;
        if (D >= pulse.total) {
          pulse.edges.forEach((e, k) => litEdges.set(e.id, pulse.frac[k]));
          pulse.chain.forEach(c => litCells.add(c));
          pulse = null;
        } else {
          let k = 0;
          while (pulse.cum[k + 1] <= D) { litEdges.set(pulse.edges[k].id, pulse.frac[k]); k++; }
          const e = pulse.edges[k], f = (D - pulse.cum[k]) / (pulse.cum[k + 1] - pulse.cum[k]);
          pulse.head = lerp(e.a, e.b, f);
          pulse.p = D / pulse.total;
        }
      }
      render();
      if (pulse || litEdges.size) schedule();
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(frame); }

    function fire(i) {
      const r = route(i), cum = [0];
      r.edges.forEach(e => cum.push(cum[cum.length - 1] + len(add(e.b, mul(e.a, -1)))));
      const total = cum[cum.length - 1];
      const frac = r.edges.map((e, k) => (cum[k] + cum[k + 1]) / 2 / total);   // each edge's place along the spike
      pulse = { edges: r.edges, chain: r.chain, cum, total, frac, t0: performance.now(), head: null, p: 0 };
      litCells.add(i);
      const others = r.chain.length - 1;
      out.textContent = `Spike from cell ${i + 1}: it runs along the axons to ${others} other cell${others === 1 ? "" : "s"}.`;
      schedule();
    }

    // touch and mouse: a short tap on a cell sends a spike; dragging turns and tilts; two fingers zoom
    const pts = new Map();
    let press = null, pinch = null;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    canvas.addEventListener("pointerdown", e => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      if (pts.size === 2) { press = null; pinch = { d: dist(), z: zoom }; }
    });
    canvas.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        zoom = clamp(pinch.z * dist() / pinch.d, ZOOM_MIN, ZOOM_MAX);
        sync(); schedule();
        return;
      }
      if (pts.size === 1 && press && press.id === e.pointerId) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.moved = true;
        if (press.moved) {
          turn += (e.clientX - prev.x) * 0.01;
          tilt = clamp(tilt + (e.clientY - prev.y) * 0.01, -1.4, 1.4);
          sync(); schedule();
        }
      }
    });
    const release = e => {
      if (press && press.id === e.pointerId && e.type === "pointerup" && !press.moved && performance.now() - press.t < 600) {
        const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        let best = -1, bd = 16;
        cells.forEach((c, i) => { const [cx, cy] = proj(c.soma), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) fire(best);
      }
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (press && press.id === e.pointerId) press = null;
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      zoom = clamp(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), ZOOM_MIN, ZOOM_MAX);
      sync(); schedule();
    }, { passive: false });

    $("#nc-turn").oninput = ev => { turn = Number(ev.target.value) * Math.PI / 180; schedule(); };
    $("#nc-tilt").oninput = ev => { tilt = Number(ev.target.value) * Math.PI / 180; schedule(); };
    $("#nc-zoom").oninput = ev => { zoom = Number(ev.target.value) / 100; schedule(); };
    $("#nc-clear").onclick = () => {
      pulse = null; litEdges.clear(); litCells.clear();
      out.textContent = "Cleared. Tap a cell body to start.";
      schedule();
    };
    const onResize = () => { resize(); schedule(); };
    window.addEventListener("resize", onResize);
    resize();
    sync();
    schedule();
    return () => { cancelAnimationFrame(raf); raf = 0; pulse = null; window.removeEventListener("resize", onResize); };
  },

};
