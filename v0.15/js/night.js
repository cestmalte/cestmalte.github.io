/* v0.15.6: the Night map (World map → Night): the Earth after dark, lit only by its cities.
   Three layers: the map's own shapes in midnight blue (css/v15.css), so coasts and borders stay sharp and tappable; above them
   this canvas with the lights of NASA's satellite picture, their glow, moonlight on the mountains and, on the globe, the air
   around the Earth; and the names of the big cities (js/names.js).
   The graphics chip works out for every pixel which place it shows, so the lights follow every drag, zoom and turn exactly.
   Data: data/night.webp, night-s.webp (scripts/build_night.py), relief.webp (the history map's). */
window.NIGHT = (() => {
  MODES.push({
    id: "night", noRows: true, label: "Night", title: "The Earth at night", start: true,
    legend: [{ key: "l", label: "Land", color: "var(--night-land)" }],
    header: `<div class="night-key"><i></i><p><span>Dark</span><span>Bright city</span></p></div>`,
    classify: c => (c ? "l" : null),
    value: c => c.subregion || c.region || null,
    note: "Where people live, seen from space after dark. Not every light is a city: oil and gas fields burn off gas, and fishing fleets light up the sea. Zoom in for city names, tap a country for its card.",
  });

  const VERT = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D lights, relief;
  uniform vec2 size, shift;      // canvas in pixels; middle of the projection in pixels
  uniform float scale, x0, worldW, dpr, lit;   // pixels per projection unit; left edge and width of the world in pixels
  uniform int kind;              // 0 Equal Earth, 1 Mercator, 2 globe
  uniform vec2 turn;             // globe: longitude and latitude in the middle
  out vec4 o;
  const float PI = 3.14159265359;

  // smooth enlargement: a cubic filter instead of straight steps, so lights stay round when you zoom in
  float cubic(sampler2D t, vec2 uv, float lod) {
    vec2 s = vec2(textureSize(t, 0)) / exp2(lod), q = uv * s - .5, i = floor(q), f = q - i;
    vec2 a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, lod).r + g1.x * textureLod(t, vec2(h1.x, h0.y), lod).r)
         + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), lod).r + g1.x * textureLod(t, h1, lod).r);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
    float lon, lat, face = 1.;
    vec4 air = vec4(0.);
    if (kind == 2) {
      vec2 d = (px - shift) / scale; d.y = -d.y;
      float q = dot(d, d), r = sqrt(q);
      if (q >= 1.) {   // around the globe: a thin blue shell of air, and stars
        float h = (r - 1.) * scale / dpr, a = .55 * exp(-h / 5.) + .20 * exp(-h / 26.);
        vec2 c = floor(px / (3. * dpr)), m = (fract(px / (3. * dpr)) - .5) * 3.;
        float n = hash(c), star = step(.9955, n) * smoothstep(1.1, .2, length(m)) * (.25 + .6 * hash(c + 7.)) * smoothstep(6., 40., h);
        o = vec4(vec3(.36, .60, 1.) * a + vec3(.85, .9, 1.) * star, max(a, star)) * lit;
        return;
      }
      float z = sqrt(1. - q), sp = sin(turn.y), cp = cos(turn.y);
      lat = asin(clamp(z * sp + d.y * cp, -1., 1.));
      lon = turn.x + atan(d.x, z * cp - d.y * sp);
      face = smoothstep(0., .45, z);   // lights fade towards the edge
      float rim = pow(1. - z, 3.) * .5;
      air = vec4(vec3(.30, .54, 1.) * rim, rim);
    } else {
      vec2 d = vec2(mod(px.x - x0, worldW) + x0 - shift.x, shift.y - px.y) / scale;
      if (kind == 1) { lon = d.x; lat = 2. * atan(exp(d.y)) - PI / 2.; }
      else {
        const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
        float l = d.y, l2, l6;
        for (int i = 0; i < 6; i++) { l2 = l * l; l6 = l2 * l2 * l2;
          l -= (l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)) - d.y) / (A1 + 3. * A2 * l2 + l6 * (7. * A3 + 9. * A4 * l2)); }
        l2 = l * l; l6 = l2 * l2 * l2;
        float s = sin(l) / M;
        if (abs(s) > 1.) { o = vec4(0.); return; }
        lat = asin(s);
        lon = M * d.x * (A1 + 3. * A2 * l2 + l6 * (7. * A3 + 9. * A4 * l2)) / cos(l);
      }
      if (abs(lon) > PI) { o = vec4(0.); return; }
    }
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    float across = kind == 1 ? scale / cos(lat) : scale;                          // pixels per radian here
    float per = float(textureSize(lights, 0).x) / (2. * PI * across);             // points of the picture per pixel
    float lod = max(0., log2(per));

    // moonlight: slopes facing north-west a little lighter, the others darker
    float rl = max(0., log2(float(textureSize(relief, 0).x) / (2. * PI * across)));
    float h = (cubic(relief, uv, rl) - .497) * 1.25, up = max(0., h - .04), down = max(0., -h - .04);
    vec4 col = vec4(vec3(.42, .58, .95) * up * .62, up * .62 + down * .85) * face;

    // the lights themselves, a close glow and a wide one (their size stays the same on the screen)
    float v = cubic(lights, uv, lod);
    float near = cubic(lights, uv, max(0., log2(per * 5. * dpr))), wide = cubic(lights, uv, max(0., log2(per * 22. * dpr)));
    // from far away many small lights share one pixel with the dark around them: brighten them, or the world looks unlit
    float far = 1. + .95 * lod; v = 1. - exp(-v * far * 1.25); near *= .6 + .75 * far; wide *= .6 + .85 * far;
    float on = clamp(lit * 2.2 - noise(uv * vec2(90., 45.)) * 1.2, 0., 1.) * face;   // cities switch on one after the other
    v *= on; near *= on; wide *= on;
    float core = pow(v, 1.15);
    vec3 L = vec3(1., .47, .16) * wide * .55 + vec3(1., .62, .25) * near * .65 + vec3(1., .80, .47) * core * 1.15 + vec3(.75, .85, 1.) * pow(v, 4.) * .55;
    L = 1. - exp(-L * 1.55);
    float a = max(L.r, max(L.g, L.b));
    col = vec4(L + col.rgb * (1. - a), a + col.a * (1. - a));
    o = vec4(air.rgb + col.rgb * (1. - air.a), air.a + col.a * (1. - air.a));
  }`;

  const cv = document.createElement("canvas");
  cv.id = "night-view"; cv.hidden = true; cv.setAttribute("aria-hidden", "true");
  document.getElementById("map").after(cv);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let on = false, gl = null, U = null, pics = null, lit = 0, timer = null, away = false;

  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  // the pictures are fetched the first time the map is opened
  const load = () => (pics ||= Promise.all([picture(`data/${APP.phone ? "night-s" : "night"}.webp`), picture("data/relief.webp")]).catch(e => { pics = null; throw e; }));

  function setup([lights, relief]) {
    gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return false;   // very old browser: the dark map with city names still works
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn("night map:", gl.getProgramInfoLog(pr)); gl = null; return false; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(["lights", "relief", "size", "shift", "scale", "x0", "worldW", "dpr", "lit", "kind", "turn"].map(n => [n, gl.getUniformLocation(pr, n)]));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    [lights, relief].forEach((im, i) => {
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = im;
      if (im.width > max) { src = document.createElement("canvas"); src.width = max; src.height = max / 2; src.getContext("2d").drawImage(im, 0, 0, max, max / 2); }
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    gl.uniform1i(U.lights, 0); gl.uniform1i(U.relief, 1);
    return true;
  }
  // phones may take the graphics memory away while the app is in the background
  cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; });
  cv.addEventListener("webglcontextrestored", () => { if (on) start(); });

  // one picture for the current position; called on every step of a drag, zoom or turn
  function frame() {
    if (!on || !gl || away) return;
    const box = cv.parentNode, W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!W || !H) return;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const pr = APP.projection, v = APP.view, globe = APP.globe, t = pr.translate(), k = v.k * dpr;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.size, w, h);
    gl.uniform2f(U.shift, t[0] * k + v.x * dpr, t[1] * k + v.y * dpr);
    gl.uniform1f(U.scale, pr.scale() * k);
    gl.uniform1f(U.x0, globe ? 0 : pr([-180, 0])[0] * k + v.x * dpr);
    gl.uniform1f(U.worldW, Math.max(1, v.worldW * k));
    gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.lit, lit);
    gl.uniform1i(U.kind, globe ? 2 : APP.projectionKind === "mercator" ? 1 : 0);
    const r = globe ? pr.rotate() : [0, 0];
    gl.uniform2f(U.turn, -r[0] * Math.PI / 180, -r[1] * Math.PI / 180);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // the cities switch on over a good second
  function light() {
    timer?.stop();
    if (calm) { lit = 1; frame(); return; }
    lit = 0; frame();
    timer = d3.timer(el => { lit = Math.min(1, el / 1300); frame(); if (lit >= 1) { timer.stop(); timer = null; } });
  }
  function start() {
    load().then(p => { if (!on || gl) { frame(); return; } if (setup(p)) light(); })
      .catch(() => { if (on) window.V10?.toast("The city lights could not be loaded. Check your connection."); });
  }
  function show(v) {
    if (v === on) return;
    on = v; cv.hidden = !v; away = false;
    window.THEME?.night(v);   // buttons and boxes go dark with the map; your own setting stays as it is
    if (!v) { timer?.stop(); timer = null; return; }
    if (gl) light(); else start();
  }

  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    APP.addLayer(() => {
      const night = APP.state.mode.id === "night";
      if (night !== on) show(night); else { if (away) { away = false; cv.classList.remove("away"); light(); } frame(); }
    });
  })();
  addEventListener("resize", () => frame());

  return {
    frame,
    // while the globe unrolls into the flat map the lights are out; they come on again when it is flat
    hide() { if (on) { away = true; cv.classList.add("away"); } },
    get on() { return on; },
  };
})();
