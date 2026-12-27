/* v0.17: Wind and currents. Thousands of glowing threads flow with the usual wind of a month, or with the currents of the sea.
   Every thread is a real path: it starts somewhere on the screen and follows the wind (or the water) from there. The paths are
   worked out here once per thread and handed to the graphics chip, which lets a light run along each of them. So nothing is
   smeared when the map moves: the threads sit on the Earth and follow every drag, zoom and turn. A thread lives a few seconds,
   then a new one starts somewhere else.
   Data: data/wind/w01.bin ... w12.bin (wind) and c01.bin ... c12.bin (sea), made by scripts/build_wind.py. */
window.WIND = (() => {
  const RAD = Math.PI / 180, calm = LIVING.calm, esc = s => Card.esc(s);
  const KINDS = {
    air: { file: "w", w: 512, h: 256, max: 20, third: v => (v + 127) / 254 * 20 },   // third plane: usual wind speed, m/s
    sea: { file: "c", w: 720, h: 360, max: 2.5, third: v => v / 127 * 17 + 15 },      // third plane: temperature of the water, °C
  };
  const KEEP = "atlas.wind";
  let kind = "air", month = window.MONTH ?? new Date().getMonth(), playing = 0;
  try { if (localStorage.getItem(KEEP) === "sea") kind = "sea"; } catch { /* private mode */ }

  // ---- the data: one small packed file per month and kind ----------------------------------------------------------------
  // planes of whole numbers from -127 to 127, each row as steps from its left neighbour; speeds are stored as square roots,
  // so that weak winds and currents keep their direction
  const files = new Map();
  function get(k, m) {
    const key = k + m;
    if (!files.has(key)) files.set(key, (async () => {
      const K = KINDS[k], n = K.w * K.h, r = await fetch(`data/wind/${K.file}${String(m + 1).padStart(2, "0")}.bin`);
      if (!r.ok) throw new Error(r.status);
      const q = new Int8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()), f = new Float32Array(n * 4);
      for (let p = 0; p < 3; p++) for (let y = 0, i = 0; y < K.h; y++) for (let x = 0, v = 0; x < K.w; x++, i++) {
        v = (v + q[p * n + i]) << 24 >> 24;
        f[i * 4 + p] = p < 2 ? Math.sign(v) * (v / 127) ** 2 * K.max : K.third(v);
      }
      for (let i = 0; i < n; i++) f[i * 4 + 3] = Math.hypot(f[i * 4], f[i * 4 + 1]);
      return { k, m, w: K.w, h: K.h, f };
    })().catch(e => { files.delete(key); throw e; }));
    return files.get(key);
  }
  // wind or current at a place: east, north (m/s), third plane, speed
  const out = [0, 0, 0, 0];
  function at(F, lon, lat) {
    const x = ((lon + 180) / 360 % 1 + 1) % 1 * F.w - .5, y = Math.max(0, Math.min(F.h - 1.001, (90 - lat) / 180 * F.h - .5));
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, a = (x0 + F.w) % F.w, b = (x0 + 1) % F.w;
    const i = (y0 * F.w + a) * 4, j = (y0 * F.w + b) * 4, k = i + F.w * 4, l = j + F.w * 4, f = F.f;
    const wi = (1 - fx) * (1 - fy), wj = fx * (1 - fy), wk = (1 - fx) * fy, wl = fx * fy;
    for (let p = 0; p < 4; p++) out[p] = f[i + p] * wi + f[j + p] * wj + f[k + p] * wk + f[l + p] * wl;
    return out;
  }

  // ---- drawing -----------------------------------------------------------------------------------------------------------
  // colours of the ground (dark, so the threads stand out) and of the threads; the same steps are in the legend (css/wind.css)
  const RAMPS = `
  vec3 ramp(vec3 c[6], float x) { x = clamp(x, 0., 1.) * 5.; int i = int(min(floor(x), 4.)); return mix(c[i], c[i + 1], smoothstep(0., 1., x - float(i))); }
  const vec3 AIR[6] = vec3[6](vec3(.33, .47, .80), vec3(.36, .72, .92), vec3(.55, .93, .86), vec3(.98, .92, .66), vec3(1., .68, .35), vec3(1., .40, .42));
  const vec3 SEA[6] = vec3[6](vec3(.42, .50, 1.), vec3(.30, .74, 1.), vec3(.36, .93, .80), vec3(.99, .86, .46), vec3(1., .57, .28), vec3(1., .33, .30));
  // the ground stays in blue and green where the threads are pale, and turns plum where it is stormy or red where the water is hot
  const vec3 AIRG[6] = vec3[6](vec3(.020, .040, .095), vec3(.018, .072, .165), vec3(.014, .125, .215), vec3(.030, .180, .235), vec3(.150, .130, .250), vec3(.300, .085, .210));
  const vec3 SEAG[6] = vec3[6](vec3(.045, .060, .230), vec3(.016, .115, .270), vec3(.012, .170, .235), vec3(.070, .100, .200), vec3(.175, .068, .150), vec3(.315, .058, .092));
  vec3 tint(bool sea, float x) { return sea ? ramp(SEA, x) : ramp(AIR, x); }
  float heat(bool sea, vec2 v) { return sea ? (v.x + 1.) / 31. : (v.x - 1.5) / 10.5; }`;   // v.x = third plane
  const GROUND = `#version 300 es
  precision highp float; precision highp sampler2D;
  ${LIVING.GLSL}
  ${RAMPS}
  uniform sampler2D now, next; uniform float fade, lit; uniform bool sea; out vec4 o;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec4 soft(sampler2D t, vec2 uv) {   // smooth enlargement, so no squares show when zoomed in
    vec2 s = vec2(textureSize(t, 0)), q = uv * s - .5, i = floor(q), f = q - i, a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, 0.) + g1.x * textureLod(t, vec2(h1.x, h0.y), 0.)) + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), 0.) + g1.x * textureLod(t, h1, 0.));
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); float lon, lat, z;
    vec2 m = px / uSize - vec2(.5, .42); vec3 bg = mix(vec3(.030, .060, .125), vec3(.014, .028, .066), smoothstep(0., .5, dot(m, m) * 2.));
    if (!where(px, lon, lat, z)) {
      if (uKind == 2) {   // the air around the globe, and stars
        vec2 d = px - uMid; float h = (length(d) - uScale) / uDpr, a = .60 * exp(-h / 5.) + .22 * exp(-h / 30.);
        vec2 c = floor(px / (3. * uDpr)), q = (fract(px / (3. * uDpr)) - .5) * 3.; float n = hash(c);
        bg += vec3(.30, .62, 1.) * a * lit + vec3(.85, .9, 1.) * step(.9955, n) * smoothstep(1.1, .2, length(q)) * (.2 + .5 * hash(c + 7.)) * smoothstep(6., 40., h);
      }
      o = vec4(bg, 1.); return;
    }
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    vec4 v = soft(now, uv); if (fade > 0.) v = mix(v, soft(next, uv), fade);
    float x = heat(sea, v.zw);
    vec3 col = sea ? ramp(SEAG, x) * (.50 + 1.15 * smoothstep(0., .7, v.w)) : ramp(AIRG, x);   // strong currents glow
    col = mix(vec3(.022, .046, .100), col, lit);
    if (uKind == 2) { float r = pow(1. - z, 3.); col = col * (.45 + .55 * smoothstep(0., .5, z)) + vec3(.22, .48, .95) * r * .55 * lit; }
    col += (hash(px) - .5) / 255.;   // no visible steps in the dark
    o = vec4(col, 1.);
  }`;
  // One thread = a ribbon of JOINTS points that slides along its path. PTS points per path, two paths in every row of the picture "paths".
  const PTS = 40, JOINTS = 18, TAIL = 20, ACROSS = 2;
  const THREAD = `#version 300 es
  precision highp float; precision highp sampler2D;
  uniform vec2 uSize, uMid, uTurn; uniform float uScale, uDpr, time, shift, wide; uniform int uKind; uniform bool sea, still;
  uniform sampler2D paths;
  in vec4 life;   // born, how long it runs, when it has to be gone, number of points
  out vec4 col; out float side;
  const float PI = 3.14159265359;
  ${RAMPS}
  vec4 point(float s) { int i = int(s), r = gl_InstanceID / ${ACROSS}, c = (gl_InstanceID % ${ACROSS}) * ${PTS}; int l = int(life.w) - 1;
    return mix(texelFetch(paths, ivec2(c + min(i, l), r), 0), texelFetch(paths, ivec2(c + min(i + 1, l), r), 0), fract(s)); }
  vec3 onScreen(vec2 q) {   // longitude and latitude -> pixels; z = how far in front (globe)
    if (uKind == 2) { float l = q.x - uTurn.x, c = cos(q.y), sp = sin(uTurn.y), cp = cos(uTurn.y);
      return vec3(uMid + uScale * vec2(c * sin(l), -(cp * sin(q.y) - sp * c * cos(l))), sp * sin(q.y) + cp * c * cos(l)); }
    if (uKind == 1) return vec3(uMid + uScale * vec2(q.x, -log(tan(PI / 4. + q.y / 2.))), 1.);
    const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
    float t = asin(M * sin(q.y)), a = t * t, b = a * a * a;
    return vec3(uMid + uScale * vec2(q.x * cos(t) / (M * (A1 + 3. * A2 * a + b * (7. * A3 + 9. * A4 * a))), -t * (A1 + A2 * a + b * (A3 + A4 * a))), 1.);
  }
  void main() {
    int j = gl_VertexID / 2; float along = float(j) / float(${JOINTS} - 1), end = life.w - 1., age = time - life.x;
    float head = still ? end * .8 : age / life.y * (end + float(${TAIL}));
    float way = head - float(${TAIL}) * (1. - along), s = clamp(way, 0., end);
    vec4 p = point(s); vec3 a = onScreen(point(max(0., s - .4)).xy), b = onScreen(point(min(end, s + .4)).xy), m = onScreen(p.xy);
    vec2 d = b.xy - a.xy; float len = length(d); d = len > 1e-4 ? d / len : vec2(1., 0.);
    float x = heat(sea, vec2(p.z, p.w)), strong = sea ? smoothstep(.03, .7, p.w) : smoothstep(1., 11., p.z);
    float light = pow(along, 1.6) * smoothstep(0., .4, age) * smoothstep(0., .45, life.z - time);
    light *= mix(.34, 1., strong) * (uKind == 2 ? smoothstep(.02, .40, m.z) : 1.);
    if (life.w < 3. || age < 0. || time > life.z || along == 1.) light = 0.;   // the last joint is the soft tip
    float w = (wide * mix(.75, 1.45, strong) * mix(.45, 1., along)) * uDpr * step(0., way) * step(way, end);   // not started or already over: no width
    side = gl_VertexID % 2 == 0 ? -1. : 1.;
    vec2 q = m.xy + vec2(shift, 0.) + vec2(-d.y, d.x) * side * w + d * (along == 1. ? w * .9 : 0.);
    col = vec4(mix(tint(sea, x), vec3(1.), .30 * pow(along, 5.)), light);
    gl_Position = life.w < 3. ? vec4(2., 2., 2., 1.) : vec4(q.x / uSize.x * 2. - 1., 1. - q.y / uSize.y * 2., 0., 1.);
  }`;
  const GLOW = `#version 300 es
  precision highp float; in vec4 col; in float side; out vec4 o;
  void main() { float d = abs(side), core = smoothstep(.55, .12, d), halo = (1. - d) * (1. - d) * .30; o = vec4(col.rgb * (core + halo) * col.a, 1.); }`;

  let gl = null, ground, thread, tex = [], paths, buf, vaoG, vaoT, shown = null, coming = null, fade = 0, lit = 0;
  let N = 0, max = 0, P, life, info, time = 0, turn = 0, first = true, wanted = 0;
  function setup() {
    gl = layer.cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) return false;
    ground = LIVING.program(gl, `#version 300 es
      void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`, GROUND);
    thread = LIVING.program(gl, THREAD, GLOW);
    if (!ground || !thread) { gl = null; return false; }
    tex = [gl.createTexture(), gl.createTexture()]; paths = gl.createTexture(); buf = gl.createBuffer(); vaoG = gl.createVertexArray(); vaoT = gl.createVertexArray();
    shown = coming = null; fade = 0; N = max = 0;
    return true;
  }
  function field(t, F) {   // half floats, because every phone can enlarge those smoothly
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, F.w, F.h, 0, gl.RGBA, gl.FLOAT, F.f);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  }
  function room(n) {   // memory for n threads
    n = Math.ceil(n / ACROSS) * ACROSS; if (n <= max) return;
    max = n; P = new Float32Array(max * PTS * 4); life = new Float32Array(max * 4); info = new Float32Array(max * 3);   // info: middle of the path, scale it was made for
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, paths);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PTS * ACROSS, max / ACROSS, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindVertexArray(vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, life.byteLength, gl.DYNAMIC_DRAW);
    const l = gl.getAttribLocation(thread.p, "life"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, 1);
    gl.bindVertexArray(null); first = true;
  }

  // ---- the threads -------------------------------------------------------------------------------------------------------
  // a place on the screen where a thread may start; on the flat map only one copy of the world, the others show the same threads
  function somewhere(v) {
    const m = 30 * v.dpr, x = -m + Math.random() * (Math.min(v.w, v.worldW || v.w) + 2 * m), y = -m + Math.random() * (v.h + 2 * m);
    if (v.globe) { const X = v.x + (Math.random() * 2 - 1) * Math.min(v.scale, v.w * .55 + m), Y = v.y + (Math.random() * 2 - 1) * Math.min(v.scale, v.h * .55 + m); return Math.hypot(X - v.x, Y - v.y) < v.scale * .995 ? APP.projection.invert([X / v.dpr, Y / v.dpr]) : null; }
    const p = APP.invert(x / v.dpr, y / v.dpr);
    return p && Math.abs(p[1]) < 84 && Math.abs(p[0]) <= 180 ? p : null;
  }
  // follow the wind from there. The step is chosen so that the same wind moves at the same speed on the screen at every zoom.
  function grow(i, v, F, age) {
    let p = null, s;
    for (let n = 0; n < 12; n++) {
      const q = somewhere(v); if (!q) continue;
      s = at(F, q[0], q[1])[3];
      if (F.k === "sea" ? s > .012 && Math.random() < .24 + s * 2 : Math.random() < .35 + s / 9) { p = q; break; }   // more threads where more moves
    }
    const run = 3.4 + Math.random() * 2.6, o = i * PTS * 4;
    life[i * 4 + 3] = 0; life[i * 4] = time; life[i * 4 + 1] = run; life[i * 4 + 2] = time + .4 + Math.random() * .8;   // nothing found: try again soon
    if (!p) return;
    let [lon, lat] = p, n = 0, close = 0;
    const px = v.dpr / v.scale / RAD, dt = run / PTS, w = F.k === "sea" ? s => 96 * Math.pow(s, .62) : s => 11.5 * Math.pow(s, .82);   // screen pixels per second
    for (; n < PTS; n++) {
      if (Math.abs(lat) > 86 || (v.kind === 0 && Math.abs(lon) > 180)) break;
      let a = [...at(F, lon, lat)]; s = a[3];
      if (F.k === "sea" ? s < .008 : s < .05) break;
      const k = o + n * 4; P[k] = lon * RAD; P[k + 1] = lat * RAD; P[k + 2] = a[2]; P[k + 3] = s;
      if (n % 2) {   // where winds meet, the air rises (and water sinks): threads end there instead of piling up into one bright line
        const d = .8, c = Math.max(.1, Math.cos(lat * RAD)), e = at(F, lon + d, lat)[0] - at(F, lon - d, lat)[0], q = at(F, lon, lat + d)[1] - at(F, lon, lat - d)[1];
        close += (e / c + q) / (2 * d) * 2 * w(s) * dt * px / Math.max(s, F.k === "sea" ? .03 : .3); if (close < (F.k === "sea" ? -2 : -1.1)) break;
      }
      const go = (a, f) => { const c = Math.cos(lat * RAD), d = w(a[3]) * dt * px / Math.max(a[3], 1e-4) * (v.kind === 1 ? c : 1) * f; return [lon + a[0] * d / Math.max(.08, c), lat + a[1] * d]; };
      const h = go(a, .5); a = at(F, h[0], h[1]); if (F.k === "sea" && a[3] < .004) { n++; break; }
      const e = go(a, 1); [lon, lat] = e;
    }
    if (n < 5) return;
    const m = o + (n >> 1) * 4; info[i * 3] = P[m] / RAD; info[i * 3 + 1] = P[m + 1] / RAD; info[i * 3 + 2] = v.scale;
    const far = run * (n + TAIL) / (PTS + TAIL);   // short paths take less time
    life[i * 4] = time - far * age; life[i * 4 + 1] = far; life[i * 4 + 2] = life[i * 4] + far; life[i * 4 + 3] = n;
  }
  function inView(i, v) {
    if (life[i * 4 + 3] === 0) return true;
    const r = info[i * 3 + 2] / v.scale; if (r > 1.7 || r < .6) return false;
    const q = v.at([info[i * 3], info[i * 3 + 1]]); if (!q) return false;
    const m = 90 * v.dpr; if (q[1] < -m || q[1] > v.h + m) return false;
    return v.globe ? q[0] > -m && q[0] < v.w + m : v.copies.some(c => q[0] + c > -m && q[0] + c < v.w + m);
  }
  function care(v, F) {
    // as many threads as the visible part of the world has room for
    const area = v.globe ? Math.min(Math.PI * v.scale ** 2, v.w * v.h) : Math.min(v.w, v.worldW) * Math.min(v.h, v.scale * (v.kind ? 5.4 : 2.63)), css = area / v.dpr ** 2;
    const want = Math.round(Math.max(500, Math.min(APP.phone ? 3000 : 7000, css / (APP.phone ? 105 : 150))) * (calm ? .75 : 1));
    room(Math.max(want, max)); if (want > N) for (let i = N; i < want; i++) life[i * 4 + 2] = 0;
    N = want;
    // the ones that are gone start again; those that left the screen, or were made for another zoom, fade out
    let budget = first ? N : 420, from = -1; const upTo = i => { if (from >= 0) { send(from, i); from = -1; } };
    for (let i = 0; i < N; i += ACROSS) {
      let new_ = false;
      for (let j = i; j < Math.min(N, i + ACROSS); j++) if (life[j * 4 + 2] <= time && budget > 0) { grow(j, v, F, first ? Math.random() * .8 : wanted > 0 ? Math.random() * .3 : 0); budget--; new_ = true; }
      if (new_) { if (from < 0) from = i; } else upTo(i);
    }
    upTo(N);
    if (budget <= 0) wanted = 4; else wanted--;
    if (!first) { const n = Math.ceil(N / 8); for (let c = 0; c < n; c++) { turn = (turn + 1) % N; if (life[turn * 4 + 2] > time + .3 && !inView(turn, v)) life[turn * 4 + 2] = time + .3; } }
    first = false;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, life, 0, N * 4);
  }
  function send(a, b) {
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, paths);
    b = Math.min(max, Math.ceil(b / ACROSS) * ACROSS);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a / ACROSS, PTS * ACROSS, (b - a) / ACROSS, gl.RGBA, gl.FLOAT, P, a * PTS * 4);
  }
  // another month or the other kind: all threads fade out within a second, not at the same moment
  const renew = quick => { if (life) for (let i = 0; i < N; i++) life[i * 4 + 2] = Math.min(life[i * 4 + 2], time + (quick ? .3 : .3 + Math.random() * .9)); };

  function draw(v, dt) {
    if (!gl || gl.isContextLost()) { labels(v); return; }
    if (!shown) { gl.viewport(0, 0, v.w, v.h); gl.clearColor(.022, .046, .100, 1); gl.clear(gl.COLOR_BUFFER_BIT); labels(v); return; }
    time += dt / 1000; lit = calm ? 1 : Math.min(1, lit + dt / 900);
    if (coming) { fade = calm ? 1 : Math.min(1, fade + dt / 700); if (fade >= 1) { shown = coming; coming = null; fade = 0; tex.reverse(); } }
    const F = coming || shown, sea = F.k === "sea";
    gl.viewport(0, 0, v.w, v.h); gl.disable(gl.BLEND);
    gl.useProgram(ground.p); LIVING.place(gl, ground.U, v); const G = ground.U;
    gl.uniform1i(G.now, 0); gl.uniform1i(G.next, 1); gl.uniform1f(G.fade, fade); gl.uniform1f(G.lit, lit * lit * (3 - 2 * lit)); gl.uniform1i(G.sea, sea ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]);
    gl.bindVertexArray(vaoG); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (calm) { const k = [v.scale, v.x, v.y, v.lon, v.lat, F.k, F.m].join(); if (k !== calmKey) { calmKey = k; clearTimeout(calmTimer); calmTimer = setTimeout(() => { first = true; if (life) life.fill(0); drawThreads = true; layer.frame(); }, 180); drawThreads = false; } }
    if (!calm || drawThreads) {
      if (!calm || first) care(v, F);
      if (N) {
        gl.useProgram(thread.p); LIVING.place(gl, thread.U, v); const T = thread.U;
        gl.uniform1i(T.paths, 2); gl.uniform1f(T.time, time); gl.uniform1i(T.sea, sea ? 1 : 0); gl.uniform1i(T.still, calm ? 1 : 0); gl.uniform1f(T.wide, sea ? 1.75 : 1.6);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, paths);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);   // light on light, never brighter than white
        gl.bindVertexArray(vaoT);
        for (const c of v.copies) { gl.uniform1f(T.shift, c); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, JOINTS * 2, N); }
      }
    }
    gl.bindVertexArray(null);
    labels(v);
  }
  let calmKey = "", calmTimer = 0, drawThreads = false;

  // ---- names of the great winds and currents -----------------------------------------------------------------------------
  // [name, lon, lat, from this zoom on, months (1-12, all if left out), a sentence for the info box]
  const JJA = [6, 7, 8, 9], DJF = [11, 12, 1, 2, 3];
  const NAMES = {
    air: [
      ["Northeast trade winds", -40, 16, 1, null, "Steady winds that carried sailing ships from Europe to the Caribbean."],
      ["Southeast trade winds", -10, -17, 1, null, "They blow towards the Equator all year round."],
      ["Northeast trade winds", -145, 15, 1, null, "Hawaii's north-east coasts get their rain from them, the other side stays sunny."],
      ["Southeast trade winds", -115, -14, 1, null, "They push warm water across the Pacific. When they weaken, El Niño can begin."],
      ["Roaring Forties", 75, -45, 1, null, "Strong west winds with almost no land in their way. Sailors used them as a fast road to Australia."],
      ["Furious Fifties", -120, -54, 1.6, null, "Stronger still than the Roaring Forties."],
      ["Westerlies", -35, 47, 1, null, "They bring Europe its changeable weather, and make flights from America faster than flights to it."],
      ["Westerlies", 175, 42, 1.4, null, "They carry storms from Japan to North America, strongest in winter."],
      ["Southwest monsoon", 64, 13, 1, JJA, "Wet sea wind that brings India most of its rain for the year."],
      ["Northeast monsoon", 66, 14, 1, DJF, "Dry wind from the land: the sunny travel season in India and Sri Lanka's west."],
      ["Winter monsoon", 113, 14, 1.4, [11, 12, 1, 2], "Cool wind from China and Siberia. It brings rain to Vietnam's central coast and the east of Malaysia."],
      ["Harmattan", 3, 16, 1.8, [11, 12, 1, 2, 3], "Dry, dusty wind from the Sahara."],
      ["Meltemi", 25.4, 38, 3.5, [6, 7, 8, 9], "Strong summer north wind that keeps the Greek islands cool and can stop the ferries."],
      ["Shamal", 50, 28, 3, [6, 7], "Hot north-west wind that raises dust storms around the Gulf."],
      ["Cape Doctor", 17, -35, 3, [10, 11, 12, 1, 2, 3], "Summer south-east wind of Cape Town. It is said to blow the bad air away."],
      ["Somali Jet", 52, 7, 2.2, JJA, "One of the strongest steady winds on Earth, close to the ground along Somalia."],
      ["Doldrums", -28, 5, 1.8, null, "Calm zone near the Equator where sailing ships could be stuck for weeks."],
    ],
    sea: [
      ["Gulf Stream", -64, 40, 1, null, "Carries warm water from Florida across the Atlantic, more than all the rivers on Earth together."],
      ["North Atlantic Drift", -26, 52, 1.4, null, "The far end of the Gulf Stream. It helps to keep western Europe's winters mild."],
      ["Kuroshio", 146, 34, 1, null, "Japan's Gulf Stream, named “black tide” after its deep blue water."],
      ["Humboldt Current", -80, -22, 1, null, "Cold water along Chile and Peru: cool foggy coasts, penguins and a sea full of fish."],
      ["California Current", -127, 34, 1.5, null, "Cold water from the north, the reason for San Francisco's summer fog."],
      ["Canary Current", -20, 25, 1.6, null, "Cool water along Morocco and the Canary Islands."],
      ["Benguela Current", 9, -25, 1.4, null, "Cold water along Namibia. The desert behind it gets fog instead of rain."],
      ["Agulhas Current", 33, -34, 1.2, null, "One of the fastest currents on Earth. South of Africa it turns around and flows back."],
      ["Antarctic Circumpolar Current", 90, -50, 1, null, "The largest current of all. It flows around the whole Earth because no land stops it."],
      ["Brazil Current", -40, -27, 1.8, null, "Warm water along Brazil's beaches."],
      ["Falkland Current", -57, -45, 1.8, null, "Cold water from the south that meets the Brazil Current off Argentina."],
      ["East Australian Current", 156, -31, 1.4, null, "Warm water down the coast to Sydney, known from “Finding Nemo”."],
      ["Leeuwin Current", 111, -27, 2, null, "Warm water along Western Australia, strongest in the southern autumn and winter."],
      ["Labrador Current", -52, 54, 1.8, null, "Cold water that carries icebergs south, once into the path of the Titanic."],
      ["Equatorial Current", -140, -3, 1, null, "Pushed west by the trade winds."],
      ["Equatorial Current", -22, -3, 1.8, null, "Pushed west by the trade winds."],
      ["Somali Current", 53, 8, 1.5, JJA, "Turns around with the monsoon: north in summer, south in winter."],
      ["Mozambique Channel", 41, -18, 2.4, null, "Big slow eddies drift south between Africa and Madagascar."],
      ["Norwegian Current", 6, 66, 2, null, "Keeps Norway's harbours free of ice far beyond the Arctic Circle."],
    ],
  };
  const text = document.createElement("canvas"), g = text.getContext("2d");
  text.id = "wind-names"; text.className = "living-view"; text.hidden = true; text.setAttribute("aria-hidden", "true");
  document.getElementById("map").after(text);
  let boxes = [], textKey = "";
  function labels(v) {
    const dpr = Math.min(3, devicePixelRatio || 1), W = Math.round(v.W * dpr), H = Math.round(v.H * dpr), key = [W, H, v.x, v.y, v.scale, v.lon, v.lat, v.kind, kind, month].join();
    if (key === textKey) return; textKey = key;
    if (text.width !== W || text.height !== H) { text.width = W; text.height = H; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, v.W, v.H); boxes = [];
    // how large the world is on the screen decides which names fit, not only the zoom
    const big = v.scale / v.dpr / 215, phone = v.W < 700, small = v.W < 1100, size = phone ? 12 : 13.5;
    g.font = `italic 500 ${size}px Georgia, "Times New Roman", serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    if ("letterSpacing" in g) g.letterSpacing = ".4px";
    for (const n of NAMES[kind]) {
      if (big < n[3] * (small ? .62 : 1) || (n[4] && !n[4].includes(month + 1))) continue;
      const p = v.at([n[1], n[2]]); if (!p) continue;
      const near = v.globe ? Math.max(0, Math.min(1, (1.25 - d3.geoDistance([n[1], n[2]], [v.lon, v.lat])) * 4)) : 1; if (!near) continue;
      const w = n[0].length > 18 ? n[0].split(/ (?=[^ ]+$)/) : [n[0]], wide = Math.max(...w.map(t => g.measureText(t).width)) / 2 + 5, high = w.length * size * .6 + 4;
      for (const c of v.copies) {
        const x = (p[0] + c) / v.dpr, y = p[1] / v.dpr;
        if (x < -wide || x > v.W + wide || y < -20 || y > v.H + 20 || boxes.some(b => Math.abs(b.x - x) < b.w + wide && Math.abs(b.y - y) < b.h + high)) continue;
        boxes.push({ x, y, w: wide, h: high, n });
        g.globalAlpha = near;
        w.forEach((t, i) => { const Y = y + (i - (w.length - 1) / 2) * size * 1.18;
          g.strokeStyle = "rgba(4,9,22,.38)"; g.lineWidth = 6; g.strokeText(t, x, Y); g.strokeStyle = "rgba(4,9,22,.72)"; g.lineWidth = 2.6; g.strokeText(t, x, Y); g.fillStyle = "#f6f1e4"; g.fillText(t, x, Y); });
      }
    }
    g.globalAlpha = 1;
  }

  // ---- what blows or flows here? (pointer on computers, a tap on phones) --------------------------------------------------
  const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  const dir = (u, n) => COMPASS[Math.round(((Math.atan2(u, n) / RAD + 360) % 360) / 45) % 8];
  // the wind in words, for the usual speed of a whole month (Beaufort's steps)
  const force = s => (s < 1.6 ? "hardly any wind" : s < 3.4 ? "light breeze" : s < 5.5 ? "gentle breeze" : s < 8 ? "fresh wind" : s < 10.8 ? "strong wind" : "very strong wind");
  function hover(ll, c) {
    const F = shown && (coming || shown); if (!ll || !F) return c ? null : "";
    const [u, n, t, s] = at(F, ll[0], ll[1]), when = MONTHS[month]; let what = "";
    if (F.k === "air") {
      const steady = s / Math.max(t, .1);   // 1 = always from the same side
      what = `<b>${Math.round(t * 3.6)} km/h</b>, ${force(t)}<br>${steady < .3 ? "from changing directions" : `${steady > .8 ? "almost always" : "mostly"} from the ${dir(-u, -n)}`}`;
    } else if (!c) {
      if (s < .004) return "";
      what = `${s < .05 ? "Hardly any current" : `<b>${(s * 3.6).toFixed(1)} km/h</b> towards the ${dir(u, n)}`}<br>Water about ${Math.round(t)} °C`;
    }
    const q = APP.project(ll), l = q && !c && boxes.find(b => Math.abs(b.x - q[0]) < b.w + 14 && Math.abs(b.y - q[1]) < b.h + 14);
    const name = c ? c.name : l ? l.n[0] : F.k === "air" ? "Wind at sea" : "Ocean current";
    return `<strong>${esc(name)}</strong> <span class="tt-value">${when}</span>${what ? `<br><span class="wind-tip">${what}</span>` : ""}${l ? `<span class="tt-note">${esc(l.n[5])}</span>` : ""}`;
  }

  // ---- the month, the play button, wind or sea -----------------------------------------------------------------------------
  const M3 = MONTHS.map(m => m.slice(0, 3));
  const bar = LIVING.slider({ min: 0, max: 11, value: month, label: "Month", play: "Play through the year", text: v => M3[v], ends: ["Jan", "Dec"], cls: "wind-bar",
    input: v => { stop(); set(v); }, toggle: () => (playing ? stop() : play()) });
  const pick = document.createElement("div"); pick.className = "wind-pick"; pick.setAttribute("role", "group"); pick.setAttribute("aria-label", "Show");
  pick.innerHTML = `<button type="button" data-wind="air">Wind</button><button type="button" data-wind="sea">Ocean currents</button>`;
  bar.prepend(pick);
  pick.addEventListener("click", ev => { const k = ev.target.closest("[data-wind]")?.dataset.wind; if (k && k !== kind) { kind = k; try { localStorage.setItem(KEEP, k); } catch { /* private mode */ } dress(); want(); APP.paint(); } });
  function dress() {   // buttons, and the sea hides under solid land
    pick.querySelectorAll("button").forEach(b => { const on = b.dataset.wind === kind; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    document.getElementById("world").classList.toggle("wind-sea", kind === "sea");
  }
  function set(m) {
    month = m; window.MONTH = m; const s = document.querySelector("#month-wrap select"); if (s) s.value = m;   // the other month maps follow
    bar.set(m); want();
  }
  function stop() { clearInterval(playing); playing = 0; bar.playing(false); }
  function play() {
    const step = () => { if (coming || loading) return; set((month + 1) % 12); get(kind, (month + 1) % 12).catch(() => {}); };
    playing = setInterval(step, 2300); bar.playing(true); step();
  }
  // bring the wanted month to the screen; if the wish changes while it loads or fades, the newest one follows
  let loading = false;
  function want() {
    if (loading || !layer.on) return;
    const k = kind, m = month, cur = coming || shown;
    if (cur?.k === k && cur.m === m) { layer.frame(); return; }
    loading = true;
    get(k, m).then(F => {
      loading = false;
      if (!layer.on || !gl) return;
      if (k !== kind || m !== month) { want(); return; }
      if (!shown) { shown = F; field(tex[0], F); first = true; }
      else if (shown.k !== k || calm) { shown = F; coming = null; fade = 0; field(tex[0], F); lit = calm ? 1 : .25; renew(true); }
      else { if (coming) { shown = coming; tex.reverse(); } coming = F; fade = 0; field(tex[1], F); renew(false); }
      textKey = ""; layer.frame();
      if (calm && coming) layer.frame();
    }).catch(() => { loading = false; stop(); if (layer.on) window.V10?.toast(window.DecompressionStream ? "The wind could not be loaded. Check your connection." : "This map needs a newer browser."); });
  }

  const layer = LIVING.layer({
    id: "wind", dark: true, under: true, bar, draw,
    show() {
      if (!gl && !setup()) window.V10?.toast("This browser can't draw the moving threads.");
      month = window.MONTH ?? month; bar.set(month); text.hidden = false; textKey = ""; lit = 0; first = true; dress(); want();
      if (!calm) layer.run(true);
    },
    hide() { stop(); text.hidden = true; document.getElementById("world").classList.remove("wind-sea"); },
    away() { text.classList.add("away"); }, back() { text.classList.remove("away"); first = true; textKey = ""; },
  });
  // phones may take the graphics memory away while the app is in the background
  layer.cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; shown = coming = null; });
  layer.cv.addEventListener("webglcontextrestored", () => { if (setup() && layer.on) { lit = 0; first = true; want(); } });

  MODES.push({
    id: "wind", noRows: true, quiet: true, noNames: true, tapInfo: true, anywhere: true, start: true, label: "Wind and currents", filterable: false, showVisitedToggle: false,
    get title() { return kind === "air" ? "How the wind usually blows" : "How the sea usually flows"; },
    legend: [{ key: "l", label: "Land", color: "transparent" }], classify: c => (c ? "l" : null), value: () => null, hover,
    get keyRows() {   // the colour bar on phones
      return (kind === "air" ? [["Calm", "#5478cc"], ["15", "#5cb8eb"], ["25", "#8ceddb"], ["30", "#faeba8"], ["35", "#ffad59"], ["45 km/h", "#ff666b"]] : [["0°", "#6b80ff"], ["6°", "#4dbdff"], ["12°", "#5cedcc"], ["18°", "#fcdb75"], ["24°", "#ff9147"], ["30°", "#ff544d"]])
        .map(([label, color], i) => ({ key: "k" + i, label, color, n: 1 }));
    },
    get header() {
      return kind === "air"
        ? `<div class="wind-key air"><p class="wk-t">Usual wind speed, km/h</p><i></i><p><span>5</span><span>15</span><span>25</span><span>35</span><span>45</span></p></div>`
        : `<div class="wind-key sea"><p class="wk-t">Temperature of the water</p><i></i><p><span>0°</span><span>10°</span><span>20°</span><span>30°</span></p><p class="wk-n">Faster threads are stronger currents.</p></div>`;
    },
    get note() {
      return (kind === "air" ? "The average of 30 years for each month, 10 metres above the ground. On a single day the wind can be quite different, mostly in Europe and other places with changeable weather. Press play and watch the monsoon turn around between India and Africa."
        : "The average of 22 years for each month, at the surface. Colours show how warm the water is, so you can see warm currents reach far north and cold ones cool the coasts of Peru and Namibia. Tides and waves are not included.")
        + " The threads move at a speed you can follow, not at real speed. " + (matchMedia("(hover: none)").matches ? "Tap" : "Point at") + " any place for its numbers.";
    },
  });
  if (window.MAP_INFO) MAP_INFO.wind = { what: "The usual wind near the ground and the usual currents at the surface of the sea, for every month.",
    src: "Wind: ERA5 by ECMWF / Copernicus Climate Change Service (CC BY 4.0), averaged by WeatherBench 2. Currents and water temperature: HYCOM GOFS 3.1 reanalysis, US Naval Research Laboratory (free to use). Averages and simplification by us", url: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels", ed: "Wind 1990–2019, currents 1994–2015", taken: "2026-12-27" };
  if (window.V10?.ALIAS) for (const w of ["wind", "winds", "currents", "current", "ocean", "ocean currents", "sea currents", "gulf stream", "monsoon", "trade winds", "kitesurfing", "sailing", "water temperature", "sea temperature"]) V10.ALIAS[w] ||= "wind";
  return { layer, get kind() { return kind; }, get month() { return month; }, set, at: (lon, lat) => shown && [...at(coming || shown, lon, lat)], get count() { return N; } };
})();
