/* v0.15.6: the Night map (World map → Night): the Earth after dark, lit only by its cities.
   Three layers: the map's own shapes in midnight blue (css/v15.css), so coasts and borders stay sharp and tappable; above them
   this canvas with the lights of NASA's satellite picture, their glow, moonlight on the mountains and, on the globe, the air
   around the Earth; and the names of the big cities (js/names.js).
   The graphics chip works out for every pixel which place it shows, so the lights follow every drag, zoom and turn exactly.
   v0.16: where the sun and the moon stand straight above the Earth right now, and which half has daylight (worked out below).
   A slider shows the lights of any year from 2012 to 2023; the years fade into one another.
   Data: data/night/<year>.webp, <year>-s.webp (scripts/build_night.py), relief.webp (the history map's). */
window.NIGHT = (() => {
  // ---- sun and moon ------------------------------------------------------------------------------------------------
  // The short formulas of the Astronomical Almanac (sun) and Meeus, "Astronomical Algorithms", ch. 47, main terms (moon).
  // Good to well under half a degree, which is less than the size of the signs on the map.
  const RAD = Math.PI / 180, norm = x => ((x % 360) + 540) % 360 - 180;
  function sky(ms = Date.now()) {
    const d = ms / 864e5 - 10957.5 + 70 / 86400, T = d / 36525, sin = x => Math.sin(x * RAD), cos = x => Math.cos(x * RAD);   // days since 2000, 12:00
    const g = 357.529 + .98560028 * d, sunL = 280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g), eps = 23.439 - 3.6e-7 * d;
    const L = 218.3164 + 481267.8812 * T, D = 297.8502 + 445267.1114 * T, M = 134.9634 + 477198.8675 * T, F = 93.2721 + 483202.0175 * T;
    const moonL = L + 6.289 * sin(M) + 1.274 * sin(2 * D - M) + .658 * sin(2 * D) + .214 * sin(2 * M) - .185 * sin(g) - .114 * sin(2 * F)
      + .059 * sin(2 * D - 2 * M) + .057 * sin(2 * D - g - M) + .053 * sin(2 * D + M) + .046 * sin(2 * D - g) - .041 * sin(g - M) - .035 * sin(D) - .03 * sin(g + M);
    const moonB = 5.128 * sin(F) + .281 * sin(M + F) + .278 * sin(M - F) + .173 * sin(2 * D - F) + .055 * sin(2 * D - M + F) + .046 * sin(2 * D - M - F) + .033 * sin(2 * D + F);
    const turned = 280.46062 + 360.98564737 * (ms / 864e5 - 10957.5);   // how far the Earth has turned
    const above = (l, b) => {   // place on the sky -> the place on Earth it stands straight above
      const x = cos(b) * cos(l), y = cos(b) * sin(l) * cos(eps) - sin(b) * sin(eps), z = cos(b) * sin(l) * sin(eps) + sin(b) * cos(eps);
      return [norm(Math.atan2(y, x) / RAD - turned), Math.asin(z) / RAD];
    };
    const age = ((moonL - sunL) % 360 + 360) % 360;   // 0 new moon, 90 first quarter, 180 full moon
    return { sun: above(sunL, 0), moon: above(moonL, moonB), age, lit: (1 - cos(moonB) * cos(age)) / 2 };
  }
  const phase = a => ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"][Math.round(a / 45) % 8];
  // the lit part as seen with north up: growing on the right, shrinking on the left
  function moonShape(a, r) {
    const k = Math.cos(a * RAD), right = a < 180, w = Math.abs(k) * r;
    return `M0 ${-r}A${r} ${r} 0 0 ${right ? 1 : 0} 0 ${r}A${w.toFixed(2)} ${r} 0 0 ${(k > 0) === right ? 0 : 1} 0 ${-r}Z`;
  }
  const SUN = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="s-ray" r="15"/><circle class="s-disc" r="8"/></svg>';
  const moonSvg = a => `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="m-dark" r="9"/><path class="m-lit" d="${moonShape(a, 9)}"/></svg>`;
  // the sun stays between the tropics and the moon within 29 degrees, so three oceans are enough
  const ocean = ([x, y]) => (x > 20 && x < (y < -8 ? 130 : 100) ? "the Indian Ocean" : x > (y < 8 ? -77 : y < 18 ? -86 : -100) && x <= 20 ? "the Atlantic" : "the Pacific");
  const over = ll => { const p = window.APP?.placeAt(ll); return p ? COUNTRIES[p.id]?.name || ocean(ll) : ocean(ll); };
  const skyHtml = () => {
    const s = now || sky();
    return `<button type="button" role="switch" aria-checked="${seen}" data-sky>Sun and moon</button>` + (seen ? `<ul><li>${SUN}<span><b>Sun</b> straight above ${Card.esc(over(s.sun))}</span></li>
      <li>${moonSvg(s.age)}<span><b>Moon</b> straight above ${Card.esc(over(s.moon))}<small>${phase(s.age)}, ${Math.round(s.lit * 100)}% lit</small></span></li></ul>` : "");
  };
  // one switch in the legend for both, and for the daylight; the choice stays on this device
  const SEEN = "atlas.night.sky";
  let seen = true;
  try { seen = localStorage.getItem(SEEN) !== "off"; } catch { /* no storage: they are shown */ }
  function fill() {
    const l = document.querySelector(".night-sky"); if (!l) return;
    const f = l.contains(document.activeElement); l.innerHTML = skyHtml();
    if (f) l.querySelector("button").focus({ preventScroll: true });
  }
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.("[data-sky]")) return;
    seen = !seen;
    try { seen ? localStorage.removeItem(SEEN) : localStorage.setItem(SEEN, "off"); } catch { /* only for now */ }
    fill(); frame();
  });
  let now = null;

  MODES.push({
    id: "night", noRows: true, label: "Night", title: "The Earth at night", start: true,
    legend: [{ key: "l", label: "Land", color: "var(--night-land)" }],
    get header() { return `<div class="night-key"><i></i><p><span>Dark</span><span>Bright city</span></p></div>${window.NIGHTSIGHTS?.button || ""}<div class="night-sky">${on ? skyHtml() : ""}</div>`; },
    classify: c => (c ? "l" : null),
    value: c => c.subregion || c.region || null,
    note: "Where people live, seen from space after dark. Not every light is a city: oil and gas fields burn off gas, and at sea you see fishing fleets with their bright lamps. Move the year at the edge of the map to see how the lights changed: India and China light up, while Syria, Venezuela and the east of Ukraine go dark. Two things to know: the satellite hardly sees blue light, so a town that changes to white LED lamps can look dimmer than it is, and the boats at sea are always those of 2012. Zoom in for city names, tap a country for its card. The sun and the moon stand over the places where they are right overhead at this moment. The lighter half of the map has daylight now; its city lights are shown all the same. You can switch off the sun, the moon and the daylight.",
  });

  const VERT = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D lights, next, relief;   // the lights of the year shown and of the year it is changing to
  uniform vec2 size, shift;      // canvas in pixels; middle of the projection in pixels
  uniform float scale, x0, worldW, dpr, lit, fade, full, daylight;   // pixels per projection unit; left edge and width of the world in pixels; how far the change to the next year is; width of the sharpest picture; 1 = the sun and moon are shown
  uniform int kind;              // 0 Equal Earth, 1 Mercator, 2 globe
  uniform vec3 sun;              // direction of the sun, seen from the middle of the Earth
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
  // brightness at this place, of the close surroundings and of the wide ones; px = pixels per radian
  vec3 glow(sampler2D t, vec2 uv, float px) {
    float per = float(textureSize(t, 0).x) / (2. * PI * px);   // points of the picture per pixel
    return vec3(cubic(t, uv, max(0., log2(per))), cubic(t, uv, max(0., log2(per * 5. * dpr))), cubic(t, uv, max(0., log2(per * 22. * dpr))));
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
    float lod = max(0., log2(full / (2. * PI * across)));                         // how far we are zoomed out

    // moonlight: slopes facing north-west a little lighter, the others darker
    float rl = max(0., log2(float(textureSize(relief, 0).x) / (2. * PI * across)));
    float h = (cubic(relief, uv, rl) - .497) * 1.25, up = max(0., h - .04), down = max(0., -h - .04);
    vec4 col = vec4(vec3(.42, .58, .95) * up * .62, up * .62 + down * .85) * face;

    // the lights themselves, a close glow and a wide one (their size stays the same on the screen)
    vec3 g = fade < 1. ? glow(lights, uv, across) : vec3(0.);
    if (fade > 0.) g = mix(g, glow(next, uv, across), fade);
    float v = g.x, near = g.y, wide = g.z;
    // from far away many small lights share one pixel with the dark around them: brighten them, or the world looks unlit
    float far = 1. + .95 * lod; v = 1. - exp(-v * far * 1.25); near *= .6 + .75 * far; wide *= .6 + .85 * far;
    float on = clamp(lit * 2.2 - noise(uv * vec2(90., 45.)) * 1.2, 0., 1.) * face;   // cities switch on one after the other
    v *= on; near *= on; wide *= on;
    float core = pow(v, 1.15);
    vec3 L = vec3(1., .47, .16) * wide * .55 + vec3(1., .62, .25) * near * .65 + vec3(1., .80, .47) * core * 1.15 + vec3(.75, .85, 1.) * pow(v, 4.) * .55;
    L = 1. - exp(-L * 1.55);
    // daylight: the half that faces the sun is a little lighter, with a soft line where day meets night and a glow below the sun
    float s = dot(vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)), sun);   // sine of the sun's height
    float day = smoothstep(-.10, .30, s), dusk = exp(-s * s * 900.);
    vec4 light = vec4(vec3(.36, .56, .92) * .17 * day + vec3(1., .60, .30) * .15 * dusk, .17 * day + .15 * dusk) + vec4(1., .78, .42, 1.) * .22 * pow(max(s, 0.), 60.);
    light *= lit * face * daylight;
    // Equal Earth leaves empty corners near the poles: the daylight fades out before it gets there
    if (kind == 0) light *= smoothstep(1.52, 1.25, abs(lat)) * mix(1., smoothstep(PI, PI - .5, abs(lon)), smoothstep(.35, .9, abs(lat)));
    col = vec4(col.rgb + light.rgb * (1. - col.a), col.a + light.a * (1. - col.a));
    L *= 1. - .25 * day * daylight;
    float a = max(L.r, max(L.g, L.b));
    col = vec4(L + col.rgb * (1. - a), a + col.a * (1. - a));
    o = vec4(air.rgb + col.rgb * (1. - air.a), air.a + col.a * (1. - air.a));
  }`;

  const cv = document.createElement("canvas");
  cv.id = "night-view"; cv.hidden = true; cv.setAttribute("aria-hidden", "true");
  document.getElementById("map").after(cv);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let on = false, minute = 0, gl = null, U = null, pics = null, lit = 0, timer = null, away = false;

  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  // the pictures are fetched the first time the map is opened
  const load = () => (pics ||= Promise.all([lightsOf(year, !APP.phone), picture("data/relief.webp")]).catch(e => { pics = null; throw e; }));

  // ---- the years ---------------------------------------------------------------------------------------------------
  // Two pictures are on the graphics chip: the one shown and the one it changes to. While the years run the small pictures do;
  // on computers the sharp one follows when you stop.
  const FIRST = 2012, LAST = 2023, files = new Map();
  let year = LAST, shown = "", slot = 0, tex = [], fade = 0, fading = null, busy = false, rest = 0, playing = 0, goal = LAST, wait = 0, bar = null;
  function lightsOf(y, sharp) {
    const f = `data/night/${y}${sharp ? "" : "-s"}.webp`;
    if (!files.has(f)) files.set(f, picture(f).then(im => { im.key = `${y}${sharp ? "" : "-s"}`; return im; }).catch(e => { files.delete(f); throw e; }));
    return files.get(f);
  }
  function upload(unit, t, im) {
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = im;
    if (im.width > max) { src = document.createElement("canvas"); src.width = max; src.height = max / 2; src.getContext("2d").drawImage(im, 0, 0, max, max / 2); }
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // change to the year asked for; if it moves on during the change, the newest wish follows right after
  function turnTo(sharp) {
    if (busy || !gl || !on) return;
    const y = year, had = shown === `${y}` || shown === `${y}-s`;
    if (shown === `${y}` || (had && !sharp)) { settle(); return; }
    busy = true;
    lightsOf(y, sharp).then(im => {
      if (!gl || !on) { busy = false; return; }
      if (y !== year) { busy = false; turnTo(false); return; }
      upload(1 - slot, tex[1 - slot], im);
      const ms = calm || away ? 0 : had ? 250 : playing ? 600 : 320;
      const done = () => { slot = 1 - slot; fade = 0; shown = im.key; busy = false; frame(); y === year ? settle() : turnTo(false); };
      fading?.stop(); fading = null;
      if (!ms) { done(); return; }
      fading = d3.timer(el => { fade = Math.min(1, el / ms); if (fade < 1) { frame(); return; } fading.stop(); fading = null; done(); });
    }).catch(() => { busy = false; if (on && !had) { stop(); window.V10?.toast("The lights of that year could not be loaded. Check your connection."); } });
  }
  function settle() { clearTimeout(rest); if (!APP.phone && !playing) rest = setTimeout(() => turnTo(true), 300); }
  function setYear(y) { year = y; clearTimeout(rest); sync(); turnTo(false); }

  const icon = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = icon("M8 5.5v13l10.5-6.5z"), PAUSE = icon("M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z");
  const all = () => { for (let y = FIRST; y <= LAST; y++) lightsOf(y, false).catch(() => {}); };   // so the next steps come at once
  function button() { const b = bar?.querySelector(".yb-play"); if (b) { b.innerHTML = playing ? PAUSE : PLAY; b.setAttribute("aria-label", playing ? "Pause" : "Play through the years"); } }
  function stop() { clearTimeout(wait); if (!playing) return; clearInterval(playing); playing = 0; button(); settle(); }
  function play(to = LAST) {
    if (playing) { stop(); return; }
    all(); goal = to;
    const step = () => {
      if (busy) return;   // the last year is still loading or fading
      if (year >= goal) { stop(); return; }
      setYear(year + 1);
    };
    playing = setInterval(step, 850); button();
    if (year >= goal) setYear(FIRST); else step();
  }
  // for the things to see (js/nightsights.js): show a year, or start at one and play to another once the flight there is over
  function run(from, to) {
    stop();
    if (!from) { if (to !== year) setYear(to); return; }
    all(); setYear(from); wait = setTimeout(() => { if (on) play(to); }, 1900);
  }
  function sync() { if (!bar) return; bar.querySelector("input").value = year; bar.querySelector(".yb-year").textContent = year; }
  function yearBar() {
    if (bar) return bar;
    bar = document.createElement("div"); bar.className = "year-bar year-slider night-years";
    bar.innerHTML = `<button type="button" class="yb-play" title="Play through the years" aria-label="Play through the years">${PLAY}</button>
      <div class="yb-mid"><output class="yb-year"></output><input type="range" min="${FIRST}" max="${LAST}" step="1" aria-label="Year of the city lights"><div class="yb-ends"><span>${FIRST}</span><span>${LAST}</span></div></div>`;
    document.querySelector(".map-wrap").appendChild(bar);
    bar.querySelector("input").addEventListener("input", ev => { stop(); all(); setYear(+ev.target.value); });
    bar.querySelector(".yb-play").onclick = () => play();
    return bar;
  }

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
    U = Object.fromEntries(["lights", "next", "fade", "full", "relief", "size", "shift", "scale", "x0", "worldW", "dpr", "lit", "kind", "turn", "sun", "daylight"].map(n => [n, gl.getUniformLocation(pr, n)]));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    tex = [gl.createTexture(), gl.createTexture()]; slot = 0; fade = 0; shown = lights.key; busy = false;
    upload(0, tex[0], lights); upload(2, gl.createTexture(), relief);
    gl.uniform1i(U.relief, 2); gl.uniform1f(U.full, APP.phone ? 4096 : 8192);
    return true;
  }
  // phones may take the graphics memory away while the app is in the background
  cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; fading?.stop(); fading = null; busy = false; });
  cv.addEventListener("webglcontextrestored", () => { if (on) start(); });

  // one picture for the current position; called on every step of a drag, zoom or turn
  function frame() {
    if (!on || away) return;
    signs();
    if (!gl) return;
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
    gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.lit, lit); gl.uniform1f(U.fade, fade);
    gl.uniform1i(U.lights, slot); gl.uniform1i(U.next, 1 - slot);
    gl.uniform1i(U.kind, globe ? 2 : APP.projectionKind === "mercator" ? 1 : 0);
    const r = globe ? pr.rotate() : [0, 0];
    gl.uniform2f(U.turn, -r[0] * Math.PI / 180, -r[1] * Math.PI / 180);
    const [sx, sy] = now.sun.map(x => x * RAD);
    gl.uniform3f(U.sun, Math.cos(sy) * Math.cos(sx), Math.cos(sy) * Math.sin(sx), Math.sin(sy)); gl.uniform1f(U.daylight, seen ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // the signs for sun and moon lie above the lights and keep their size; on the flat map also on the copies left and right
  const signBox = document.createElement("div"); signBox.id = "night-signs"; signBox.hidden = true; signBox.setAttribute("aria-hidden", "true");
  cv.after(signBox);
  function signs() {
    const pr = APP.projection, v = APP.view, W = cv.parentNode.clientWidth, r = APP.globe && pr.rotate();
    ["sun", "moon"].forEach((what, w) => [-1, 0, 1].forEach(i => {
      const el = signBox.children[w * 3 + i + 1];
      if (!seen || (i && !v.worldW)) { el.hidden = true; return; }
      const p = r && d3.geoDistance(now[what], [-r[0], -r[1]]) > 1.5 ? null : pr(now[what]), x = p && (p[0] + i * v.worldW) * v.k + v.x;
      el.hidden = !p || x < -60 || x > W + 60;
      if (!el.hidden) el.style.transform = `translate(${x.toFixed(1)}px, ${(p[1] * v.k + v.y).toFixed(1)}px)`;
    }));
  }
  function tick() {
    now = sky();
    signBox.innerHTML = ["sun", "moon"].flatMap(w => [0, 1, 2].map(() => `<div class="night-${w}" hidden>${w === "sun" ? SUN : moonSvg(now.age)}<b>${w === "sun" ? "Sun" : "Moon"}</b></div>`)).join("");
    fill();
    frame();
  }
  document.addEventListener("visibilitychange", () => { if (on && !document.hidden) tick(); });   // back after a while: they have moved on

  // the cities switch on over a good second
  function light() {
    timer?.stop();
    if (calm) { lit = 1; frame(); return; }
    lit = 0; frame();
    timer = d3.timer(el => { lit = Math.min(1, el / 1300); frame(); if (lit >= 1) { timer.stop(); timer = null; } });
  }
  function start() {
    load().then(p => { if (!on || gl) { frame(); return; } if (setup(p)) { light(); turnTo(!APP.phone); } })
      .catch(() => { if (on) window.V10?.toast("The city lights could not be loaded. Check your connection."); });
  }
  function show(v) {
    if (v === on) return;
    on = v; cv.hidden = signBox.hidden = !v; away = false; cv.classList.remove("away"); signBox.classList.remove("away");
    clearInterval(minute);
    if (v) { tick(); minute = setInterval(tick, 60000); }
    window.THEME?.night(v);   // buttons and boxes go dark with the map; your own setting stays as it is
    yearBar().hidden = !v;
    if (!v) { timer?.stop(); timer = null; stop(); clearTimeout(rest); year = LAST; sync(); return; }   // next time it starts with the newest year again
    document.body.classList.add("has-year-bar"); sync();
    if (gl) { light(); turnTo(!APP.phone); } else start();
  }

  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    APP.addLayer(() => {
      const night = APP.state.mode.id === "night";
      if (night !== on) show(night); else { if (away) { away = false; cv.classList.remove("away"); signBox.classList.remove("away"); light(); } frame(); }
    });
  })();
  addEventListener("resize", () => frame());

  return {
    frame, sky, run,
    // while the globe unrolls into the flat map the lights are out; they come on again when it is flat
    hide() { if (on) { away = true; cv.classList.add("away"); signBox.classList.add("away"); } },
    get on() { return on; }, get year() { return year; },
  };
})();
