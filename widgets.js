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
     ALICE: a schematic end view of the detector, with the collision in
     the middle. The visitor picks what collides and moves a time bar (or
     presses play). The particles fly out and leave hits in the layers.
     An illustration only: the numbers and phases are simplified.
     ------------------------------------------------------------------- */
  collisionSim(box, opt, st) {
    const ink = (st.stamp && st.stamp.ink) || "#2447a6";
    const SYS = {
      pp:   { name: "Proton + proton", tracks: 6,  plasma: false },
      pPb:  { name: "Proton + lead",   tracks: 18, plasma: false },
      PbPb: { name: "Lead + lead",     tracks: 60, plasma: true },
    };
    const LAYERS = [
      { r: 22, colour: "#9bd3ff", name: "silicon tracker" },
      { r: 38, colour: "#b8e6a0", name: "gas tracker (TPC)" },
      { r: 54, colour: "#ffd27a", name: "time-of-flight" },
      { r: 70, colour: "#c9a0ff", name: "magnet" },
    ];
    const SPAN_MS = 8000;
    box.innerHTML = `
      <p class="eyebrow">Try it</p>
      <h2>Simulate a collision</h2>
      <p>Choose what collides, then move the time bar or press play. The coloured dots are hits in the layers of the detector, as the particles pass through.</p>
      <div class="wgt">
        <div class="seg" role="group" aria-label="What collides">
          ${Object.keys(SYS).map(k => `<button type="button" class="seg-btn" data-sys="${k}" aria-pressed="${k === "PbPb"}">${SYS[k].name}</button>`).join("")}
        </div>
        <svg viewBox="-88 -88 176 176" role="img" aria-label="Schematic end view of the detector, with particle tracks and hits">
          <defs><radialGradient id="cs-glow"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#f08a3c"/><stop offset="1" stop-color="#b8502b" stop-opacity="0"/></radialGradient></defs>
          ${LAYERS.map(L => `<circle r="${L.r}" fill="${L.colour}" fill-opacity=".07" stroke="${L.colour}" stroke-opacity=".75" stroke-width="${L.r === 70 ? 3 : 1.4}"/>`).join("")}
          <g id="cs-plasma"></g>
          <g id="cs-tracks" fill="none" stroke="${ink}" stroke-width="1" stroke-linecap="round"></g>
          <g id="cs-hits"></g>
          <circle r="1.8" fill="#1b2230"/>
        </svg>
        <ol class="legend">
          ${LAYERS.map(L => `<li><i style="background:${L.colour}"></i>${L.name}</li>`).join("")}
        </ol>
        <div class="cs-bar">
          <button type="button" class="btn small" id="cs-play">Play</button>
          <input type="range" id="cs-t" min="0" max="100" value="0" aria-label="Time after the collision">
        </div>
        <p class="readout" id="cs-out" aria-live="polite"></p>
        <p class="hint-line">A schematic, not to scale. Looking along the beam pipe, the two beams come straight towards you.</p>
        <p class="hint-line"><a href="https://videos.cern.ch/record/2298975" target="_blank" rel="noopener">Watch more on CERN's video site</a></p>
      </div>`;

    const $ = sel => box.querySelector(sel);
    const slider = $("#cs-t"), out = $("#cs-out"), playBtn = $("#cs-play");
    const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cache = {};
    const tracksOf = k => cache[k] || (cache[k] = (() => {
      const r = seeded(101 + k.length * 37 + SYS[k].tracks);
      return Array.from({ length: SYS[k].tracks }, () => ({ a: r() * 2 * Math.PI, f: 0.6 + 0.4 * r() }));
    })());
    let sys = "PbPb", t = 0, raf = 0;

    function draw() {
      const S = SYS[sys], p = t / 100;
      const grow = Math.min(1, Math.max(0, (p - 0.04) / 0.5));
      const q = (p - 0.05) / 0.65, live = S.plasma && q > 0 && q < 1, bump = live ? Math.sin(Math.PI * q) : 0;
      $("#cs-plasma").innerHTML = live
        ? `<circle r="${(5 + 14 * bump).toFixed(1)}" fill="url(#cs-glow)" opacity="${(0.4 + 0.6 * bump).toFixed(2)}"/>` : "";
      let tracks = "", hits = "";
      for (const { a, f } of tracksOf(sys)) {
        const L = 84 * grow * f;
        if (L <= 0) continue;
        tracks += `<line x1="0" y1="0" x2="${(L * Math.cos(a)).toFixed(1)}" y2="${(L * Math.sin(a)).toFixed(1)}"/>`;
        for (const layer of LAYERS) {
          if (L >= layer.r) hits += `<circle cx="${(layer.r * Math.cos(a)).toFixed(1)}" cy="${(layer.r * Math.sin(a)).toFixed(1)}" r="2.2" fill="${layer.colour}"/>`;
        }
      }
      $("#cs-tracks").innerHTML = tracks;
      $("#cs-hits").innerHTML = hits;
      const text = p === 0 ? "The two nuclei are about to meet."
        : live ? "For a moment the matter is so hot and dense that quarks and gluons are set free: a quark–gluon plasma."
        : p < 0.5 ? "The collision makes particles that fly out in all directions."
        : "The particles spread out, and the detector records where each one passes.";
      out.textContent = `${S.name}. ${text}`;
      slider.value = String(t);
    }

    function play() {
      cancelAnimationFrame(raf);
      if (t >= 100) t = 0;
      const start = performance.now() - (t / 100) * SPAN_MS;
      const step = now => {
        t = Math.min(100, (now - start) / SPAN_MS * 100);
        draw();
        if (t < 100) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    box.querySelectorAll(".seg-btn").forEach(b => b.onclick = () => {
      sys = b.dataset.sys;
      box.querySelectorAll(".seg-btn").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      cancelAnimationFrame(raf);
      draw();
    });
    slider.oninput = () => { cancelAnimationFrame(raf); t = Number(slider.value); draw(); };
    playBtn.onclick = play;
    draw();
    return () => cancelAnimationFrame(raf);
  },

  /* -------------------------------------------------------------------
     Kirchhoff and Bunsen's spectroscope, built from drawn parts on an
     optical bench. The visitor places the parts on the bench; their order
     decides what the eyepiece shows.
     ------------------------------------------------------------------- */
  spectroscopeBuild(box, opt, st) {
    const PADS = [56, 124, 192, 260], BEAM = 96;          // places on the bench, and the height of the light
    const NAME = { flame: "Flame with a salt sample", slit: "Narrow slit", prism: "Glass prism", telescope: "Telescope" };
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

    function part(k, x) {
      const s = SAMPLES[sample];
      if (k === "flame") return `<path d="M${x - 8} ${BEAM + 8} Q${x - 11} ${BEAM - 12} ${x} ${BEAM - 24} Q${x + 11} ${BEAM - 12} ${x + 8} ${BEAM + 8} Z" fill="${s.flame}"/><rect x="${x - 12}" y="${BEAM + 8}" width="24" height="7" rx="2" fill="#5b6770"/>`;
      if (k === "slit") return `<rect x="${x - 3}" y="${BEAM - 34}" width="6" height="30" fill="#2c383e"/><rect x="${x - 3}" y="${BEAM + 4}" width="6" height="30" fill="#2c383e"/>`;
      if (k === "prism") return `<polygon points="${x - 14},${BEAM - 16} ${x - 14},${BEAM + 16} ${x + 16},${BEAM}" fill="#dff3f7" fill-opacity=".75" stroke="#5a7a85" stroke-width="1.5" stroke-linejoin="round"/>`;
      return `<rect x="${x - 16}" y="${BEAM - 9}" width="36" height="18" rx="8" fill="#6d7f86"/><rect x="${x + 20}" y="${BEAM - 13}" width="8" height="26" rx="3" fill="#2c383e"/>`;
    }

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
        sharp: `<line x1="${x0}" y1="${BEAM}" x2="${x1}" y2="${BEAM}" stroke="${SAMPLES[sample].line}" stroke-width="2.4"/><line x1="${x0}" y1="${BEAM}" x2="${x1}" y2="${BEAM}" stroke="#fff" stroke-width=".8" opacity=".8"/>`,
      }[state.kind] || "";
      const pads = PADS.map((x, i) => {
        const k = slots[i];
        return `<g data-pad="${i}" style="cursor:pointer">
          ${k ? "" : `<rect x="${x - 22}" y="${BEAM - 44}" width="44" height="96" rx="8" fill="rgba(127,134,140,.08)" stroke="${selected ? "#2447a6" : "#9aa196"}" stroke-width="1.2" stroke-dasharray="4 3"/>`}
          ${k ? part(k, x) : ""}
          <rect x="${x - 22}" y="${BEAM - 44}" width="44" height="96" fill="transparent"/>
          <text x="${x}" y="${BEAM + 64}" text-anchor="middle" font-size="9" fill="#586274" font-family="monospace">${i + 1}</text>
        </g>`;
      }).join("");
      $("#sp-bench").innerHTML = `<defs><linearGradient id="sp-rb" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#8a3dff"/><stop offset=".2" stop-color="#3d6bff"/><stop offset=".45" stop-color="#3ad17a"/>
          <stop offset=".65" stop-color="#ffd23f"/><stop offset=".85" stop-color="#ff7a3d"/><stop offset="1" stop-color="#d12c2c"/></linearGradient></defs>
        <rect x="20" y="${BEAM + 46}" width="280" height="6" rx="2" fill="#9aa196"/>
        ${beam}${pads}`;

      $("#sp-tray").innerHTML = TRAY.filter(k => !slots.includes(k))
        .map(k => `<button type="button" class="sp-part" data-k="${k}" aria-pressed="${selected === k}">${NAME[k]}</button>`).join("")
        || `<span class="hint-line">All parts are on the bench.</span>`;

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
     A network of nerve cells in a cube, drawn in 3D on a canvas. Each cell
     has a cell body, a branching tree of dendrites, and an axon that runs
     to a nearby cell. Tap a cell body to send a spike: it runs down the
     axons from cell to cell, and the path it takes stays lit.
     Illustration only: the cells are made up.
     ------------------------------------------------------------------- */
  neuronCube(box, opt, st) {
    const LIT = "#7fe3ff";
    let seed = 4242;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const len = a => Math.hypot(a[0], a[1], a[2]);
    const unit = a => mul(a, 1 / (len(a) || 1));
    const inside = a => a.map(v => Math.max(-0.95, Math.min(0.95, v)));

    // the 12 edges of the cube
    const corner = i => [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    const CUBE = [];
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
      if ([0, 1, 2].filter(k => ((i >> k) & 1) !== ((j >> k) & 1)).length === 1) CUBE.push([corner(i), corner(j)]);
    }

    // the network
    const edges = [];
    const newEdge = (a, b, w, axon) => { const e = { a, b, w, id: edges.length, axon }; edges.push(e); return e; };
    const cells = Array.from({ length: 30 }, () => ({
      soma: [-0.75 + 1.5 * rnd(), -0.75 + 1.5 * rnd(), -0.75 + 1.5 * rnd()], leaves: [], axon: [], target: -1,
    }));
    const grow = (p, d, depth, w, leaves, trail) => {
      if (depth === 0) { leaves.push(trail); return; }
      const kids = rnd() < 0.5 ? 2 : 3;
      for (let k = 0; k < kids; k++) {
        const dd = unit([d[0] + (rnd() - 0.5) * 1.8, d[1] + (rnd() - 0.5) * 1.8, d[2] + (rnd() - 0.5) * 1.8]);
        const q = inside(add(p, mul(dd, 0.11 + 0.1 * rnd())));
        const e = newEdge(p, q, w, false);
        grow(q, dd, depth - 1, w * 0.7, leaves, [...trail, e]);
      }
    };
    cells.forEach(c => grow(c.soma, unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), 4, 2.2, c.leaves, []));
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
      <p>Tap the glowing body of a nerve cell to send a spike, a light pulse. It runs along the axons from cell to cell, and the path it takes stays lit. Turn the cube to look at it from another side.</p>
      <div class="wgt">
        <canvas role="img" aria-label="A cube with a network of nerve cells. Tap a cell body to send a spike."></canvas>
        <label class="label" for="nc-turn">Turn the cube</label>
        <input type="range" id="nc-turn" min="0" max="360" value="35">
        <p class="readout" id="nc-out" aria-live="polite">Tap a cell body to start.</p>
        <div><button type="button" class="btn small" id="nc-clear">Clear the lit paths</button></div>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const canvas = $("canvas"), g = canvas.getContext("2d"), out = $("#nc-out");
    const litEdges = new Set(), litCells = new Set();
    let W = 300, H = 270, turn = 0.6, pulse = null, raf = 0;

    // the picture is drawn at the width of the box; 1 px = 1 css pixel
    const proj = a => {
      const c = Math.cos(turn), s = Math.sin(turn);
      const x = a[0] * c + a[2] * s, z = -a[0] * s + a[2] * c;
      return [W / 2 + (x - z) * 0.866 * W * 0.22, H / 2 + ((x + z) * 0.5 - a[1]) * W * 0.22];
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

    function render() {
      const sc = W / 360;
      g.fillStyle = "#07090d";
      g.fillRect(0, 0, W, H);
      g.lineCap = "round";
      g.strokeStyle = "rgba(150,160,175,.35)";
      g.lineWidth = 1;
      g.beginPath();
      for (const [a, b] of CUBE) { const p = proj(a), q = proj(b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      g.stroke();
      g.strokeStyle = "rgba(175,183,195,.5)";
      for (const e of edges) {
        if (litEdges.has(e.id)) continue;
        const p = proj(e.a), q = proj(e.b);
        g.lineWidth = Math.max(0.4, e.w * sc);
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
      }
      g.shadowColor = LIT; g.strokeStyle = LIT; g.shadowBlur = 8 * sc;
      for (const e of edges) {
        if (!litEdges.has(e.id)) continue;
        const p = proj(e.a), q = proj(e.b);
        g.lineWidth = Math.max(0.8, e.w * sc * 1.6);
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
      }
      cells.forEach((c, i) => {
        const [x, y] = proj(c.soma), lit = litCells.has(i);
        g.beginPath();
        g.arc(x, y, (lit ? 5.5 : 4.2) * sc, 0, Math.PI * 2);
        g.fillStyle = lit ? LIT : "#8d95a3";
        g.shadowBlur = lit ? 12 * sc : 0;
        g.fill();
      });
      if (pulse && pulse.head) {
        const [x, y] = proj(pulse.head);
        g.beginPath(); g.arc(x, y, 3.4 * sc, 0, Math.PI * 2);
        g.fillStyle = "#ffffff"; g.shadowBlur = 16 * sc; g.fill();
      }
      g.shadowBlur = 0;
    }

    function tick(now) {
      const p = pulse, D = Math.min(1, (now - p.t0) / 3200) * p.total;
      if (D >= p.total) {
        p.edges.forEach(e => litEdges.add(e.id));
        p.chain.forEach(c => litCells.add(c));
        pulse = null;
        render();
        return;
      }
      let k = 0;
      while (p.cum[k + 1] <= D) { litEdges.add(p.edges[k].id); k++; }
      const e = p.edges[k], f = (D - p.cum[k]) / (p.cum[k + 1] - p.cum[k]);
      p.head = lerp(e.a, e.b, f);
      render();
      raf = requestAnimationFrame(tick);
    }

    function fire(i) {
      cancelAnimationFrame(raf);
      const r = route(i), cum = [0];
      r.edges.forEach(e => cum.push(cum[cum.length - 1] + len(add(e.b, mul(e.a, -1)))));
      pulse = { edges: r.edges, chain: r.chain, cum, total: cum[cum.length - 1], t0: performance.now(), head: null };
      litCells.add(i);
      const others = r.chain.length - 1;
      out.textContent = `Spike from cell ${i + 1}: it runs along the axons to ${others} other cell${others === 1 ? "" : "s"}. The path it took stays lit.`;
      raf = requestAnimationFrame(tick);
    }

    canvas.addEventListener("click", e => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = -1, bd = 16;
      cells.forEach((c, i) => { const [cx, cy] = proj(c.soma), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) fire(best);
    });
    $("#nc-turn").oninput = ev => { turn = Number(ev.target.value) * Math.PI / 180; render(); };
    $("#nc-clear").onclick = () => {
      cancelAnimationFrame(raf);
      pulse = null; litEdges.clear(); litCells.clear();
      out.textContent = "Cleared. Tap a cell body to start.";
      render();
    };
    const onResize = () => { resize(); render(); };
    window.addEventListener("resize", onResize);
    resize();
    render();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  },
};
