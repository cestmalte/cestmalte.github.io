/* v0.17: Breathing Earth (Living Earth → Seasons): the planet through one year, seen from space. Snow creeps south and melts away again,
   forests and savannas turn green and brown, the ice on the polar seas grows and shrinks, and the sun moves over the equator and back.
   Between two months the picture doesn't simply fade: snow grows outwards from where it lies already and melts from its edges.
   Built on js/living.js. The picture lies under the borders. Data: data/earth/ (scripts/build_earth.py), 2004. */
(() => {
  const N = 12, MS = 1500, LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];   // MS: how long a month takes
  // what to look for in the month, and where: [text, [lon, lat], zoom]
  const LOOK = [
    ["Snow lies over Canada, Russia and the Alps.", [60, 57], 1.6],
    ["Pack ice fills the sea north of Japan.", [147, 54], 3],
    ["The ice around the North Pole is at its largest.", [0, 74], 1.4],
    ["The snow line moves north through Russia.", [62, 60], 2],
    ["Europe turns green.", [14, 50], 3],
    ["The last snow melts in the north of Siberia.", [110, 68], 2],
    ["The monsoon rain begins to turn India green.", [79, 22], 3],
    ["Now the Sahel, south of the Sahara, is green.", [10, 14], 2.6],
    ["The ice around the North Pole is at its smallest, around Antarctica at its largest.", [0, 74], 1.4],
    ["Snow comes back to Siberia. The south of Africa is brown and dry.", [110, 64], 1.8],
    ["The rain has left the Sahel and it dries out again.", [10, 14], 2.6],
    ["Rain makes the south of Africa green again.", [24, -19], 2.6],
  ];
  const VERT = `#version 300 es
  layout(location = 0) in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp sampler2DArray;
  uniform sampler2D uA, uB, uSea, uCoast; uniform sampler2DArray uIce;   // this month and the next; sea floor; white = sea; ice per month
  uniform float uF, uT, uLit, uSun, uFine;   // how far to the next month; time in months; fades in; where the sun stands (latitude); zoomed in
  out vec4 o;
  ${LIVING.GLSL}
  // on the ball itself, not on the flat picture: that would draw rays around the poles
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
    return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
               mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float lod(sampler2D t, float across) { return max(0., log2(float(textureSize(t, 0).x) / (2. * PI * across))); }
  // smooth enlargement, so nothing turns into squares when you zoom in
  vec3 soft(sampler2D t, vec2 uv, float l) {
    if (l > .01) return textureLod(t, uv, l).rgb;
    vec2 s = vec2(textureSize(t, 0)), q = uv * s - .5, i = floor(q), f = q - i, a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    vec3 c = g0.y * (g0.x * textureLod(t, h0, 0.).rgb + g1.x * textureLod(t, vec2(h1.x, h0.y), 0.).rgb)
           + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), 0.).rgb + g1.x * textureLod(t, h1, 0.).rgb);
    return mix(textureLod(t, uv, 0.).rgb, c, .55);
  }
  float white(vec3 c) { float lo = min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b)); return smoothstep(.28, .6, lo) * smoothstep(.3, .12, hi - lo); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
    float lon, lat, z;
    if (!where(px, lon, lat, z)) {
      o = vec4(0.);
      if (uKind == 2) {   // around the globe: the air, and stars
        float h = (length(px - uMid) - uScale) / uDpr, a = .62 * exp(-h / 5.) + .26 * exp(-h / 30.);
        vec2 c = floor(px / (3. * uDpr)), m = (fract(px / (3. * uDpr)) - .5) * 3.;
        float n = hash(c), star = step(.9955, n) * smoothstep(1.1, .2, length(m)) * (.25 + .6 * hash(c + 7.)) * smoothstep(6., 40., h);
        o = vec4(vec3(.40, .66, 1.) * a + vec3(.85, .9, 1.) * star, max(a, star)) * uLit;
      }
      return;
    }
    vec3 at = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)) + 2.;
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    float across = uKind == 1 ? uScale / cos(lat) : uScale;
    if (uKind == 2) across *= max(z, .25);

    // ---- the land ----
    vec3 a = soft(uA, uv, lod(uA, across)), c = a;
    if (uF > 0.) {
      vec3 b = soft(uB, uv, lod(uB, across));
      // whiteness of the neighbourhood: new snow starts next to old snow, melting starts next to bare ground
      float wide = float(textureSize(uA, 0).x) / 2048.; vec2 e = vec2(.004, .008);
      float near = 0.;
      for (int i = 0; i < 4; i++) { vec2 d = e * vec2(i % 2 == 0 ? 1. : -1., i < 2 ? 1. : -1.);
        near += white(textureLod(uA, uv + d, 4. + log2(wide)).rgb) + white(textureLod(uB, uv + d, 4. + log2(wide)).rgb); }
      near /= 8.;
      float wa = white(a), wb = white(b), grain = noise3(at * 140.) * .6 + noise3(at * 570.) * .4;
      float when = clamp(mix(near, 1. - near, step(wa, wb)) * .8 + (grain - .5) * .35 + .1, 0., 1.);
      float f = mix(uF, smoothstep(when * .72, when * .72 + .28, uF), clamp(abs(wb - wa) * 1.6, 0., 1.));
      c = mix(a, b, f);
    }
    // NASA's picture is dark; lighter ground and richer greens, the snow stays as it is
    float l = dot(c, vec3(.3, .59, .11));
    c = mix(vec3(l), c, 1.16); c = pow(max(c, 0.), vec3(.80, .78, .84)) * (1. + .10 * (1. - l));

    // ---- the sea and its ice ----
    float sea = smoothstep(.38, .62, soft(uCoast, uv, lod(uCoast, across)).r);
    if (sea > 0.) {
      vec3 s = soft(uSea, uv, lod(uSea, across));
      s = pow(s, vec3(.92, .84, .82)) * vec3(.80, 1.02, 1.04) + vec3(.0, .012, .022);
      float m0 = floor(uT), n = noise3(at * 41.) * .5 + noise3(at * 175.) * .3 + noise3(at * 670.) * .2;
      vec2 w = (vec2(noise3(at * 111.), noise3(at * 111. + 40.)) - .5) * vec2(.0022 / max(cos(lat), .1), .0044);   // the data is coarse: ragged edges instead of straight ones
      float ice = mix(texture(uIce, vec3(uv + w, mod(m0, 12.))).r, texture(uIce, vec3(uv + w, mod(m0 + 1., 12.))).r, uT - m0);
      float pack = smoothstep(.10, .62, ice + (n - .5) * .5 * smoothstep(.02, .3, ice) * (1. - ice * .75));
      float crack = smoothstep(.0, .05, abs(noise3(at * 240.) - .5)) * .5 + .5;
      vec3 white_ = mix(vec3(.55, .74, .86), vec3(.90, .955, .985), smoothstep(.35, .95, ice)) * mix(1., mix(.86, 1., crack), .55) * (.94 + .1 * n);
      s = mix(s, white_, pack * .94);
      c = mix(c, s, sea);
    }

    // ---- the light of the season: near the pole that is turned away from the sun it stays dark for months ----
    float noon = PI / 2. - abs(lat - uSun);
    float day = smoothstep(-.16, .42, noon);
    c *= mix(vec3(.42, .50, .68), vec3(1.), day);
    if (uKind == 2) {   // the globe: light from the upper left, a shimmer on the water, haze towards the edge
      vec2 d = (px - uMid) / uScale; vec3 nrm = vec3(d.x, -d.y, z), sunDir = normalize(vec3(-.42, .46, .78));
      float lit = dot(nrm, sunDir); c *= .50 + .58 * smoothstep(-.35, .85, lit);
      float spec = pow(max(dot(reflect(-sunDir, nrm), vec3(0., 0., 1.)), 0.), 22.);
      c += vec3(1., .93, .80) * spec * .20 * sea;
      float rim = pow(1. - z, 2.6); c = mix(c, vec3(.46, .70, 1.) * (.45 + .6 * smoothstep(-.4, .8, lit)), rim * .78);
      float edge = clamp(z * uScale / uDpr / 9., 0., 1.); c = mix(vec3(.40, .66, 1.) * .85, c, .4 + .6 * edge);
    }
    o = vec4(clamp(c, 0., 1.), 1.) * uLit;
  }`;

  // ---- pictures: a few places on the graphics chip; the month that is needed next is fetched ahead -------------------------
  const phone = () => APP.phone, SMALL = () => (phone() ? "-s" : ""), SHARP = () => (phone() ? "" : "-l"), SLOTS = 4;
  const files = new Map(), slots = [];
  let gl = null, P = null, setting = null, year = null, waiting = new Set(), shown = null, use = 0, lost = false;
  const blob = f => { if (!files.has(f)) files.set(f, fetch(`data/earth/${f}.webp`).then(r => { if (!r.ok) throw r.status; return r.blob(); }).catch(e => { files.delete(f); throw e; })); return files.get(f); };
  async function picture(f) {
    const b = await blob(f);
    if (window.createImageBitmap) try { return await createImageBitmap(b, { colorSpaceConversion: "none" }); } catch { /* older browser: below */ }
    const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); URL.revokeObjectURL(im.src); return im;
  }
  function fill(unit, t, im, grey) {
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = im;
    if (im.width > max) { src = document.createElement("canvas"); src.width = max; src.height = max / 2; src.getContext("2d").drawImage(im, 0, 0, max, max / 2); }
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGB8, grey ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    im.close?.();
  }
  const find = m => slots.filter(s => s.m === m).sort((a, b) => b.sharp - a.sharp)[0];
  let want = [];   // the months needed now or next, most urgent first
  function load(m, sharp = false) {
    const key = m + (sharp ? "+" : ""), g = gl;
    if (waiting.has(key) || slots.some(s => s.m === m && s.sharp >= sharp)) return;
    waiting.add(key);
    picture(String(m + 1).padStart(2, "0") + (sharp ? SHARP() : SMALL())).then(im => {
      waiting.delete(key);
      if (!gl || g !== gl || !want.includes(m) || (sharp && (playing || held))) { im.close?.(); return; }   // no longer needed
      const busy = shown ? [shown.a, shown.b] : [], free = slots.filter(s => !busy.includes(s)).sort((x, y) => (want.includes(x.m) - want.includes(y.m)) || x.used - y.used)[0];
      fill(6, free.tex, im); Object.assign(free, { m, sharp, used: ++use });
      if (!L.running) L.frame();
    }).catch(() => { waiting.delete(key); if (L.on && !find(m)) { play(false); window.V10?.toast("The pictures of the Earth could not be loaded. Check your connection."); } });
  }

  // ---- time: 0 = the middle of January, 11 = the middle of December; then it goes on with January ---------------------------
  let t = new Date().getMonth(), goal = null, playing = false, held = false, left = Infinity, lit = 0, restT = 0;
  const wrap = x => ((x % N) + N) % N, month = () => Math.round(t) % N;
  function need() {
    const a = Math.floor(t) % N, f = t - Math.floor(t), b = (a + 1) % N;
    want = playing ? [a, b, (a + 2) % N] : f > .001 ? [a, b] : [a];
    if (goal != null && !playing) want.push(wrap(Math.round(goal)));
    want.forEach(m => load(m));
    return find(a) && (f <= .001 || find(b)) ? { a: find(a), b: find(b) || find(a), f, t } : null;
  }
  function step(dt) {
    if (lit < 1) lit = LIVING.calm ? 1 : Math.min(1, lit + dt / 900);
    if (playing) {
      if (find(Math.floor(t) % N) && find((Math.floor(t) + 1) % N)) {   // otherwise the next month is still on its way
        const d = Math.min(dt / MS, left); left -= d; t = wrap(t + d);
        if (left <= 1e-6) { t = Math.round(t) % N; play(false); }
      }
    } else if (goal != null) {
      const d = goal - t;
      if (Math.abs(d) < .004) { t = wrap(goal); goal = null; } else t += LIVING.calm ? d : d * (1 - Math.exp(-dt / 90));
      t = Math.min(11.499, Math.max(-.499, t)); if (t < 0) t += N;
    }
  }
  function draw(v, dt) {
    if (!gl || !P) return;
    step(dt);
    const now = need(); if (now) shown = now;
    bar.set(t >= 11.5 ? t - N : t); told();
    if (!shown) return;
    const { p, U } = P;
    shown.a.used = ++use; shown.b.used = ++use;
    gl.viewport(0, 0, v.w, v.h); gl.useProgram(p); LIVING.place(gl, U, v);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shown.a.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shown.b.tex);
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1); gl.uniform1i(U.uSea, 2); gl.uniform1i(U.uCoast, 3); gl.uniform1i(U.uIce, 4);
    gl.uniform1f(U.uF, shown.f); gl.uniform1f(U.uT, shown.t); gl.uniform1f(U.uLit, lit);
    gl.uniform1f(U.uSun, 23.44 * Math.sin((15 + shown.t * 30.44 - 80) / 365.25 * 2 * Math.PI) * Math.PI / 180);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!playing && goal == null && lit >= 1 && now) { if (L.running) L.run(false); rest(v); }
  }
  // once everything stands still, the sharp picture of the month, if you are close enough to see the difference
  function rest(v) {
    clearTimeout(restT);
    const s = find(month()); if (!s || s.sharp || held || v.scale * 2 * Math.PI < (phone() ? 2048 : 4096) * 1.05) return;
    restT = setTimeout(() => { if (L.on && !playing && goal == null) { want = [month()]; load(month(), true); } }, 250);
  }
  function play(yes, months = Infinity) {
    if (yes) { if (goal != null) t = wrap(goal); goal = null; left = months; }
    playing = yes; bar.playing(yes);
    if (!yes && t % 1) { goal = Math.ceil(t - .15); if (goal > 11) { goal = null; t = 0; } }   // stops at the next whole month
    if (L.on) L.run(true);
  }
  const bar = LIVING.slider({
    min: -.5, max: 11.5, step: .01, value: t, cls: "earth-bar", label: "Month", play: "Play through the year", ends: ["Jan", "Dec"],
    text: x => LONG[wrap(Math.round(x))],
    input: x => { if (playing) { playing = false; bar.playing(false); } if (t > 11.5) t = 11.499; held = true; goal = Math.max(0, Math.min(11, x)); L.run(true); },
    toggle: () => play(!playing),
  });
  const inp = bar.querySelector("input"), settle = () => { if (!held) return; held = false; goal = Math.round(goal ?? t); L.run(true); };
  inp.addEventListener("change", settle);
  inp.addEventListener("keydown", ev => {   // the arrow keys go from month to month
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (!d) return;
    ev.preventDefault(); if (playing) { playing = false; bar.playing(false); }
    const to = Math.round(goal ?? t) + d; if (to < 0 || to > 11) { t = wrap(to); goal = null; } else goal = to; L.run(true);
  });

  function setup(sea, coast, ice) {
    gl = L.cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    P = LIVING.program(gl, VERT, FRAG); if (!P) { gl = null; return false; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    slots.length = 0; for (let i = 0; i < SLOTS; i++) slots.push({ tex: gl.createTexture(), m: -1, sharp: false, used: 0 });
    waiting = new Set(); shown = null;
    fill(2, gl.createTexture(), sea); fill(3, gl.createTexture(), coast, true);
    // the twelve pictures of the ice lie below each other
    const w = ice.width, h = ice.height / N, c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, w, h, N);
    for (let m = 0; m < N; m++) {
      g.drawImage(ice, 0, -m * h); const d = g.getImageData(0, 0, w, h).data, one = new Uint8Array(w * h);
      for (let i = 0; i < one.length; i++) one[i] = d[i * 4];
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, m, w, h, 1, gl.RED, gl.UNSIGNED_BYTE, one);
    }
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, x);
    return true;
  }
  function start() {
    setting ||= Promise.all([picture("sea" + SMALL()), picture("coast" + (phone() ? "-s" : "")), picture("ice"), fetch("data/earth/year.json").then(r => r.json())]).then(([s, c, i, y]) => {
      year = y; if (!setup(s, c, i)) { document.body.classList.add("no-earth"); return; }
      header();
    });
    setting.then(() => { if (L.on && gl) L.run(true); }).catch(() => { setting = null; if (L.on) window.V10?.toast("The pictures of the Earth could not be loaded. Check your connection."); });
  }

  // ---- the box: what to look for this month, and how snow and ice come and go -------------------------------------------------
  let said = -1;
  function told() {
    const el = document.querySelector(".earth-now"); if (!el) return;
    if (said !== month() || !el.firstChild) { said = month(); el.innerHTML = `<b>${LONG[said]}</b>${LOOK[said][0]} <button type="button" data-earth="go">Show me</button>`; }
    const d = document.querySelector(".earth-dot"); if (d) { const x = (8 + wrap(t + .5) / N * 234).toFixed(1); d.setAttribute("transform", `translate(${x} 0)`); }
  }
  function chart() {
    if (!year) return "";
    const X = m => 8 + (m + .5) / N * 234, H = 46, max = 40, top = 6;
    const area = (s, cls) => { const p = [[-1, s[11]], ...s.map((v, i) => [i, v]), [12, s[0]]].map(([i, v]) => [X(i), top + H - v / max * H]);
      return `<path class="${cls}" d="${d3.area().curve(d3.curveMonotoneX).x(q => q[0]).y0(top + H).y1(q => q[1])(p)}"/>`; };
    return `<svg class="earth-year" viewBox="0 0 250 68" role="img" aria-label="Over the year: snow in the north is most in January and least in August, ice on the Arctic sea is most in March and least in September">
      <defs><clipPath id="earth-clip"><rect x="8" y="0" width="234" height="60" rx="3"/></clipPath></defs><g clip-path="url(#earth-clip)">${area(year.snow, "e-snow")}${area(year.ice, "e-ice")}</g>
      <g class="earth-dot"><path d="M0 2V54"/><circle cy="54" r="3.5"/></g>${LONG.map((m, i) => `<text x="${X(i)}" y="67">${m[0]}</text>`).join("")}</svg>
      <ul class="earth-key"><li><i class="e-snow"></i>Snow in the north</li><li><i class="e-ice"></i>Arctic sea ice</li></ul>`;
  }
  const header = () => { const el = document.querySelector(".earth-box"); if (el) { el.innerHTML = `<p class="earth-now" aria-live="off"></p>${chart()}`; said = -1; told(); } };
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.("[data-earth]")) return;
    const m = month(), [, ll, k] = LOOK[m]; play(false); if (goal != null) goal = m >= Math.floor(t) ? m : goal; APP.flyTo(ll, APP.globe ? Math.max(1, k) : k);
  });

  MODES.push({
    id: "earth", noRows: true, start: true, quiet: true, noNames: true, label: "Breathing Earth", title: "The planet through one year",
    legend: [{ key: "l", label: "Land", color: "#26361c" }], classify: c => (c ? "l" : null),
    value: c => { const k = c.climate, v = k?.temp?.[month()]; return v == null ? null : `${Math.round(v)} °C on average in ${LONG[month()]} (${k.city})`; },
    keyRows: [{ key: "s", label: "Snow and ice", color: "#f2f7fb", n: 3 }, { key: "g", label: "Green", color: "#3f5d23", n: 2 }, { key: "d", label: "Dry", color: "#c9a56b", n: 1 }],
    get header() { setTimeout(() => { header(); }); return `<div class="earth-box"><p class="earth-now"></p>${chart()}</div>`; },
    note: "One picture per month, put together from many satellite passes so that there are no clouds. In between, the map works out how one month turns into the next. Close to the pole that is turned away from the sun it gets dark: there the sun doesn't rise for weeks. The colours are a little lighter than in the original, and the blue of the sea shows how deep it is.",
  });
  if (window.MAP_INFO) MAP_INFO.earth = { what: "The Earth from space in every month of 2004, with the ice on the polar seas.", src: "NASA Earth Observatory, Blue Marble Next Generation (Reto Stöckli); sea ice: NOAA OISST v2.1", url: "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/", ed: "Monthly pictures of 2004", taken: "2026-12-27" };
  if (window.V10?.ALIAS) for (const w of ["breathing earth", "seasons", "blue marble", "satellite", "space", "earth", "snow", "sea ice", "ice", "living earth"]) V10.ALIAS[w] ||= "earth";

  const L = LIVING.layer({
    id: "earth", dark: true, under: true, bar, draw,
    show() {
      t = new Date().getMonth(); goal = null; lit = 0; held = false; said = -1; document.body.classList.remove("no-earth");
      if (gl) L.run(true); else start();
      playing = !LIVING.calm; left = N; bar.playing(playing);   // one whole year, then it rests at the month we have now
    },
    hide() { clearTimeout(restT); playing = false; bar.playing(false); goal = null; },
  });
  // phones may take the graphics memory away while the app is in the background
  L.cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; P = null; shown = null; setting = null; slots.length = 0; });
  L.cv.addEventListener("webglcontextrestored", () => { if (L.on) start(); });
  window.EARTH = { set(x) { playing = false; bar.playing(false); goal = null; lit = 1; t = x; L.run(true); }, get t() { return t; }, get ready() { return !!shown && shown.t === t; }, get sharp() { return !!shown?.a.sharp; } };
})();
