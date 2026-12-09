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
     ALICE: simulate a collision. The visitor picks what collides and
     moves a time bar (or presses play). An illustration only: the number
     of particles and the phases are simplified, not measured values.
     ------------------------------------------------------------------- */
  collisionSim(box, opt, st) {
    const ink = (st.stamp && st.stamp.ink) || "#2447a6";
    const SYS = {
      pp:   { name: "Proton + proton", tracks: 6,  plasma: false },
      pPb:  { name: "Proton + lead",   tracks: 18, plasma: false },
      PbPb: { name: "Lead + lead",     tracks: 60, plasma: true },
    };
    const SPAN_MS = 8000;
    box.innerHTML = `
      <p class="eyebrow">Try it</p>
      <h2>Simulate a collision</h2>
      <p>Choose what collides, then move the time bar or press play. This is an illustration, not to scale.</p>
      <div class="wgt">
        <div class="seg" role="group" aria-label="What collides">
          ${Object.keys(SYS).map(k => `<button type="button" class="seg-btn" data-sys="${k}" aria-pressed="${k === "PbPb"}">${SYS[k].name}</button>`).join("")}
        </div>
        <svg viewBox="-100 -62 200 124" role="img" aria-label="Particles flying out of the collision">
          <defs><radialGradient id="cs-glow"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#f08a3c"/><stop offset="1" stop-color="#b8502b" stop-opacity="0"/></radialGradient></defs>
          <g id="cs-beams" stroke="#7d8679" stroke-width="2"><line x1="-96" y1="0" x2="-4" y2="0"/><line x1="96" y1="0" x2="4" y2="0"/></g>
          <g id="cs-plasma"></g>
          <g id="cs-tracks" fill="none" stroke="${ink}" stroke-width="1" stroke-linecap="round"></g>
          <circle r="2.4" fill="#1b2230"/>
        </svg>
        <div class="cs-bar">
          <button type="button" class="btn small" id="cs-play">Play</button>
          <input type="range" id="cs-t" min="0" max="100" value="0" aria-label="Time after the collision">
        </div>
        <p class="readout" id="cs-out" aria-live="polite"></p>
      </div>`;

    const $ = sel => box.querySelector(sel);
    const slider = $("#cs-t"), out = $("#cs-out"), playBtn = $("#cs-play");
    const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cache = {};
    const tracksOf = k => cache[k] || (cache[k] = (() => {
      const r = seeded(101 + k.length * 37 + SYS[k].tracks);
      return Array.from({ length: SYS[k].tracks }, () => ({ a: r() * 2 * Math.PI, f: 0.55 + 0.45 * r() }));
    })());
    let sys = "PbPb", t = 0, raf = 0;

    function draw() {
      const S = SYS[sys], p = t / 100;
      $("#cs-beams").style.opacity = String(Math.max(0, 1 - p * 6));
      const grow = Math.min(1, Math.max(0, (p - 0.03) / 0.5));
      $("#cs-tracks").innerHTML = tracksOf(sys).map(({ a, f }) => {
        const L = 92 * grow * f;
        return `<line x1="0" y1="0" x2="${(L * Math.cos(a)).toFixed(1)}" y2="${(L * Math.sin(a) * 0.6).toFixed(1)}"/>`;
      }).join("");
      const q = (p - 0.05) / 0.65, live = S.plasma && q > 0 && q < 1, bump = live ? Math.sin(Math.PI * q) : 0;
      $("#cs-plasma").innerHTML = live
        ? `<circle r="${(8 + 30 * bump).toFixed(1)}" fill="url(#cs-glow)" opacity="${(0.35 + 0.65 * bump).toFixed(2)}"/>` : "";
      const text = p === 0 ? "The two nuclei are about to meet."
        : live ? "For a moment the matter is so hot and dense that quarks and gluons are set free: a quark–gluon plasma."
        : p < 0.5 ? "The collision makes particles that fly out in all directions."
        : "The particles spread out, and ALICE measures each one.";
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
     Kirchhoff and Bunsen's spectroscope: the visitor puts the parts in the
     order the light travels. The order decides what they see.
     ------------------------------------------------------------------- */
  spectroscopeBuild(box, opt, st) {
    const PARTS = { flame: "Flame with a salt sample", slit: "Narrow slit", prism: "Glass prism", telescope: "Telescope to look through" };
    const TRAY = ["telescope", "prism", "slit", "flame"];   // not in light order, on purpose
    const LINES = {
      sodium:  { name: "Sodium (table salt)", nm: [589.0, 589.6], colour: "#ffd23f" },
      caesium: { name: "Caesium", nm: [455.5, 459.3], colour: "#4d7cff" },
    };
    let placed = [], sample = "sodium";
    box.innerHTML = `
      <p class="eyebrow">Build it</p>
      <h2>Assemble the spectroscope</h2>
      <p>Tap the parts in the order the light travels: from the flame, through the slit and the prism, to the telescope. Tap a placed part to take it back.</p>
      <div class="wgt">
        <p class="label">Parts</p>
        <div class="sp-row" id="sp-tray"></div>
        <p class="label">Light path</p>
        <div class="sp-row sp-path" id="sp-path"></div>
        <button type="button" class="btn primary small" id="sp-go" disabled>Switch on the light</button>
        <div id="sp-out" aria-live="polite"></div>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const tray = $("#sp-tray"), path = $("#sp-path"), go = $("#sp-go"), out = $("#sp-out");

    function drawBuild() {
      tray.innerHTML = TRAY.filter(k => !placed.includes(k)).map(k => `<button type="button" class="sp-part" data-k="${k}">${PARTS[k]}</button>`).join("")
        || `<span class="hint-line">All parts are placed.</span>`;
      path.innerHTML = [0, 1, 2, 3].map(i => placed[i]
        ? `<button type="button" class="sp-slot filled" data-i="${i}">${i + 1}. ${PARTS[placed[i]]}</button>`
        : `<span class="sp-slot">${i + 1}. …</span>`).join("");
      go.disabled = placed.length < 4;
      out.innerHTML = "";
    }

    // What goes wrong with a given order (null if the order is right).
    function problem() {
      const at = k => placed.indexOf(k);
      if (placed[0] !== "flame") return "Without a light at the start, no light reaches the prism, and the screen stays dark.";
      if (at("prism") < at("slit")) return "The prism comes before the slit, so the light is not narrowed first. The colours smear into one band with no sharp lines.";
      if (at("telescope") < at("prism")) return "You look before the light is split, so you only see a white glow.";
      return null;
    }

    function showResult() {
      const why = problem();
      if (why) {
        out.innerHTML = `<p class="result-bad"><b>Not quite.</b> ${why}</p><p class="hint-line">Tap the placed parts to take them back, and try another order.</p>`;
        return;
      }
      const L = LINES[sample], W = 300;
      const marks = L.nm.map(nm => `<rect x="${(nm - 400 - 3).toFixed(1)}" y="6" width="8.2" height="44" fill="${L.colour}" opacity=".15"/><rect x="${(nm - 400).toFixed(1)}" y="6" width="2.2" height="44" fill="${L.colour}"/>`).join("");
      out.innerHTML = `<p><b>Sharp lines!</b> Each element leaves its own pattern of coloured lines, like a fingerprint. Kirchhoff and Bunsen found new elements this way.</p>
        <div class="seg">${Object.keys(LINES).map(k => `<button type="button" class="seg-btn" data-s="${k}" aria-pressed="${k === sample}">${LINES[k].name}</button>`).join("")}</div>
        <svg class="spectrum" viewBox="0 0 ${W} 56" role="img" aria-label="Spectrum of ${L.name}: coloured lines on black">
          <rect width="${W}" height="56" fill="#07090d"/>${marks}
          <text x="2" y="54" fill="#9aa3b2" font-size="7" font-family="monospace">400 nm</text>
          <text x="${W - 2}" y="54" text-anchor="end" fill="#9aa3b2" font-size="7" font-family="monospace">700 nm</text>
        </svg>`;
    }

    box.addEventListener("click", e => {
      const part = e.target.closest(".sp-part"), slot = e.target.closest(".sp-slot.filled");
      const on = e.target.closest("#sp-go"), pick = e.target.closest("[data-s]");
      if (part && placed.length < 4) { placed.push(part.dataset.k); drawBuild(); }
      else if (slot) { placed = placed.slice(0, Number(slot.dataset.i)); drawBuild(); }
      else if (on && placed.length === 4) showResult();
      else if (pick) { sample = pick.dataset.s; showResult(); }
    });
    drawBuild();
  },

  /* -------------------------------------------------------------------
     A cube of nerve cells, drawn in 3D. Tap a cell body to send a spike
     (a light pulse) down one of its branches. Turn the cube to look at it
     from another side. Illustration only: the cells are made up.
     ------------------------------------------------------------------- */
  neuronCube(box, opt, st) {
    const ink = (st.stamp && st.stamp.ink) || "#c0306f";
    let seed = 4242;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
    const inCube = a => a.map(v => Math.max(-0.9, Math.min(0.9, v)));
    const S = 50;   // size of the drawing

    // the 12 edges of the cube
    const corner = i => [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    const CUBE = [];
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
      if ([0, 1, 2].filter(k => ((i >> k) & 1) !== ((j >> k) & 1)).length === 1) CUBE.push([corner(i), corner(j)]);
    }

    // five cells, each a branching tree; paths run from the cell body to a branch tip
    const cells = Array.from({ length: 5 }, () => {
      const soma = [-0.6 + 1.2 * rnd(), -0.6 + 1.2 * rnd(), -0.6 + 1.2 * rnd()];
      const edges = [], paths = [];
      const grow = (p, d, depth, trail) => {
        if (depth === 0) { paths.push(trail); return; }
        const kids = rnd() < 0.5 ? 2 : 3;
        for (let k = 0; k < kids; k++) {
          const dd = unit([d[0] + (rnd() - 0.5) * 1.6, d[1] + (rnd() - 0.5) * 1.6, d[2] + (rnd() - 0.5) * 1.6]);
          const q = inCube(add(p, mul(dd, 0.16 + 0.12 * rnd())));
          edges.push([p, q]);
          grow(q, dd, depth - 1, [...trail, q]);
        }
      };
      grow(soma, unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), 3, [soma]);
      return { soma, edges, paths };
    });

    let turn = 0.6;   // radians
    // turn around the vertical axis, then look at it from above at 30 degrees
    const proj = a => {
      const c = Math.cos(turn), s = Math.sin(turn);
      const x = a[0] * c + a[2] * s, z = -a[0] * s + a[2] * c;
      return [(x - z) * 0.866 * S, ((x + z) * 0.5 - a[1]) * S];
    };
    const P = a => proj(a).map(v => v.toFixed(1)).join(",");
    const seg = (a, b) => { const [x1, y1] = proj(a), [x2, y2] = proj(b); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`; };

    box.innerHTML = `
      <p class="eyebrow">Try it</p>
      <h2>Send a spike through the cube</h2>
      <p>Tap the glowing dot in the middle of a nerve cell to send a spike, a light pulse, along one of its branches. Turn the cube to look at it from another side.</p>
      <div class="wgt">
        <svg viewBox="-110 -105 220 210" role="img" aria-label="Cube with nerve cells. Tap a cell to send a spike.">
          <g id="nc-cube" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="1"></g>
          <g id="nc-nets" fill="none" stroke="${ink}" stroke-opacity=".6" stroke-width=".9" stroke-linecap="round"></g>
          <g id="nc-pulse" fill="none" stroke="#ffb703" stroke-width="2.6" stroke-linecap="round"></g>
          <g id="nc-somas"></g>
          <circle id="nc-spark" r="3" fill="#ffe08a" opacity="0"/>
        </svg>
        <label class="label" for="nc-turn">Turn the cube</label>
        <input type="range" id="nc-turn" min="0" max="360" value="35">
        <p class="readout" id="nc-out" aria-live="polite">Tap a cell to start.</p>
      </div>`;
    const $ = sel => box.querySelector(sel);
    const out = $("#nc-out"), spark = $("#nc-spark"), pulseG = $("#nc-pulse");

    function render() {
      $("#nc-cube").innerHTML = CUBE.map(([a, b]) => seg(a, b)).join("");
      $("#nc-nets").innerHTML = cells.map(c => c.edges.map(([a, b]) => seg(a, b)).join("")).join("");
      $("#nc-somas").innerHTML = cells.map((c, i) => {
        const [x, y] = proj(c.soma);
        return `<circle data-c="${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${ink}" stroke="#fff" stroke-width=".8" style="cursor:pointer"><title>Nerve cell ${i + 1}: tap to send a spike</title></circle>`;
      }).join("");
    }

    let pulse = null, raf = 0;
    function frame(now) {
      const q = (now - pulse.t0) / 1400;
      if (q >= 1) { pulseG.innerHTML = ""; spark.setAttribute("opacity", "0"); pulse = null; return; }
      const pts = pulse.path, f = q * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i;
      const head = pts[i].map((v, j) => v + (pts[i + 1][j] - v) * k);
      pulseG.innerHTML = `<polyline points="${[...pts.slice(0, i + 1), head].map(P).join(" ")}"/>`;
      const [x, y] = proj(head);
      spark.setAttribute("cx", x.toFixed(1));
      spark.setAttribute("cy", y.toFixed(1));
      spark.setAttribute("opacity", "1");
      raf = requestAnimationFrame(frame);
    }

    function fire(c) {
      cancelAnimationFrame(raf);
      const paths = cells[c].paths;
      pulse = { path: paths[Math.floor(rnd() * paths.length)], t0: performance.now() };
      out.textContent = `Spike in cell ${c + 1}: it leaves the cell body and travels down one branch. Real spikes travel at up to about 100 metres per second.`;
      raf = requestAnimationFrame(frame);
    }

    box.querySelector("svg").addEventListener("click", e => {
      const c = e.target.getAttribute("data-c");
      if (c !== null) fire(Number(c));
    });
    $("#nc-turn").oninput = e => { turn = Number(e.target.value) * Math.PI / 180; render(); };
    render();
    return () => cancelAnimationFrame(raf);
  },

};
