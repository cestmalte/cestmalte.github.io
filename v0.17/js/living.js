/* v0.17: "Living Earth", the six maps that move: Breathing Earth, Wind and currents, Restless Earth, Storm tracks, Drifting
   continents and Great migrations. This file holds what they share; every map has a file of its own (js/<name>.js, css/<name>.css).

   LIVING.layer({ id, ... }) gives a map its canvas and tells it when to draw:
     id        the id of the map in MODES
     dark      true: buttons and boxes go dark while the map is open (as on the Night map)
     under     true: the canvas lies under the borders (the countries turn see-through, their lines stay); otherwise above them
     show()    the map was opened (load data here); hide() it was closed
     draw(v, dt)  draw one picture; v is where the map stands now (see view()), dt the milliseconds since the last picture while running
     tap(point, ev)  optional: a click or tap at [x, y] on the map; return true if it was meant for you
   It returns the layer: .cv the canvas, .on, .frame() draws once (also called on every drag, zoom and turn), .run(true) keeps
   drawing until .run(false) (it pauses by itself in the background and while the globe unrolls).

   LIVING.slider({ ... }) makes the bar with a play button at the bottom of the map (see below); hand it to layer() as `bar`.
   LIVING.GLSL + LIVING.place(gl, U, v): for WebGL maps, the place on Earth under every pixel, for the globe and both flat maps. */
window.LIVING = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, RAD = Math.PI / 180;
  const layers = new Map(), current = () => layers.get(window.APP?.state.mode.id);

  // where the map stands: everything in canvas pixels. On the flat map the world repeats every worldW pixels.
  function view(cv) {
    const box = cv.parentNode, W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!W || !H) return null;
    const p = APP.projection, a = APP.view, globe = APP.globe, k = a.k * dpr, t = p.translate(), r = globe ? p.rotate() : [0, 0];
    return {
      W, H, dpr, w: Math.round(W * dpr), h: Math.round(H * dpr), globe, kind: globe ? 2 : APP.projectionKind === "mercator" ? 1 : 0,   // 0 Equal Earth, 1 Mercator, 2 globe
      x: t[0] * k + a.x * dpr, y: t[1] * k + a.y * dpr,   // the middle of the projection
      scale: p.scale() * k, zoom: APP.k,                  // pixels per radian; how far we are zoomed in
      x0: globe ? 0 : p([-180, 0])[0] * k + a.x * dpr, worldW: globe ? 0 : a.worldW * k,
      lon: -r[0], lat: -r[1],                             // globe: the place in the middle
      // [lon, lat] -> canvas pixels (first copy of the world), null on the far side of the globe
      at(ll) { if (globe && d3.geoDistance(ll, [-r[0], -r[1]]) > 1.5607) return null; const q = p(ll); return q && [q[0] * k + a.x * dpr, q[1] * k + a.y * dpr]; },
      // the copies of the world that can be seen: add these to x
      get copies() { if (globe) return [0]; const out = []; for (let i = -2; i <= 2; i++) if (this.x0 + (i + 1) * this.worldW > 0 && this.x0 + i * this.worldW < this.w) out.push(i * this.worldW); return out; },
    };
  }

  function layer(o) {
    const cv = document.createElement("canvas"), map = document.getElementById("map");
    cv.id = o.id + "-view"; cv.className = "living-view" + (o.under ? " under" : ""); cv.hidden = true; cv.setAttribute("aria-hidden", "true");
    o.under ? map.before(cv) : map.after(cv);
    let raf = 0, last = 0, running = false, moved = 0, owed = 0;
    const L = {
      cv, on: false, away: false, o,
      frame(dt = 0) {
        if (!L.on || L.away) return;
        const v = view(cv); if (!v) return;
        if (cv.width !== v.w || cv.height !== v.h) { cv.width = v.w; cv.height = v.h; }
        o.draw(v, dt);
      },
      run(yes) { running = yes; cancelAnimationFrame(raf); raf = 0; last = 0; if (yes) go(); },
      get running() { return running; },
    };
    function go() {
      cancelAnimationFrame(raf); raf = 0;
      if (!running || !L.on || L.away || document.hidden) return;
      raf = requestAnimationFrame(t => { const dt = last ? Math.min(60, t - last) : 16; last = t;
        if (performance.now() - moved < 40) owed = Math.min(60, owed + dt); else { L.frame(dt + owed); owed = 0; }   // while the map moves, moved() draws
        go(); });
    }
    // the map moved: draw right away, so the picture never lags behind the borders; the time that passed comes along
    L.moved = () => { moved = performance.now(); L.frame(owed); owed = 0; };
    L.go = go;
    L.show = v => {
      if (v === L.on) return;
      L.on = v; L.away = false; cv.hidden = !v; cv.classList.remove("away");
      document.getElementById("world").classList.toggle("living-under", v && !!o.under); document.body.classList.toggle("living-under", v && !!o.under);
      if (o.dark) window.THEME?.night(v, o.id);
      if (o.bar) { o.bar.hidden = !v; if (v) document.body.classList.add("has-year-bar"); }
      if (v) { o.show?.(); L.frame(); go(); } else { L.run(false); o.hide?.(); }
    };
    // while the globe unrolls into the flat map the picture is out; it comes back when the map is flat
    L.pause = () => { if (L.on) { L.away = true; cv.classList.add("away"); o.away?.(); } };
    L.redrawn = () => { if (L.away) { L.away = false; cv.classList.remove("away"); o.back?.(); go(); } L.moved(); };
    layers.set(o.id, L);
    return L;
  }
  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    APP.addLayer(() => {
      const now = current();
      for (const l of layers.values()) if (l !== now) l.show(false);   // first out, then in
      if (now) now.on ? now.redrawn() : now.show(true);
    });
  })();
  addEventListener("resize", () => { const l = current(); if (l?.on) l.frame(); });
  document.addEventListener("visibilitychange", () => current()?.go());

  // ---- the bar at the bottom of the map ----------------------------------------------------------------------------------
  // { min, max, step, value, label (for screen readers), play (title of the play button), text: v => what the bar says, ends: [left, right],
  //   cls (extra class), input: v => the visitor moved the slider, toggle: () => the play button was pressed }
  // The map keeps the time itself: bar.set(v) moves the slider, bar.playing(true) shows the pause sign.
  const icon = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = icon("M8 5.5v13l10.5-6.5z"), PAUSE = icon("M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z");
  function slider(s) {
    const el = document.createElement("div"); el.className = `year-bar year-slider night-years living-bar ${s.cls || ""}`; el.hidden = true;
    el.innerHTML = `<button type="button" class="yb-play" title="${s.play}" aria-label="${s.play}">${PLAY}</button>
      <div class="yb-mid"><output class="yb-year"></output><input type="range" min="${s.min}" max="${s.max}" step="${s.step || 1}" aria-label="${s.label}"><div class="yb-ends">${s.ends.map(e => `<span>${e}</span>`).join("")}</div></div>`;
    document.querySelector(".map-wrap").appendChild(el);
    const inp = el.querySelector("input"), out = el.querySelector("output"), btn = el.querySelector("button");
    el.set = v => { inp.value = v; const t = s.text(v); if (out.textContent !== t) { out.textContent = t; inp.setAttribute("aria-valuetext", t); } };
    el.playing = yes => { btn.innerHTML = yes ? PAUSE : PLAY; btn.title = yes ? "Pause" : s.play; btn.setAttribute("aria-label", btn.title); };
    inp.addEventListener("input", () => { el.set(+inp.value); s.input(+inp.value); });
    btn.onclick = () => s.toggle();
    el.set(s.value ?? s.min);
    return el;
  }

  // ---- WebGL: which place does a pixel show? -------------------------------------------------------------------------------
  // `bool where(vec2 px, out float lon, out float lat, out float z)`: radians; false outside the world. px = pixels from the top left
  // (vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y)); z = 1 in the middle of the globe, 0 at its edge (always 1 on flat maps).
  const GLSL = `
  uniform vec2 uSize, uMid, uTurn; uniform float uScale, uX0, uWorldW, uDpr; uniform int uKind;
  const float PI = 3.14159265359;
  bool where(vec2 px, out float lon, out float lat, out float z) {
    z = 1.; lon = 0.; lat = 0.;
    if (uKind == 2) {
      vec2 d = (px - uMid) / uScale; d.y = -d.y;
      float q = dot(d, d); if (q >= 1.) { z = 0.; return false; }
      z = sqrt(1. - q); float sp = sin(uTurn.y), cp = cos(uTurn.y);
      lat = asin(clamp(z * sp + d.y * cp, -1., 1.)); lon = uTurn.x + atan(d.x, z * cp - d.y * sp);
      return true;
    }
    vec2 d = vec2(mod(px.x - uX0, uWorldW) + uX0 - uMid.x, uMid.y - px.y) / uScale;
    if (uKind == 1) { lon = d.x; lat = 2. * atan(exp(d.y)) - PI / 2.; }
    else {
      const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
      float l = d.y, l2, l6;
      for (int i = 0; i < 6; i++) { l2 = l * l; l6 = l2 * l2 * l2;
        l -= (l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)) - d.y) / (A1 + 3. * A2 * l2 + l6 * (7. * A3 + 9. * A4 * l2)); }
      l2 = l * l; l6 = l2 * l2 * l2;
      float s = sin(l) / M; if (abs(s) > 1.) return false;
      lat = asin(s); lon = M * d.x * (A1 + 3. * A2 * l2 + l6 * (7. * A3 + 9. * A4 * l2)) / cos(l);
    }
    return abs(lon) <= PI;
  }`;
  // a program from two shaders; U.name looks up a uniform
  function program(gl, vert, frag) {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }, p = gl.createProgram();
    const a = sh(gl.VERTEX_SHADER, vert), b = sh(gl.FRAGMENT_SHADER, frag); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn("living:", gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)); return null; }
    return { p, U: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) }) };
  }
  // fills the uniforms of LIVING.GLSL
  function place(gl, U, v) {
    gl.uniform2f(U.uSize, v.w, v.h); gl.uniform2f(U.uMid, v.x, v.y); gl.uniform2f(U.uTurn, v.lon * RAD, v.lat * RAD);
    gl.uniform1f(U.uScale, v.scale); gl.uniform1f(U.uX0, v.x0); gl.uniform1f(U.uWorldW, Math.max(1, v.worldW)); gl.uniform1f(U.uDpr, v.dpr); gl.uniform1i(U.uKind, v.kind);
  }

  return {
    layer, slider, view, GLSL, program, place, calm,
    frame() { const l = current(); if (l?.on) l.moved(); },
    pause() { current()?.pause(); },
    tap(ev) { const l = current(); if (!l?.on || !l.o.tap) return false; const b = document.getElementById("map").getBoundingClientRect(); return !!l.o.tap([ev.clientX - b.left, ev.clientY - b.top], ev); },
    hasBar: id => !!layers.get(id)?.o.bar, get layers() { return layers; },
  };
})();
