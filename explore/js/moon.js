/* v0.16 easter egg: the Moon. Tap the moon on the Night map and you fly up to it: turn it, zoom in, and find the six places where
   people landed. A page of your passport gets a stamp: no visa required.
   The Moon is drawn by the graphics chip (as in js/night.js): NASA's colour picture, with shadows worked out from the heights.
   On the way up it has today's phase, then the sun moves on until all six places are lit.
   Data: data/moon.webp, moon-height.webp (scripts/build_moon.py), fetched on the first visit.
   Coordinates: NASA NSSDC / LROC (Wagner et al. 2017). Dates are those in the USA, hours outside from the NSSDC mission table. */
window.MOON = (() => {
  const RAD = Math.PI / 180, esc = s => Card.esc(s);
  const SITES = [
    { n: 11, at: [23.47314, .67416], side: "r", when: "20 July 1969", where: "Sea of Tranquility", who: "Neil Armstrong and Buzz Aldrin", out: "2½ hours", text: "The first people on the Moon. Michael Collins kept circling above them in the ship that took everybody home." },
    { n: 12, at: [-23.4219, -3.0128], side: "l", when: "19 November 1969", where: "Ocean of Storms", who: "Pete Conrad and Alan Bean", out: "7¾ hours", text: "They landed about 160 m from Surveyor 3, a probe that had stood there since 1967, and took parts of it home." },
    { n: 14, at: [-17.47194, -3.64589], side: "r", when: "5 February 1971", where: "Fra Mauro", who: "Alan Shepard and Edgar Mitchell", out: "9½ hours", text: "Alan Shepard hit two golf balls. They are still up there." },
    { n: 15, at: [3.6333, 26.13239], side: "r", when: "30 July 1971", where: "Hadley Rille", who: "David Scott and James Irwin", out: "19 hours", text: "The first drive on the Moon. Scott also dropped a hammer and a feather: without air, they hit the ground together." },
    { n: 16, at: [15.5011, -8.9734], side: "r", when: "20 April 1972", where: "Descartes Highlands", who: "John Young and Charles Duke", out: "20 hours", text: "Charles Duke left a photo of his family lying on the ground." },
    { n: 17, at: [30.7723, 20.1911], side: "r", when: "11 December 1972", where: "Taurus-Littrow valley", who: "Eugene Cernan and Harrison Schmitt", out: "22 hours", text: "The last visit so far. Schmitt, a geologist, found orange soil: tiny beads of volcanic glass." },
  ];
  const START = { lon: 0, lat: 4, zoom: 1 }, SUN = [-28, 14];   // the view on arrival; where the sun ends up, seen from the middle of the picture (it follows you, so the far side is lit too)
  const ZOOM = [1, 5], calm = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width: 760px) and (min-height: 501px)");

  const VERT = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D colour, height;
  uniform vec2 size, mid, turn;   // canvas and middle of the Moon in pixels; longitude and latitude in the middle
  uniform float R, dpr, sky;      // radius in pixels; how dark the sky is
  uniform vec3 sun;
  out vec4 o;
  const float PI = 3.14159265359;
  vec4 cubic(sampler2D t, vec2 uv, float lod) {   // smooth enlargement, as in js/night.js
    vec2 s = vec2(textureSize(t, 0)) / exp2(lod), q = uv * s - .5, i = floor(q), f = q - i, a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, lod) + g1.x * textureLod(t, vec2(h1.x, h0.y), lod))
         + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), lod) + g1.x * textureLod(t, h1, lod));
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
    vec2 d = (px - mid) / R; d.y = -d.y;
    float r = length(d), edge = clamp((1. - r) * R + .5, 0., 1.);
    vec2 c = floor(px / (3. * dpr)), m = (fract(px / (3. * dpr)) - .5) * 3.;
    float star = step(.9965, hash(c)) * smoothstep(1.1, .2, length(m)) * (.2 + .7 * hash(c + 7.));
    vec4 back = vec4(vec3(.012, .016, .03) + vec3(.9, .94, 1.) * star, 1.) * sky;
    if (edge <= 0.) { o = back; return; }
    if (r > .9995) d *= .9995 / r;
    float z = sqrt(1. - dot(d, d)), sp = sin(turn.y), cp = cos(turn.y);
    float lat = asin(clamp(z * sp + d.y * cp, -1., 1.)), lon = turn.x + atan(d.x, z * cp - d.y * sp);
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    float lc = max(0., log2(float(textureSize(colour, 0).x) / (2. * PI * R))), lh = max(0., log2(float(textureSize(height, 0).x) / (2. * PI * R)));
    vec3 col = cubic(colour, uv, lc).rgb;
    // the slope of the ground, from the heights left, right, above and below; three times steeper than real, so craters show
    vec2 e = exp2(lh) / vec2(textureSize(height, 0));
    float up = .0114 * 3., cl = max(cos(lat), .08);
    float dx = (cubic(height, uv + vec2(e.x, 0.), lh).r - cubic(height, uv - vec2(e.x, 0.), lh).r) * up / (4. * PI * e.x * cl);
    float dy = (cubic(height, uv - vec2(0., e.y), lh).r - cubic(height, uv + vec2(0., e.y), lh).r) * up / (2. * PI * e.y);
    vec3 P = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)), E = vec3(-sin(lon), cos(lon), 0.), N = cross(P, E);
    vec3 n = normalize(P - E * dx - N * dy), V = vec3(cp * cos(turn.x), cp * sin(turn.x), sp);
    // moon dust reflects light evenly (Lommel-Seeliger): a flat, bright disc instead of a shaded ball
    float a = max(dot(n, sun), 0.) * smoothstep(-.03, .06, dot(P, sun)), b = max(dot(n, V), .05);
    float light = 2.1 * a / (a + b + .12);
    col = pow(col, vec3(1.55)) * vec3(1.03, 1., .96) * (light * 1.35 + .03);
    o = mix(back, vec4(min(col, 1.), 1.), edge);
  }`;

  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  function graphics(cv, pics) {
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;
    const pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); }
    gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("moon:", gl.getProgramInfoLog(pr)); return null; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    pics.forEach((im, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    const U = Object.fromEntries(["colour", "height", "size", "mid", "turn", "R", "dpr", "sky", "sun"].map(n => [n, gl.getUniformLocation(pr, n)]));
    gl.uniform1i(U.colour, 0); gl.uniform1i(U.height, 1);
    return { gl, U };
  }

  // the Earth as it looks from up there right now: the place below the Moon in the middle, night on the side away from the sun
  function drawEarth(cv, sky) {
    const s = cv.width, g = cv.getContext("2d"), pr = d3.geoOrthographic().rotate([-sky.moon[0], -sky.moon[1]]).translate([s / 2, s / 2]).scale(s / 2 - 1).clipAngle(90), path = d3.geoPath(pr, g);
    const fill = (shape, style) => { g.beginPath(); path(shape); g.fillStyle = style; g.fill(); };
    fill({ type: "Sphere" }, "#2f6fb0");
    fill({ type: "FeatureCollection", features: APP.shapes.map(f => f.lite?.[0] || f) }, "#7d9a5b");
    for (let r = 98; r > 78; r--) fill(d3.geoCircle().center([sky.sun[0] + 180, -sky.sun[1]]).radius(r)(), "rgba(3, 8, 22, .08)");
  }

  const stamp = () => {
    const day = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
    return `<svg class="mn-page" viewBox="0 0 210 136" role="img" aria-label="Stamp in your passport. Moon: no visa required">
      <defs><pattern id="mn-guil" width="28" height="14" patternUnits="userSpaceOnUse"><path d="M0 7Q7 0 14 7T28 7M0 11Q7 4 14 11T28 11" fill="none" stroke="#b9a988" stroke-width=".6" opacity=".55"/></pattern></defs>
      <rect width="210" height="136" rx="8" fill="#f3ead6"/><rect width="210" height="136" rx="8" fill="url(#mn-guil)"/>
      <text x="14" y="20" class="mn-p">VISAS</text><text x="196" y="20" class="mn-p" text-anchor="end">7</text>
      <g class="mn-stamp"><g transform="rotate(-7 105 76)" fill="none" stroke="#b3261e">
        <rect x="22" y="34" width="166" height="84" rx="10" stroke-width="3.2"/><rect x="27.5" y="39.5" width="155" height="73" rx="6" stroke-width="1"/>
        <g fill="#b3261e" stroke="none" text-anchor="middle"><text x="105" y="69" class="mn-big">MOON</text><text x="105" y="87" class="mn-mid">NO VISA REQUIRED</text><text x="105" y="104" class="mn-day">${day} · ARRIVAL</text></g>
        <path d="M38 53a9 9 0 1 0 8 13a8 8 0 0 1-8-13z" fill="#b3261e" stroke="none"/><path d="M170 50l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.5-6.2 3.5 1.4-7-5.2-4.8 7-.8z" fill="#b3261e" stroke="none"/>
      </g></g></svg>`;
  };

  // ---- on the Night map: is this point on the moon? -------------------------------------------------------------------------
  const signs = () => (window.NIGHT?.on ? [...document.querySelectorAll("#night-signs:not([hidden]) .night-moon:not([hidden]) svg")] : []);
  const middle = el => { const r = el.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
  const signAt = (x, y) => signs().map(middle).find(p => p && Math.hypot(p[0] - x, p[1] - y) < 24) || null;
  // called by app.js for every click on the map, before the country below gets it
  function tap(ev) { const p = signAt(ev.clientX, ev.clientY); if (p) open(p); return !!p; }
  document.getElementById("map").addEventListener("mousemove", ev => document.body.classList.toggle("on-moon", !!signAt(ev.clientX, ev.clientY)));

  // ---- the trip -------------------------------------------------------------------------------------------------------------
  let busy = false;
  async function open(from) {
    if (busy) return;
    busy = true; document.body.classList.add("moon-wait");
    let pics;
    try { pics = await Promise.all([picture("data/moon.webp"), picture("data/moon-height.webp")]); }
    catch { window.V10?.toast("The Moon could not be loaded. Check your connection."); }
    document.body.classList.remove("moon-wait", "on-moon");
    if (!pics) { busy = false; return; }
    APP.stopSpin();

    const sky = NIGHT.sky(), dlg = document.createElement("dialog");
    dlg.className = "moon-trip"; dlg.tabIndex = -1; dlg.setAttribute("aria-label", "The Moon");
    dlg.innerHTML = `<canvas class="mn-view" aria-hidden="true"></canvas>
      <div class="mn-pins">${SITES.map(s => `<button type="button" class="mn-pin mn-${s.side}" data-site="${s.n}" aria-label="Apollo ${s.n}, ${esc(s.where)}"><i></i><span>${s.n}</span></button>`).join("")}</div>
      <button type="button" class="mn-home"><canvas width="320" height="320" aria-hidden="true"></canvas><span>Back to Earth</span></button>
      ${stamp()}
      <section class="mn-panel"><div class="mn-text" aria-live="polite"></div>
        <div class="mn-chips" role="group" aria-label="Apollo landing sites">${SITES.map(s => `<button type="button" data-site="${s.n}" aria-pressed="false" aria-label="Apollo ${s.n}">${s.n}</button>`).join("")}</div>
        <p class="mn-credit">Pictures: NASA's Scientific Visualization Studio</p></section>`;
    document.body.append(dlg);
    const $ = s => dlg.querySelector(s), cv = $(".mn-view"), g = graphics(cv, pics), earth = $(".mn-home canvas"), panel = $(".mn-panel"), pins = [...dlg.querySelectorAll(".mn-pin")];
    if (!g) { dlg.remove(); busy = false; window.V10?.toast("This browser can't draw the Moon."); return; }
    drawEarth(earth, sky);

    const view = { ...START }, real = 180 - sky.age;   // the longitude on the Moon where the sun really stands right now
    const wrap = x => ((x % 360) + 540) % 360 - 180;
    let site = null, flight = 0, sun = calm ? 1 : 0, spot = null, frameId = 0, timers = [], far = false;   // flight: 0 on the Earth, 1 at the Moon

    // where the Moon sits between the buttons, the stamp and the panel
    function place() {
      const W = dlg.clientWidth, H = dlg.clientHeight, b = panel.getBoundingClientRect();
      if (phone.matches) { const top = $(".mn-page").getBoundingClientRect().bottom + 4, bottom = b.top - 10; spot = { x: W / 2, y: (top + bottom) / 2, R: Math.max(70, Math.min(W * .45, (bottom - top) / 2)) }; }
      else { const w = b.left - 20; spot = { x: w / 2, y: H / 2, R: Math.min(w * .42, H * .43) }; }
    }
    function draw() {
      frameId = 0;
      const W = dlg.clientWidth, H = dlg.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), { gl, U } = g;
      const w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const e = d3.easeCubicInOut(flight), R0 = 10.8, R = R0 * Math.pow(spot.R * view.zoom / R0, e), x = from[0] + (spot.x - from[0]) * e, y = from[1] + (spot.y - from[1]) * e;
      const s = d3.easeCubicInOut(sun), sl = (real + wrap(SUN[0] + view.lon - real) * s) * RAD, sb = SUN[1] * s * RAD;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.size, w, h); gl.uniform2f(U.mid, x * dpr, y * dpr); gl.uniform2f(U.turn, view.lon * RAD, view.lat * RAD);
      gl.uniform1f(U.R, R * dpr); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.sky, Math.min(1, flight / .35));
      gl.uniform3f(U.sun, Math.cos(sb) * Math.cos(sl), Math.cos(sb) * Math.sin(sl), Math.sin(sb));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // the Earth falls away below you and ends up as the way home
      const box = earth.parentNode, bx = box.offsetLeft + earth.offsetLeft + earth.offsetWidth / 2, by = box.offsetTop + earth.offsetTop + earth.offsetHeight / 2, q = d3.easeCubicInOut(Math.max(0, Math.min(1, (flight - .1) / .9)));
      const big = Math.max(W, H) * 1.5 / earth.offsetWidth, k = Math.pow(big, 1 - q);
      earth.style.transform = q >= 1 ? "" : `translate(${((W / 2 - bx) * (1 - q)).toFixed(1)}px, ${((H * 1.45 - by) * (1 - q)).toFixed(1)}px) scale(${k.toFixed(3)})`;
      earth.style.opacity = Math.min(1, flight / .25);
      // the landing sites
      const cb = Math.cos(view.lat * RAD), sbv = Math.sin(view.lat * RAD);
      SITES.forEach((p, i) => {
        const l = (p.at[0] - view.lon) * RAD, b = p.at[1] * RAD, z = sbv * Math.sin(b) + cb * Math.cos(b) * Math.cos(l);
        pins[i].hidden = z < .12;
        pins[i].style.transform = `translate(${(x + R * Math.cos(b) * Math.sin(l)).toFixed(1)}px, ${(y - R * (cb * Math.sin(b) - sbv * Math.cos(b) * Math.cos(l))).toFixed(1)}px)`;
      });
      const f = Math.cos(view.lon * RAD) * cb < -.25;
      if (f !== far) { far = f; if (site == null) text(); }
    }
    const redraw = () => { frameId ||= requestAnimationFrame(draw); };
    const run = (ms, step, done) => {
      if (calm) ms = 0;
      const t = d3.timer(el => { const u = ms ? Math.min(1, el / ms) : 1; step(u); draw(); if (u >= 1) { t.stop(); timers = timers.filter(o => o !== t); done?.(); } });
      timers.push(t); return t;
    };

    function text() {
      const s = SITES.find(o => o.n === site);
      $(".mn-text").innerHTML = s ? `<h2>Apollo ${s.n}</h2><p class="mn-sub">${esc(s.where)} · ${s.when}</p><p>${esc(s.text)}</p><p class="mn-who">${esc(s.who)}, ${s.out} outside</p>`
        : far ? `<h2>The far side</h2><p class="mn-sub">You never see this from Earth</p><p>Nobody has ever walked here. All six landings were on the side that faces us, so the crews could talk to home by radio.</p>`
        : `<h2>The Moon</h2><p class="mn-sub">About 384,400 km from home</p><p>Twelve people have walked here, all between 1969 and 1972. Tap a number to see where they landed, or turn the Moon.</p>`;
    }
    let move = null;
    function go(to) {
      move?.stop();
      const a = { ...view }, dl = wrap(to.lon - a.lon);
      move = run(900, u => { const e = d3.easeCubicInOut(u); view.lon = a.lon + dl * e; view.lat = a.lat + (to.lat - a.lat) * e; view.zoom = a.zoom * Math.pow(to.zoom / a.zoom, e); });
    }
    function pick(n) {   // the same number again: back to the whole Moon
      site = n === site ? null : n;
      const s = SITES.find(o => o.n === site);
      dlg.querySelectorAll("[data-site]").forEach(b => { const on = +b.dataset.site === site; b.classList.toggle("on", on); if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", on); });
      far = false; text();
      go(s ? { lon: s.at[0], lat: s.at[1], zoom: 2.6 } : START);
    }

    // ---- turning and zooming ----
    const fingers = new Map(); let moved = 0;
    const clampView = () => { view.lat = Math.max(-85, Math.min(85, view.lat)); view.zoom = Math.max(ZOOM[0], Math.min(ZOOM[1], view.zoom)); };
    cv.addEventListener("pointerdown", ev => { if (flight < 1) return; move?.stop(); if (!fingers.size) moved = 0; fingers.set(ev.pointerId, [ev.clientX, ev.clientY]); cv.setPointerCapture(ev.pointerId); });
    cv.addEventListener("pointermove", ev => {
      const p = fingers.get(ev.pointerId); if (!p) return;
      const now = [ev.clientX, ev.clientY], n = fingers.size, f = 1 / (spot.R * view.zoom * RAD * n);
      if (n === 2) { const o = [...fingers].find(([id]) => id !== ev.pointerId)[1]; view.zoom *= Math.hypot(now[0] - o[0], now[1] - o[1]) / Math.max(1, Math.hypot(p[0] - o[0], p[1] - o[1])); }
      view.lon = wrap(view.lon - (now[0] - p[0]) * f); view.lat += (now[1] - p[1]) * f;
      moved += Math.hypot(now[0] - p[0], now[1] - p[1]);
      fingers.set(ev.pointerId, now); clampView(); redraw();
    });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, ev => { if (fingers.delete(ev.pointerId) && !fingers.size && moved < 6 && site != null) pick(site); });
    dlg.addEventListener("wheel", ev => { ev.preventDefault(); if (flight < 1) return; move?.stop(); view.zoom *= Math.exp(-ev.deltaY * (ev.deltaMode ? .05 : .002)); clampView(); redraw(); }, { passive: false });

    // ---- and home again ----
    const resized = () => { place(); redraw(); };
    const watch = new ResizeObserver(resized);
    let leaving = false;
    function leave() {
      if (leaving) return;
      leaving = true; dlg.classList.remove("there"); timers.forEach(t => t.stop()); timers = [];
      from = signs().map(middle).filter(Boolean).sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1]))[0] || from;
      const f0 = flight, s0 = sun, z0 = view.zoom;
      run(1300 * f0, u => { flight = f0 * (1 - u); sun = s0 * (1 - u); view.zoom = z0 + (1 - z0) * u; }, () => {
        watch.disconnect(); cancelAnimationFrame(frameId); g.gl.getExtension("WEBGL_lose_context")?.loseContext();   // gives the memory back at once
        dlg.close(); dlg.remove(); busy = false;
      });
    }
    dlg.addEventListener("click", ev => { const b = ev.target.closest("[data-site]"); if (b) pick(+b.dataset.site); else if (ev.target.closest(".mn-home")) leave(); });
    dlg.addEventListener("cancel", ev => { ev.preventDefault(); leave(); });
    dlg.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Escape") { ev.preventDefault(); leave(); } });   // the map's own keys stay out of it
    // the graphics memory was taken away (phone in the background): back to the map instead of a black screen
    cv.addEventListener("webglcontextlost", () => { if (!leaving) leave(); });

    text(); dlg.showModal(); dlg.focus({ preventScroll: true }); place(); watch.observe(panel); watch.observe(dlg); draw();
    run(2600, u => { flight = u; }, () => {
      dlg.classList.add("there");
      navigator.vibrate?.(12);
      run(2400, u => { sun = u; });
    });
  }
  return { tap, open };
})();
