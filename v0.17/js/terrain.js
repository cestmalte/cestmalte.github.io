/* v0.16: the ground of the Landscape map, drawn by the graphics card. The world is a pile of paper sheets: every sheet is one
   step in height (or depth), its colour comes from the climate, and the light falls from the top left, so each sheet throws a
   shadow on the one below. Three pictures of the whole world (plain longitude/latitude) are all it needs, at any zoom:
   data/land/height = height and depth in steps, coast = share of land per pixel, life = colour of the climate.
   Built by scripts/build_landscape.py. Without WebGL 2 the map falls back to plain land and sea (class "no-terrain"). */
window.TERRAIN = (() => {
  const LAND = [0, 200, 500, 1000, 1500, 2200, 3000, 4000, 5000, 6200], SEA = [0, 200, 1000, 2000, 3000, 4000, 5000, 6500, 9000, 12000];   // metres where a new sheet starts
  const VERT = `#version 300 es
  in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uH, uC, uL; uniform vec2 uRes, uShift, uT; uniform float uCalm, uDpr, uS, uK, uRise, uNight, uWorld, uThick; uniform int uKind; uniform vec2 uRot;
  out vec4 o;
  const float PI = 3.14159265359;
  // screen point -> longitude, latitude in radians; z < 0 = beside the map
  vec3 inv(vec2 p) {
    if (uKind == 0) {
      vec2 q = vec2(p.x - uT.x, uT.y - p.y) / uS; float r2 = dot(q, q);
      if (r2 >= 1.) return vec3(0., 0., -1.);
      float z = sqrt(1. - r2), s = sin(uRot.y), c = cos(uRot.y);
      return vec3(uRot.x + atan(q.x, z * c - q.y * s), asin(clamp(z * s + q.y * c, -1., 1.)), 1.);
    }
    vec2 q = (p - uShift) / uK - uT; q.x = mod(q.x + uWorld * .5, uWorld) - uWorld * .5; q /= uS; q.y = -q.y;
    if (uKind == 1) return vec3(q.x, atan(sinh(q.y)), 1.);
    float l = q.y, l2, l6;   // Equal Earth, solved in five steps like d3 does
    for (int i = 0; i < 5; i++) { l2 = l * l; l6 = l2 * l2 * l2; l -= (l * (1.340264 - .081106 * l2 + l6 * (.000893 + .003796 * l2)) - q.y) / (1.340264 - .243318 * l2 + l6 * (.006251 + .034164 * l2)); }
    l2 = l * l; l6 = l2 * l2 * l2;
    float s = sin(l) / .8660254, lon = .8660254 * q.x * (1.340264 - .243318 * l2 + l6 * (.006251 + .034164 * l2)) / cos(l);
    if (abs(s) > 1.) return vec3(0., 0., -9.);
    return vec3(lon, asin(s), min(1., PI - abs(lon)));   // third number below 0: that far beside the outline
  }
  vec2 uvOf(vec3 g) { return vec2(g.x / (2. * PI) + .5, .5 - g.y / PI); }
  // soft reading between the pixels of a picture, so that the edges of the sheets are curves and not stairs
  float bicubic(sampler2D t, vec2 uv, int l) {
    vec2 n = vec2(textureSize(t, l)), x = uv * n - .5, i = floor(x), f = x - i, f2 = f * f, f3 = f2 * f; float L = float(l);
    vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
    return g0.y * (g0.x * textureLod(t, a, L).r + g1.x * textureLod(t, vec2(b.x, a.y), L).r) + g1.y * (g0.x * textureLod(t, vec2(a.x, b.y), L).r + g1.x * textureLod(t, b, L).r);
  }
  float cubic(sampler2D t, vec2 uv, float lod) {
    if (lod > 0.) { float l0 = floor(lod); return mix(bicubic(t, uv, int(l0)), bicubic(t, uv, int(l0) + 1), lod - l0); }
    return bicubic(t, uv, 0);
  }
  // the half: whole numbers in the picture would lie exactly on an edge, and flat ground would fray there
  float steps(float v) { return (v * 255. - 128.45) / 14.; }
  float height(float h, float c) { return c > .5 ? clamp(h, .001, uRise * 9.) : min(h, -.001); }
  float sheet(vec2 uv, float lod) { return height(steps(textureLod(uH, uv, lod).r), textureLod(uC, uv, lod).r); }
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  vec3 seaOf(float n) {   // n = 1 (shelf) ... 9 (trench)
    vec3 c = n < 1.5 ? vec3(.545, .755, .725) : n < 2.5 ? vec3(.372, .678, .690) : n < 3.5 ? vec3(.235, .557, .612) : n < 4.5 ? vec3(.165, .455, .541) : n < 5.5 ? vec3(.118, .370, .475) : n < 6.5 ? vec3(.086, .298, .412) : n < 7.5 ? vec3(.063, .231, .345) : vec3(.043, .165, .267);
    return c;
  }
  vec3 landOf(float n, vec3 life) {   // the higher the sheet, the paler the paper
    float w = clamp(n / 8., 0., 1.), white = smoothstep(.80, .93, min(life.r, min(life.g, life.b)));
    vec3 c = mix(life * (.93 + .05 * mod(n, 2.)), vec3(1., .955, .885), pow(w, .8) * .86);
    return mix(c, mix(vec3(.80, .89, .93), vec3(1.), clamp(n / 7., 0., 1.)), white);
  }
  vec3 paper(float n, vec3 life) { return n < -.5 ? seaOf(-n) : landOf(n, life); }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
    vec3 g = inv(p); vec2 L = normalize(vec2(-.62, -.78));
    float rim = uKind == 0 ? length(p - uT) - uS : -9.;
    if (rim > 1.) { o = vec4(0.); return; }
    vec3 e1 = inv(p + vec2(.5, 0.)), e2 = inv(p - vec2(.5, 0.)), e3 = inv(p + vec2(0., .5)), e4 = inv(p - vec2(0., .5));
    if (uKind == 2 && min(min(e1.z, e2.z), min(e3.z, e4.z)) < -8.) g.z = -9.;
    vec2 uv = uvOf(g), dx = uvOf(e1) - uvOf(e2), dy = uvOf(e3) - uvOf(e4);
    dx.x -= round(dx.x); dy.x -= round(dy.x);
    vec3 col;
    if (g.z < -8. && uKind == 2) col = seaOf(6.);
    else {
      vec2 sz = vec2(textureSize(uH, 0)), sc = vec2(textureSize(uC, 0));
      float d = max(length(dx * sz), length(dy * sz)) / uDpr, lod = max(0., log2(d) + uCalm), dc = max(length(dx * sc), length(dy * sc)) / uDpr, lodc = max(0., log2(dc) - .2);
      lodc = max(lodc, lod - 2.); float c = cubic(uC, uv, lodc), h = steps(cubic(uH, uv, lod));
      float off = uKind == 2 ? clamp(-g.z, 0., 1.) : 0.; if (off > 0.) { c = 0.; h = mix(min(h, -1.5), -5.5, smoothstep(.0, .3, off)); }   // beside the flat map the sea runs on and fades out
      vec3 life = textureLod(uL, uv, max(0., lod - 1.)).rgb;
      // sheet under this point, with a smooth edge towards the next one
      float tl = clamp(h, .001, uRise * 9.), ts = min(h, -.001);
      float fl = clamp(fwidth(tl), .0001, 1.), fs = clamp(fwidth(ts), .0001, 1.);
      float nl = floor(tl), ns = floor(ts);
      vec3 cl = mix(landOf(nl, life), landOf(nl + 1., life), clamp((fract(tl) - 1. + fl) / fl, 0., 1.));
      vec3 cs = mix(seaOf(-ns), seaOf(max(1., -ns - 1.)), clamp((fract(ts) - 1. + fs) / fs, 0., 1.));
      float fc = max(fwidth(c), .0001), onLand = clamp((c - .5) / fc + .5, 0., 1.);
      col = mix(cs, cl, onLand);
      float here = mix(floor(ts + fs * .5), floor(tl + fl * .5) + .6, onLand);
      // shadows: walk towards the light and see whether a higher sheet stands in the way
      vec2 u = dx * L.x + dy * L.y; float sh = 0., lit = 0.;
      for (int i = 1; i <= 7; i++) {
        float r = uThick * (float(i) - .35) * .62, t = sheet(uv + u * r, lod); float n = floor(t) + (t > 0. ? .6 : 0.);
        sh = max(sh, clamp((n - here) * uThick * 1.15 - r + .7, 0., 1.) * (1. - float(i) * .055));
      }
      float up = sheet(uv + u * 1.1, lod), un = floor(up) + (up > 0. ? .6 : 0.); lit = clamp(here - un, 0., 1.);
      float a = sheet(uv + u * 2.2, lod + .6), b = sheet(uv - u * 2.2, lod + .6), slope = clamp((a - b) * .55, -1., 1.);
      col *= 1. - sh * mix(.42, .36, onLand);
      col = mix(col, col * 1.12 + .035, lit * mix(.35, .8, onLand));
      col *= 1. - slope * .16;
    }
    // the grain of the paper moves with the map
    vec2 m = uKind == 0 ? p : (p - uShift) / uK * exp2(floor(log2(uK) + .001));
    col *= 1. + (noise(m * 1.9) + noise(m * .33) - 1.) * .035;
    if (uNight > .5) { float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, .82); col = pow(col, vec3(1.55, 1.45, 1.32)) * vec3(.74, .77, .84); }
    if (uKind == 0) {
      vec2 q = (p - uT) / uS; float r = length(q);
      col *= 1. - .34 * smoothstep(.62, 1., length(q - L * -.0 + vec2(.10, .12)) * r) ;
      col += vec3(.10, .12, .12) * smoothstep(.75, 0., length(q - L * .45)) * (uNight > .5 ? .25 : .45);
      float al = clamp(.5 - rim, 0., 1.); o = vec4(col * al, al); return;
    }
    o = vec4(col, 1.);
  }`;

  // The picture of heights knows 14 grades per sheet. On flat ground the edge of a sheet would follow the stairs between two grades, so
  // the picture is smoothed after loading: wide where neighbours are nearly the same, not at all on steep ground. Across, then down.
  const SMOOTH = `#version 300 es
  precision highp float; uniform sampler2D uS; uniform vec2 uStep; out vec4 o;
  void main() {
    vec2 n = vec2(textureSize(uS, 0)), uv = gl_FragCoord.xy / n; float m = textureLod(uS, uv, 0.).r, s = m, w = 1.;
    for (int i = -3; i <= 3; i++) if (i != 0) { float v = textureLod(uS, uv + float(i) * uStep / n, 0.).r, k = exp(-float(i * i) * .16) * (1. - smoothstep(1.2, 2.6, abs(v - m) * 255.)); s += v * k; w += k; }
    o = vec4(s / w, 0., 0., 1.);
  }`;

  const cv = document.createElement("canvas"); cv.id = "terrain"; cv.setAttribute("aria-hidden", "true"); cv.hidden = true;
  document.getElementById("map").before(cv);
  let gl = null, prog = null, prog2 = null, half = false, U = null, tex = [], ready = false, wait = null, failed = false, rise = 1;
  const night = () => document.documentElement.dataset.theme === "dark";
  const fail = () => { failed = true; cv.hidden = true; document.body.classList.add("no-terrain"); };

  function start() {
    gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    half = !!gl.getExtension("EXT_color_buffer_float");
    if (half) { prog2 = gl.createProgram(); gl.attachShader(prog2, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog2, sh(gl.FRAGMENT_SHADER, SMOOTH)); gl.bindAttribLocation(prog2, 0, "a"); gl.linkProgram(prog2); }
    prog = gl.createProgram(); gl.bindAttribLocation(prog, 0, "a");
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); const f = sh(gl.FRAGMENT_SHADER, FRAG); gl.attachShader(prog, f);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn("terrain:", gl.getShaderInfoLog(f) || gl.getProgramInfoLog(prog)); return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = 0; gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    U = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(prog, k))) });
    gl.uniform1i(U.uH, 0); gl.uniform1i(U.uC, 1); gl.uniform1i(U.uL, 2);
    return true;
  }
  const picture = url => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });
  function upload(im, grey) {
    const t = gl.createTexture(); t.w = im.width; t.h = im.height; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGB8, grey ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    wrap(true); return t;
  }
  function wrap(mips) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  const later = () => new Promise(ok => setTimeout(ok, 12));
  // Works in strips with pauses in between, so the map stays quick meanwhile. Gives back the smooth picture, or null where the graphics card can't.
  async function smooth(src) {
    if (!half || !gl.getProgramParameter(prog2, gl.LINK_STATUS)) return null;
    const w = src.w, h = src.h, rows = w > 5000 ? 512 : 1024, fb = gl.createFramebuffer(), S = gl.getUniformLocation(prog2, "uS"), P = gl.getUniformLocation(prog2, "uStep");
    const pass = w > 5000 ? [1.5, 4, 9] : [1, 2.5, 5], make = levels => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.R16F, w, h); wrap(false); t.w = w; t.h = h; return t; };
    gl.activeTexture(gl.TEXTURE3); const pair = [make(1), make(Math.floor(Math.log2(w)) + 1)]; let from = src;
    for (const step of pass) for (const down of [0, 1]) {
      const to = pair[down];   // across into the first, down into the second
      for (let y = 0; y < h; y += rows) {
        if (!prog2 || gl.isContextLost()) return null;
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, from); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
        const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        if (ok) { gl.useProgram(prog2); gl.uniform1i(S, 3); gl.uniform2f(P, down ? 0 : step, down ? step : 0); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, w, rows); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(prog); gl.viewport(0, 0, cv.width, cv.height);
        if (!ok) { pair.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(fb); return null; }
        await later();
      }
      from = to;
    }
    if (!prog2 || gl.isContextLost()) return null;
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, pair[1]); gl.generateMipmap(gl.TEXTURE_2D); wrap(true); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteTexture(pair[0]); gl.deleteFramebuffer(fb);
    return pair[1];
  }
  const put = (i, t) => { if (!t) return; if (tex[i] && tex[i] !== t) gl.deleteTexture(tex[i]); tex[i] = t; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  const news = () => document.dispatchEvent(new CustomEvent("atlas:terrain"));
  // heights and coast change together, once the heights are smooth
  async function finer(h, c) {
    const a = upload(h, true), b = c && upload(c, true), s = await smooth(a); if (!ready) return;
    if (s) gl.deleteTexture(a); put(0, s || a); put(1, b); news();
  }
  // the small pictures first; computers get the finer ones afterwards
  function load() {
    if (failed) return Promise.resolve(false);
    return wait ||= (async () => {
      try {
        if (!gl && !start()) { fail(); return false; }
        const [h, c, l] = await Promise.all(["height4k", "coast4k", "life"].map(n => picture(`data/land/${n}.webp`)));
        put(0, upload(h, true)); put(1, upload(c, true)); put(2, upload(l, false)); ready = true;
        const fine = !APP.phone && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192;
        finer(h).then(() => fine && ready && Promise.all(["height8k", "coast8k"].map(n => picture(`data/land/${n}.webp`))).then(p => ready && finer(...p))).catch(() => {});
        return true;
      } catch { wait = null; return false; }   // offline: tried again the next time the map opens
    })();
  }
  // phones take the graphics memory back when the app is in the background
  cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); ready = false; wait = null; tex = []; U = null; prog = prog2 = null; });
  cv.addEventListener("webglcontextrestored", () => { if (!start()) { fail(); return; } load().then(news); });

  // Slow graphics cards: when the screen can't keep up, the ground is drawn coarser while the map moves, and sharp again once it rests
  let coarse = 1, gaps = [], watching = false, rest = 0;
  function watch() {
    if (watching) return; watching = true;
    requestAnimationFrame(a => requestAnimationFrame(b => {
      watching = false; if (document.hidden || gaps.push(b - a) < 8) return;
      const mid = gaps.sort((x, y) => x - y)[4]; gaps = []; if (mid > 30 && coarse > .35) coarse *= .75;
    }));
  }
  function draw(W, H, sharp) {
    if (!ready || !W || !H) return false;
    clearTimeout(rest); if (!sharp) { watch(); if (coarse < 1) rest = setTimeout(() => { if (ready && !cv.hidden) draw(W, H, true); }, 260); }
    const dpr = Math.min(APP.phone ? 2 : 2.5, devicePixelRatio || 1) * (sharp ? 1 : coarse), w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    const p = APP.projection, v = APP.view, globe = APP.globe, r = p.rotate(), RAD = Math.PI / 180;
    gl.uniform1i(U.uKind, globe ? 0 : APP.projectionKind === "mercator" ? 1 : 2);
    gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uDpr, h / H); gl.uniform2f(U.uT, ...p.translate()); gl.uniform1f(U.uS, p.scale());
    gl.uniform2f(U.uShift, v.x, v.y); gl.uniform1f(U.uK, v.k); gl.uniform1f(U.uWorld, v.worldW || 1); gl.uniform2f(U.uRot, -r[0] * RAD, -r[1] * RAD);
    gl.uniform1f(U.uRise, rise); gl.uniform1f(U.uCalm, Math.max(-.2, .55 - .28 * Math.log2(Math.max(1, APP.k * p.scale() / (globe ? 380 : 230)))));   // far away the sheets are cut with a calmer hand
    gl.uniform1f(U.uNight, night() ? 1 : 0);
    gl.uniform1f(U.uThick, Math.min(4.6, 1.5 + .75 * Math.log2(Math.max(1, APP.k * p.scale() / (globe ? 380 : 230)))));   // the closer you are, the thicker the paper
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
  // height in metres <-> step; the colours of the sheets for the key and the cross-sections
  const metres = (t, T = t < 0 ? SEA : LAND) => { const a = Math.abs(t), i = Math.min(8, Math.floor(a)); return Math.sign(t) * (T[i] + (T[i + 1] - T[i]) * (a - i)); };
  const stepOf = m => { const T = m < 0 ? SEA : LAND, a = Math.abs(m); let i = 0; while (i < 8 && a >= T[i + 1]) i++; return Math.sign(m) * (i + (a - T[i]) / (T[i + 1] - T[i])); };
  return { load, draw, metres, stepOf, LAND, SEA, cv, get ready() { return ready; }, get failed() { return failed; }, set rise(v) { rise = v; }, get rise() { return rise; } };
})();
