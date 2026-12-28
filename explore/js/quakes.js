/* v0.17: Restless Earth (map id "quakes"), built on js/living.js.
   The planet without its water. The edges of the plates break open, starting in Iceland and running once around the world; then the
   years run from 1900 to today, and every earthquake of magnitude 6 or more flashes where it happened and leaves a dot behind.
   Volcanoes glow, and those that erupted lately throw sparks. When the years stand still, the strongest earthquakes keep pulsing.
   All drawn by the graphics chip in four layers: the ground (heights and depths of the Landscape map), edges, volcanoes, earthquakes.
   Data: data/quakes/ (scripts/build_quakes.py), data/land/height*.webp and coast*.webp. */
window.QUAKES = (() => {
  const FIRST = 1900, DAY = 864e5, T0 = Date.UTC(FIRST, 0, 1), RAD = Math.PI / 180, calm = LIVING.calm, esc = s => Card.esc(s);
  const dayOf = y => (Date.UTC(y, 0, 1) - T0) / DAY, yearOf = d => new Date(T0 + d * DAY).getUTCFullYear();
  const num = n => n.toLocaleString("en-GB");
  let LAST = 2026, END = dayOf(2027);
  let info = null, Q = null, P = null, state = "idle";   // Q earthquakes, P steps of the plate edges

  // ---- the map in the list of maps ---------------------------------------------------------------------------------------
  const statOf = c => info?.countries[c?.id];
  const key = () => `<div class="qk-key">
    <div class="qk-depth"><b>Earthquakes, by depth</b><i></i><p><span>near the surface</span><span>700 km down</span></p></div>
    <div class="qk-size"><b>Magnitude</b><p>${[6, 7, 8, 9].map(m => `<span><i style="--r:${(ember(m) * 2.3).toFixed(1)}px"></i>${m}</span>`).join("")}</p></div>
    <ul><li><i class="qk-line"></i>Edge of a plate</li><li><i class="qk-hot"></i>Volcano, erupted since 1900</li><li><i class="qk-cold"></i>Volcano, quiet for longer</li></ul></div>`;
  MODES.push({
    id: "quakes", noRows: true, noNames: true, filterable: false, showVisitedToggle: false, anywhere: true, label: "Restless Earth", title: "Big earthquakes, volcanoes and the edges of the plates",
    legend: [{ key: "l", label: "Land", color: "#2a2320" }],
    get header() { return key(); },
    classify: c => (c ? "l" : null),
    value: c => {
      const s = statOf(c); if (!info) return c.subregion || c.region || null;
      if (!s) return "No big earthquake since 1900, no volcano";
      return [s[0] ? `${num(s[0])} big earthquake${s[0] > 1 ? "s" : ""} since 1900, the strongest ${s[1][0].toFixed(1)} in ${s[1][1]}` : "No big earthquake since 1900", s[2] ? `${s[2]} volcano${s[2] > 1 ? "es" : ""}` : ""].filter(Boolean).join(" · ");
    },
    hover: ll => { const h = ll && hit(ll, 9); return h && !(h.edge && APP.placeAt(ll)) ? html(h) : null; },
    note: "Every earthquake of magnitude 6 or more since 1900, the edges of the Earth's plates and all volcanoes that erupted in the last 12,000 years. Press play and watch the earthquakes draw the edges by themselves. Where one plate dives under another, the dots turn from yellow to blue: the plate sinks up to 700 km deep. One step in magnitude means about 32 times the energy. The numbers for a country count earthquakes on its land or within 100 km of it. Before about 1950 many earthquakes of magnitude 6 were not recorded, so the map fills up faster in later years. It shows the past and is no forecast. Dates are in world time (UTC).",
  });
  if (window.MAP_INFO) MAP_INFO.quakes = { what: "Earthquakes of magnitude 6 or more, plate edges and volcanoes.",
    src: "Earthquakes: US Geological Survey (ComCat), collected by Live Atlas (CC BY 4.0). Volcanoes: Smithsonian Institution, Global Volcanism Program, collected by Live Atlas (CC BY 4.0). Plates: Peter Bird 2003, prepared by Hugo Ahlenius, Nordpil (ODC-By). Heights and depths: NOAA ETOPO1",
    url: "https://earthquake.usgs.gov/earthquakes/search/", ed: "Earthquakes from January 1900 to October 2026", taken: "2026-12-27" };
  if (window.V10?.ALIAS) for (const w of ["earthquake", "earthquakes", "quake", "volcano", "volcanoes", "volcanos", "tectonic", "tectonics", "plates", "plate tectonics", "ring of fire", "eruption", "eruptions", "magnitude", "seismic", "lava", "erdbeben", "vulkan"]) V10.ALIAS[w] = "quakes";

  // ---- sizes on the screen, the same numbers as in the shader ---------------------------------------------------------------
  const closeUp = v => v.zoom * (v.W < 700 ? .5 : 1);   // on phones the world is smaller, so the dots are too
  const ember = m => .8 + .85 * Math.pow(2.05, m - 6);

  // ---- shaders ---------------------------------------------------------------------------------------------------------------
  const HEAD = `#version 300 es
  precision highp float;`;
  // a place on Earth -> pixels; z below 0 = far side of the globe
  const TO = `
  uniform vec2 uSize, uMid, uTurn; uniform float uScale, uDpr, uShift, uZoom; uniform int uKind;
  const float RAD = 0.01745329252;
  vec3 to(vec2 ll) {
    float lon = ll.x * RAD, lat = ll.y * RAD;
    if (uKind == 2) {
      float l = lon - uTurn.x, c = cos(lat), sp = sin(uTurn.y), cp = cos(uTurn.y);
      return vec3(uMid + vec2(c * sin(l), -(cp * sin(lat) - sp * c * cos(l))) * uScale, sp * sin(lat) + cp * c * cos(l));
    }
    vec2 d;
    if (uKind == 1) d = vec2(lon, log(tan(.78539816 + clamp(lat, -1.52, 1.52) / 2.)));
    else {
      const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
      float t = asin(M * sin(lat)), t2 = t * t, t6 = t2 * t2 * t2;
      d = vec2(lon * cos(t) / (M * (A1 + 3. * A2 * t2 + t6 * (7. * A3 + 9. * A4 * t2))), t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)));
    }
    return vec3(uMid + vec2(d.x, -d.y) * uScale + vec2(uShift, 0.), 1.);
  }
  vec4 clip(vec2 px) { return vec4(px.x / uSize.x * 2. - 1., 1. - px.y / uSize.y * 2., 0., 1.); }
  vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; }
  const vec4 GONE = vec4(2., 2., 2., 1.);`;

  const GROUND_V = `${HEAD}
  void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
  const GROUND_F = `${HEAD}
  uniform sampler2D uH, uC; uniform float uLit; out vec4 o;
  ${LIVING.GLSL}
  float cubic(sampler2D t, vec2 uv, float lod) {   // smooth enlargement, as in js/night.js
    vec2 s = vec2(textureSize(t, 0)) / exp2(lod), q = uv * s - .5, i = floor(q), f = q - i, a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, lod).r + g1.x * textureLod(t, vec2(h1.x, h0.y), lod).r)
         + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), lod).r + g1.x * textureLod(t, h1, lod).r);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); float lon, lat, z;
    if (!where(px, lon, lat, z)) {
      o = vec4(0.);
      if (uKind == 2) {   // a thin warm shell around the globe, and stars
        float h = (length((px - uMid) / uScale) - 1.) * uScale / uDpr, a = .42 * exp(-h / 5.) + .16 * exp(-h / 30.);
        vec2 c = floor(px / (3. * uDpr)), m = (fract(px / (3. * uDpr)) - .5) * 3.; float n = hash(c);
        float star = step(.996, n) * smoothstep(1.1, .2, length(m)) * (.2 + .5 * hash(c + 7.)) * smoothstep(6., 40., h);
        o = vec4(vec3(1., .46, .24) * a + vec3(1., .93, .86) * star, max(a, star)) * uLit;
      }
      return;
    }
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI), s = vec2(textureSize(uH, 0));
    float across = uKind == 1 ? uScale / cos(lat) : uScale, lod = max(0., log2(s.x / (2. * PI * across)));
    float h = cubic(uH, uv, lod), land = smoothstep(.35, .65, cubic(uC, uv, max(0., log2(float(textureSize(uC, 0).x) / (2. * PI * across)))));
    // the sea floor is read a little coarser: the picture is packed, and its small squares would show
    float l = max(lod + .6, mix(2.1, .6, land)); vec2 e = exp2(l) / s; e.x /= max(.2, cos(lat));
    // light from the north-west; the slopes are drawn stronger than they are
    vec2 g = vec2(cubic(uH, uv + vec2(e.x, 0.), l) - cubic(uH, uv - vec2(e.x, 0.), l), cubic(uH, uv + vec2(0., e.y), l) - cubic(uH, uv - vec2(0., e.y), l));
    float slope = -(g.x + g.y) * mix(11., 7., land) / (1. + .35 * lod);
    slope = slope / (1. + abs(slope));
    float deep = clamp((h - .16) / .36, 0., 1.), high = clamp((h - .5) / .42, 0., 1.);
    vec3 sea = mix(vec3(.013, .022, .046), vec3(.108, .160, .230), pow(deep, 1.15)), ground = mix(vec3(.105, .088, .082), vec3(.330, .290, .270), high * high);
    vec3 c = mix(sea * (1. + slope * 1.5) + vec3(.045, .066, .098) * max(slope, 0.), ground * (1. + slope * .95), land);
    if (uKind == 2) { c *= .35 + .65 * smoothstep(0., .6, z); c += vec3(1., .42, .2) * pow(1. - z, 3.5) * .22; }
    o = vec4(c * mix(.55, 1., uLit), 1.);
  }`;

  const COPY_F = `${HEAD}
  uniform sampler2D uPic; out vec4 o; void main() { o = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); }`;

  const EDGE_V = `${HEAD}
  ${TO}
  in vec4 aLine; in vec2 aWay; in vec4 aKind;   // aKind: speed, kind, pair, diving side
  out vec2 vP; flat out float vLen, vWide, vFace; flat out vec2 vWay; flat out vec4 vKind;
  void main() {
    vec2 a = aLine.xy * 180., b = aLine.zw * 180.;
    if (b.x - a.x > 180.) b.x -= 360.; else if (a.x - b.x > 180.) b.x += 360.;
    vec3 p = to(a), q = to(b);
    if (min(p.z, q.z) < .02) { gl_Position = GONE; return; }
    vWide = uDpr * min(1.9, .72 + .28 * sqrt(uZoom));
    float pad = 9. * vWide, len = length(q.xy - p.xy); vec2 d = len > .001 ? (q.xy - p.xy) / len : vec2(1., 0.), c = corner();
    vP = vec2(c.x > 0. ? len + pad : -pad, c.y * pad); vLen = len; vWay = aWay * 65535.; vKind = aKind * 255.; vFace = smoothstep(.02, .4, min(p.z, q.z));
    gl_Position = clip(p.xy + d * vP.x + vec2(-d.y, d.x) * vP.y);
  }`;
  const EDGE_F = `${HEAD}
  in vec2 vP; flat in float vLen, vWide, vFace; flat in vec2 vWay; flat in vec4 vKind;
  uniform float uFront, uTime; out vec4 o;
  void main() {
    float t = clamp(vP.x / max(vLen, .001), 0., 1.), s = mix(vWay.x, vWay.y, t);
    if (s > uFront) discard;
    float d = length(vec2(vP.x - clamp(vP.x, 0., vLen), vP.y)) / vWide, fast = clamp(vKind.x / 90., 0., 1.);
    float flow = .5 + .5 * sin(s * .012 - uTime * 1.1 + 2.2 * sin(s * .0031 + uTime * .23)); flow = flow * flow * flow;
    float head = exp(-(uFront - s) / 260.);   // the tip of the crack is white-hot
    float core = smoothstep(1.35, .35, d), glow = exp(-d * d / 9.) * .30 + exp(-d / 3.2) * .16 * smoothstep(9., 5., d);
    float power = .42 + .38 * fast + .42 * flow;
    vec3 c = vec3(1., .30, .10) * (core * .95 + glow) * power + vec3(1., .72, .40) * core * (flow * .30 + head) + vec3(1., .55, .25) * glow * head * 3.;
    o = vec4(min(c, 1.) * vFace, 0.);
  }`;

  const SPOT_V = `${HEAD}
  ${TO}
  in vec2 aLL; in vec2 aFact;   // earthquakes: magnitude, depth
  in float aDay;
  uniform float uDay, uFrom, uSpeed, uTime, uAll, uStill;
  out vec2 vP; flat out vec3 vCol; flat out vec4 vA;   // vA: radius of the dot, its light, radius and light of the ring
  flat out float vFace, vFlash;
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    float day = aDay * 65535., m = aFact.x * 255. / 20., raw = aFact.y * 255., deep = raw > 254.5 ? 0. : raw * 3.;
    vec3 p = to(aLL * 180.);
    if (day > uDay || p.z < .03) { gl_Position = GONE; return; }
    float grow = min(2.6, .62 + .38 * sqrt(uZoom)), life = .9 + 1.0 * max(0., m - 6.), age = uSpeed > 0. ? (uDay - day) / uSpeed / life : 9.;
    float r = (.8 + .85 * pow(2.05, m - 6.)) * grow, ring = 0., ringLight = 0., flash = 0.;
    float reach = 7. * pow(2.35, m - 6.) * min(2.4, .75 + .25 * uZoom);
    if (age < 1.) { float k = 1. - pow(1. - age, 2.2); ring = reach * k; ringLight = (1. - age) * (1. - age); flash = exp(-age * 5.); if (uSpeed > 2000.) { ringLight *= .6; flash *= .4; } }
    else if (uSpeed == 0. && (uAll > .5 ? m >= 7.95 : day >= uFrom && m >= 6.5)) {   // standing still: the great ones, or those of this year, keep pulsing
      float t = uStill > .5 ? .55 : fract(uTime / (3.2 + 1.1 * (m - 7.)) + hash(day + m)), k = 1. - pow(1. - t, 2.);
      ring = reach * k * .8; ringLight = (1. - t) * (uAll > .5 ? .55 : .85) * smoothstep(0., .08, t); flash = .30 * exp(-t * 6.);
    }
    vA = vec4(r, uAll > .5 || day >= uFrom || uSpeed > 0. ? .62 + .19 * (m - 6.) : .38 + .15 * (m - 6.), ring, ringLight) * vec4(uDpr, 1., uDpr, 1.);
    vCol = deep < 70. ? mix(vec3(1., .76, .30), vec3(1., .54, .24), deep / 70.) : deep < 300. ? mix(vec3(1., .42, .42), vec3(.86, .30, .80), (deep - 70.) / 230.) : mix(vec3(.62, .36, 1.), vec3(.34, .52, 1.), clamp((deep - 300.) / 330., 0., 1.));
    vFace = smoothstep(.03, .35, p.z); vFlash = flash;
    float box = max(max(vA.x * 2.6 + 1.5 * uDpr, ring * uDpr + 4. * uDpr), flash > .02 ? r * uDpr * 6. : 0.);
    vP = corner() * box; gl_Position = clip(p.xy + vP);
  }`;
  const SPOT_F = `${HEAD}
  in vec2 vP; flat in vec3 vCol; flat in vec4 vA; flat in float vFace, vFlash; uniform float uDpr; out vec4 o;
  void main() {
    float d = length(vP), r = vA.x;
    float cover = smoothstep(r + .7, r - .7, d) * min(1., vA.y), light = exp(-d * d / (r * r * .30));   // the dot covers what is below it, so its colour stays; only the glow adds up
    vec3 c = mix(vCol * .92, vec3(1., .97, .92), light * .42) * cover + vCol * exp(-d * d / (r * r * 2.6)) * .11 * vA.y;
    if (vFlash > .02) { float f = exp(-d * d / (r * r * 6.)); c += (vCol * f + vec3(1., .96, .9) * exp(-d * d / (r * r * 1.1))) * vFlash * 1.3; }
    if (vA.w > .004) {   // two waves run outwards, the first one sharper
      float w = 1.1 * uDpr, a = abs(d - vA.z), b = abs(d - vA.z * .62), in_ = smoothstep(vA.z, 0., d);
      c += vCol * (exp(-a * a / (w * w)) * .95 + exp(-a / (4. * uDpr)) * .22 * step(d, vA.z + 3. * uDpr) + exp(-b * b / (w * w * 1.6)) * .38 + (1. - in_) * step(d, vA.z) * .07) * vA.w;
    }
    o = vec4(min(c, 1.), cover) * vFace;
  }`;

  // volcanoes: a small cone with a glowing top; aFact: kind (0 quiet, 1 since 1900, 2 lately), chance; aDay: for the famous eruptions
  const FIRE_V = `${HEAD}
  ${TO}
  in vec2 aLL; in vec2 aFact; in float aDay;
  uniform float uDay, uFrom, uSpeed, uTime, uLight, uStill; uniform bool uBlast;
  out vec2 vP; flat out vec4 vF; flat out float vFace, vR, vAge;
  void main() {
    vec3 p = to(aLL * 180.); float kind = aFact.x * 255., n = aFact.y, day = aDay * 65535.;
    if (p.z < .04) { gl_Position = GONE; return; }
    float grow = min(3., .55 + .45 * sqrt(uZoom)), box; vAge = 9.;
    if (uBlast) {
      float life = 3.4; vAge = uSpeed > 0. ? (uDay - day) / uSpeed / life : 9.;
      if (uSpeed == 0. && day >= uFrom && day <= uDay) vAge = uStill > .5 ? .35 : fract(uTime / 4.2 + n);
      if (vAge < 0. || vAge >= 1.) { gl_Position = GONE; return; }
      vR = kind * 5.5 * uDpr * min(2.2, .75 + .25 * uZoom); box = vR * 1.5;
    } else {
      if (n > uLight * 1.1) { gl_Position = GONE; return; }
      vR = (kind > .5 ? 3.5 : 2.5) * grow * uDpr; box = vR * (kind > 1.5 ? 5. : 3.4);
    }
    vF = vec4(kind, n, uBlast ? 1. : 0., clamp((uLight * 1.1 - n) * 6., 0., 1.)); vFace = smoothstep(.04, .35, p.z);
    vP = corner() * box; gl_Position = clip(p.xy + vP);
  }`;
  const FIRE_F = `${HEAD}
  in vec2 vP; flat in vec4 vF; flat in float vFace, vR, vAge; uniform float uTime, uDpr, uStill; out vec4 o;
  float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
  vec3 sparks(vec2 p, float size, float power, float seed) {   // glowing bits on small arcs
    vec3 c = vec3(0.);
    for (int i = 0; i < 9; i++) {
      float k = float(i) + seed * 97., t = fract(uTime * (.42 + .25 * hash(k)) + hash(k + 3.)); if (uStill > .5) t = .3 + .3 * hash(k);
      vec2 q = vec2((hash(k + 11.) - .5) * 1.5 * t, -(2.1 + 1.1 * hash(k + 5.)) * t + 2.5 * t * t) * size;
      float d = length(p - q) / (uDpr * (.9 - .4 * t));
      c += mix(vec3(1., .86, .5), vec3(1., .28, .08), t) * exp(-d * d) * (1. - t) * power;
    }
    return c;
  }
  void main() {
    vec2 p = vP; vec3 c = vec3(0.);
    if (vF.z > .5) {   // a famous eruption: light, a wave and a fountain
      float d = length(p) / vR, a = 1. - vAge;
      c = vec3(1., .42, .12) * exp(-d * d * 9.) * a * a * 1.1 + vec3(1., .92, .75) * exp(-d * d * 90.) * a;
      float w = abs(d - 1.15 * (1. - pow(1. - vAge, 2.4))) * vR / uDpr; c += vec3(1., .40, .14) * exp(-w * w * .7) * a * a * .8;
      c += sparks(p, vR * .5, a * 1.4, vF.y);
    } else {
      float r = vR, hot = step(.5, vF.x), top = -r * .75, base = r * .85;
      // a cone with slightly hollow flanks and a flat top
      float t = clamp((p.y - top) / (base - top), 0., 1.), half_ = r * mix(.20, 1.05, pow(t, 1.35));
      float in_ = smoothstep(.7, -.7, abs(p.x) - half_) * smoothstep(-.7, .7, p.y - top) * smoothstep(.7, -.7, p.y - base);
      vec3 body = hot > .5 ? mix(vec3(1., .74, .34), vec3(.92, .17, .07), smoothstep(0., .85, t)) : vec3(.56, .43, .40) * mix(1., .6, t);
      c = body * in_ * (hot > .5 ? 1. : .62);
      if (hot > .5) {
        float beat = uStill > .5 ? .8 : .72 + .28 * sin(uTime * (1.3 + vF.y * 1.7) + vF.y * 40.); vec2 q = p - vec2(0., top);
        c += (vec3(1., .36, .10) * exp(-dot(q, q) / (r * r * 1.5)) * .55 + vec3(1., .8, .5) * exp(-dot(q, q) / (r * r * .13)) * .6) * beat;
        if (vF.x > 1.5) c += sparks(q, r * 1.7, 1.1, vF.y);
      }
    }
    o = vec4(min(c, 1.) * vFace * vF.w, 0.);
  }`;

  // ---- loading ----------------------------------------------------------------------------------------------------------------
  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const bytes = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
  let files = null;
  const load = () => (files ||= Promise.all([picture(`data/land/height${APP.phone ? 4 : 8}k.webp`), picture("data/land/coast4k.webp"), bytes("data/quakes/quakes.bin"), bytes("data/quakes/plates.bin"), fetch("data/quakes/info.json").then(r => r.json())])
    .then(([height, coast, q, p, i]) => {
      const n = q.byteLength / 8, deg = 180 / 32767, all = new Int16Array(q, 0, n * 2);
      Q = { n, raw: q, lon: Float32Array.from(all.subarray(0, n), x => x * deg), lat: Float32Array.from(all.subarray(n), x => x * deg), day: new Uint16Array(q, n * 4, n), mag: new Uint8Array(q, n * 6, n), depth: new Uint8Array(q, n * 7, n) };
      P = { n: p.byteLength / 16, raw: p, ll: new Int16Array(p), by: new Uint8Array(p), deg };
      info = i; LAST = +i.until.slice(0, 4); END = (Date.parse(i.until) - T0) / DAY + 1;
      i.events = [...Object.entries(i.named).map(([k, name]) => ({ day: Q.day[k], ll: [Q.lon[k], Q.lat[k]], name, sub: `${yearOf(Q.day[k])} · magnitude ${mag(k)}`, m: Q.mag[k] / 20 })),
        ...i.blasts.map(([v, day, name, s]) => ({ day, ll: [i.volcanoes[v][2], i.volcanoes[v][3]], name, sub: `${yearOf(day)} · eruption`, m: s + 2, fire: true }))].sort((a, b) => a.day - b.day);
      return { height, coast };
    }).catch(e => { files = null; throw e; }));
  const mag = k => (Math.round(Q.mag[k] / 2) / 10).toFixed(1);

  // ---- the graphics chip ----------------------------------------------------------------------------------------------------------
  let gl = null, G = null;
  function setup({ height, coast }) {
    gl = layer.cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    const make = (v, f, names = []) => {
      const x = LIVING.program(gl, v, f); if (!x) return null;
      return { ...x, at: Object.fromEntries(names.map(n => [n, gl.getAttribLocation(x.p, n)])) };
    };
    const ground = make(GROUND_V, GROUND_F), copy = make(GROUND_V, COPY_F), edge = make(EDGE_V, EDGE_F, ["aLine", "aWay", "aKind"]), spot = make(SPOT_V, SPOT_F, ["aLL", "aFact", "aDay"]), fire = make(FIRE_V, FIRE_F, ["aLL", "aFact", "aDay"]);
    if (!ground || !copy || !edge || !spot || !fire) { gl = null; return false; }
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    // one set of corners per item: all numbers are per item and handed over as 0..1 (or -1..1)
    const set = (prog, buf, list) => {
      const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const [name, size, type, stride, off] of list) { const l = prog.at[name]; if (l < 0) continue; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, true, stride, off); gl.vertexAttribDivisor(l, 1); }
      gl.bindVertexArray(null); return va;
    };
    const spots = items => {   // [lon, lat, day, a, b] -> 8 bytes each
      const d = new DataView(new ArrayBuffer(items.length * 8));
      items.forEach(([lon, lat, day, a, b], i) => { d.setInt16(i * 8, Math.round(lon / 180 * 32767), true); d.setInt16(i * 8 + 2, Math.round(lat / 180 * 32767), true); d.setUint16(i * 8 + 4, day, true); d.setUint8(i * 8 + 6, a); d.setUint8(i * 8 + 7, b); });
      return buffer(d.buffer);
    };
    const S = [["aLL", 2, gl.SHORT, 8, 0], ["aDay", 1, gl.UNSIGNED_SHORT, 8, 4], ["aFact", 2, gl.UNSIGNED_BYTE, 8, 6]], chance = i => Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * 255);
    const quakes = Array.from({ length: Q.n }, (_, i) => [Q.lon[i], Q.lat[i], Q.day[i], Q.mag[i], Q.depth[i]]);
    const kind = v => (v[5] >= LAST - 1 ? 2 : v[6] ? 1 : 0);
    const cones = info.volcanoes.map((v, i) => [v[2], v[3], 0, kind(v), chance(i)]).sort((a, b) => a[3] - b[3]);
    const blasts = info.blasts.map(([v, day, , s], i) => [info.volcanoes[v][2], info.volcanoes[v][3], day, s, chance(i)]);
    G = { ground, copy, edge, spot, fire, empty: gl.createVertexArray(),
      edges: set(edge, buffer(P.raw), [["aLine", 4, gl.SHORT, 16, 0], ["aWay", 2, gl.UNSIGNED_SHORT, 16, 8], ["aKind", 4, gl.UNSIGNED_BYTE, 16, 12]]),
      quakes: set(spot, spots(quakes), S), cones: set(fire, spots(cones), S), nCones: cones.length, blasts: set(fire, spots(blasts), S), nBlasts: blasts.length };
    [height, coast].forEach((im, i) => {
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = im;
      if (im.width > max) { src = document.createElement("canvas"); src.width = max; src.height = max / 2; src.getContext("2d").drawImage(im, 0, 0, max, max / 2); }
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    return true;
  }

  // ---- time -------------------------------------------------------------------------------------------------------------------------
  const RUN = 1.35 * 365.25;   // days per second when you press play: about a minute and a half for all years
  let clock = 0, day = 0, speed = 0, front = 0, light = 0, lit = 0, intro = 0, seen = false, lastKey = "", waited = 0;
  const atEnd = () => day >= END - 1;
  const bar = LIVING.slider({ min: FIRST, max: LAST, value: LAST, label: "Year of the earthquakes", play: "Play through the years", text: v => `${v}`, ends: [FIRST, LAST], cls: "quake-bar",
    input: y => { rush(); speed = 0; day = y >= LAST ? END : dayOf(y + 1) - .5; bar.playing(false); layer.frame(); said = 0; },
    toggle: () => { if (intro) { rush(); speed = 0; bar.playing(false); return; } if (speed) { speed = 0; bar.playing(false); layer.frame(); return; } if (atEnd()) { day = 0; clearLabels(); } speed = RUN; bar.playing(true); layer.run(true); } });
  function rush() { intro = 0; front = 65536; light = lit = 1; }   // the opening scene is over
  const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function step(dt) {
    clock += dt / 1000;
    if (intro) {   // the crack runs around the world, volcanoes light up, the years rush by
      intro += dt / 1000; const long = seen ? .45 : 1, t = intro / long;
      lit = ease(t / 1.2); front = 15600 * Math.pow(Math.min(1, t / 3.6), 1.25); light = ease((t - 1.6) / 2.4);
      const a = (t - 2.6) / 8.4, before = day;
      if (a > 0) { day = END * Math.min(1, a < .1 ? a * a * 5 / .95 : (a - .05) / .95); speed = Math.max(1, (day - before) / (dt / 1000)); bar.set(yearOf(day)); }
      if (a >= 1) { rush(); day = END; tail = 1.6; seen = true; bar.playing(false); }
      return;
    }
    if (tail > 0) { tail -= dt / 1000; speed = tail > 0 ? speed : 0; day = END + (tail > 0 ? (1.6 - tail) * speed : 0); if (tail <= 0) { tail = 0; day = END; } return; }   // the last flashes fade
    if (speed) {
      day += speed * dt / 1000;
      if (day >= END) { tail = 1.6; bar.playing(false); bar.set(LAST); return; }
      bar.set(yearOf(day));
    }
  }
  let tail = 0;

  // ---- drawing ------------------------------------------------------------------------------------------------------------------------
  // the ground takes the most work, so it is kept as a picture and only painted again when the map has moved
  function ground(v, key) {
    if (G.gw !== v.w || G.gh !== v.h) {
      if (G.pic) { gl.deleteTexture(G.pic); gl.deleteFramebuffer(G.fb); }
      G.gw = v.w; G.gh = v.h; G.key = ""; G.pic = gl.createTexture(); G.fb = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.pic); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, v.w, v.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.pic, 0);
    }
    if (key !== G.key) {
      G.key = key; gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
      const U = G.ground.U; gl.useProgram(G.ground.p); LIVING.place(gl, U, v); gl.uniform1i(U.uH, 0); gl.uniform1i(U.uC, 1); gl.uniform1f(U.uLit, lit);
      gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(G.copy.p); gl.uniform1i(G.copy.U.uPic, 2); gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function draw(v, dt) {
    if (state !== "ready" || !gl) return;
    if (dt) step(dt);
    // standing still, 30 pictures a second are enough; but every drag and zoom is followed at once
    const k = [v.x, v.y, v.scale, v.lon, v.lat, v.w, v.h, v.kind].join();
    if (dt && !speed && !intro && k === lastKey && (waited += dt) < 30) return;
    waited = 0; lastKey = k;
    const still = calm && !speed ? 1 : 0, from = atEnd() ? 0 : dayOf(yearOf(day)), all = atEnd() ? 1 : 0;
    gl.viewport(0, 0, v.w, v.h); gl.disable(gl.BLEND);
    ground(v, k + lit);
    gl.enable(gl.BLEND);
    const use = (g, va, n) => {
      const U = g.U; gl.useProgram(g.p); LIVING.place(gl, U, v); gl.uniform1f(U.uZoom, closeUp(v)); gl.uniform1f(U.uTime, clock); gl.uniform1f(U.uDay, day); gl.uniform1f(U.uFrom, from); gl.uniform1f(U.uSpeed, speed); gl.uniform1f(U.uAll, all); gl.uniform1f(U.uStill, still);
      gl.uniform1f(U.uFront, front); gl.uniform1f(U.uLight, light); gl.uniform1i(U.uBlast, va === G.blasts ? 1 : 0);
      gl.bindVertexArray(va);
      for (const s of v.copies) { gl.uniform1f(U.uShift, s); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    };
    gl.blendEquation(gl.MAX); use(G.edge, G.edges, P.n);   // where two steps meet, the brighter one counts, so there are no knots
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(G.spot, G.quakes, Q.n);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); use(G.fire, G.cones, G.nCones); use(G.fire, G.blasts, G.nBlasts);
    gl.bindVertexArray(null);
    labels(v);
  }

  // ---- names: great events as they happen, and volcanoes when you are close -----------------------------------------------------------
  const box = document.createElement("div"); box.id = "quake-names"; box.hidden = true; box.setAttribute("aria-hidden", "true");
  const live = new Map(); let said = 0, near = [], nearKey = "";
  function clearLabels() { for (const l of live.values()) l.el.remove(); live.clear(); }
  function label(key, name, sub, cls) {
    let l = live.get(key);
    if (!l) { const el = document.createElement("div"); el.className = cls; el.innerHTML = `<b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}`; box.append(el); l = { el, w: el.offsetWidth, h: el.offsetHeight }; live.set(key, l); }
    return l;
  }
  function labels(v) {
    const want = [], small = v.W < 700;
    if (speed && !intro && !tail) {   // the big moments stay for some seconds while the years run
      for (const e of info.events) { const age = (day - e.day) / speed; if (age >= 0 && age < 3) want.push({ key: "e" + e.day + e.name, ll: e.ll, name: e.name, sub: e.sub, cls: "ev" + (e.fire ? " fire" : ""), a: Math.min(1, age * 5, (3 - age) * 2), up: 12, p: 20 + e.m }); }
    } else if (!intro && !tail && v.zoom < 5) {
      const from = dayOf(yearOf(day));
      for (const e of info.events) if (atEnd() ? !e.fire && e.m >= (small ? 9.05 : 8.95) : e.day >= from && e.day <= day) want.push({ key: "e" + e.day + e.name, ll: e.ll, name: e.name, sub: e.sub, cls: "ev" + (e.fire ? " fire" : ""), a: 1, up: 12, p: 20 + e.m });
    }
    if (v.zoom >= 5 && !intro) info.volcanoes.forEach((o, i) => {
      const p = (o[6] ? 5 + Math.min(4, o[6] / 10) : 0) + (o[4] || 0) / 1e4; if (!o[6] && v.zoom < 9) return;
      want.push({ key: "v" + i, ll: [o[2], o[3]], name: o[0], cls: "vo" + (o[6] ? "" : " cold"), a: 1, up: -9 - 2 * Math.sqrt(v.zoom), p });
    });
    const put = [], used = new Set(), dpr = v.dpr;
    want.sort((a, b) => b.p - a.p);
    for (const w of want) {
      const p = v.at(w.ll); if (!p) continue;
      let x = p[0], copy = v.copies.map(c => p[0] + c).filter(c => c > 0 && c < v.w); if (!v.globe) { if (!copy.length) continue; x = copy.sort((a, b) => Math.abs(a - v.w / 2) - Math.abs(b - v.w / 2))[0]; }
      x /= dpr; const y = p[1] / dpr; if (x < 0 || x > v.W || y < 0 || y > v.H || used.size > 40) continue;
      const l = label(w.key, w.name, w.sub, w.cls), left = Math.max(6, Math.min(v.W - l.w - 6, x - l.w / 2)), top = w.up > 0 && y - w.up - l.h > 66 ? y - w.up - l.h : y + Math.abs(w.up);   // below the place when the bar at the top would hide it
      const r = [left - 3, top - 2, left + l.w + 3, top + l.h + 2];
      if (put.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;
      put.push(r); used.add(w.key); l.el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`; l.el.style.opacity = w.a.toFixed(2);
    }
    for (const [k, l] of live) if (!used.has(k)) { l.el.remove(); live.delete(k); }
  }

  // ---- what is under the pointer or finger? ---------------------------------------------------------------------------------------------
  function hit(ll, reach) {
    if (state !== "ready" || !info) return null;
    const v = LIVING.view(layer.cv); if (!v) return null;
    const at = p => { const q = v.at(p); return q && [q[0] / v.dpr, q[1] / v.dpr]; }, o = at(ll); if (!o) return null;
    const span = (reach + 14) / (v.scale / v.dpr) / RAD, wide = span / Math.max(.15, Math.cos(ll[1] * RAD));
    const close = (lon, lat) => Math.abs(lat - ll[1]) < span * 1.6 && Math.abs((lon - ll[0] + 540) % 360 - 180) < wide * 1.6;
    const far = p => { const q = at(p); return q ? Math.hypot(q[0] - o[0], q[1] - o[1]) : 1e9; };
    let best = null, score = 0;
    const offer = (d, r, bonus, x) => { if (d > reach + r) return; const s = d - r - bonus; if (!best || s < score) { best = x; score = s; } };
    const grow = Math.min(2.6, .62 + .38 * Math.sqrt(closeUp(v)));
    for (let i = 0; i < Q.n && Q.day[i] <= day; i++) if (close(Q.lon[i], Q.lat[i])) { const m = Q.mag[i] / 20; offer(far([Q.lon[i], Q.lat[i]]), ember(m) * grow * .6, (m - 6) * 2.5, { quake: i }); }
    info.volcanoes.forEach((o_, i) => { if (close(o_[2], o_[3])) offer(far([o_[2], o_[3]]), 3 * grow, o_[6] ? 4 : 1, { volcano: i }); });
    if (best) return best;
    let edge = -1, dist = reach;
    for (let i = 0; i < P.n; i++) {
      const j = i * 8, a = [P.ll[j] * P.deg, P.ll[j + 1] * P.deg]; if (!close(a[0], a[1])) continue;
      const p = at(a), q = at([P.ll[j + 2] * P.deg, P.ll[j + 3] * P.deg]); if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], n = dx * dx + dy * dy; if (n > 4e4) continue;
      const t = n ? Math.max(0, Math.min(1, ((o[0] - p[0]) * dx + (o[1] - p[1]) * dy) / n)) : 0, d = Math.hypot(p[0] + t * dx - o[0], p[1] + t * dy - o[1]);
      if (d < dist) { dist = d; edge = i; }
    }
    return edge >= 0 ? { edge: edge + 1 } : null;
  }
  const date = d => new Date(T0 + d * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  function html(h) {
    const line = t => `<br><span class="tt-value">${t}</span>`;
    if (h.quake != null) {
      const i = h.quake, k = Q.depth[i], n = info.names[i];
      return `<strong>Earthquake, magnitude ${mag(i)}</strong>${n ? line(esc(n)) : ""}${line(date(Q.day[i]) + (k < 255 ? ` · ${k ? `about ${k * 3} km deep` : "near the surface"}` : ""))}`;
    }
    if (h.volcano != null) {
      const [name, country, , , up, last, n] = info.volcanoes[h.volcano];
      const when = last == null ? "Last eruption unknown" : last < 0 ? `Last eruption about ${-last} BC` : last < 1000 ? `Last eruption about AD ${last}` : last >= LAST - 1 ? `Last active in ${last}` : `Last eruption ${last}`;
      return `<strong>${esc(name)}</strong> <span class="tt-value">(${esc(country)})</span>${line(up == null ? "Volcano" : up < 0 ? `Volcano, ${num(-up)} m under the sea` : `Volcano, ${num(up)} m`)}${line(when + (n > 1 ? ` · ${n} eruptions since 1900` : ""))}`;
    }
    const b = (h.edge - 1) * 16 + 12, cm = P.by[b] / 10, pair = info.pairs[P.by[b + 2]], side = P.by[b + 3], [x, y] = side === 2 ? [pair[1], pair[0]] : pair;
    const what = ["They drift apart", "They slide past each other", "They push against each other", `${esc(x)} dives under ${esc(y)}`][P.by[b + 1]];
    return `<strong>${esc(x)} plate and ${esc(y)} plate</strong>${line(`${what}, ${cm < 1 ? "less than 1" : Math.round(cm)} cm a year`)}`;
  }
  // fingers: the same box, kept open, with a button to the country
  function tap([x, y], ev) {
    if (ev.pointerType === "mouse" || !matchMedia("(pointer: coarse)").matches) return false;
    const ll = APP.invert(x, y), h = ll && hit(ll, 14); if (!h) return false;
    const c = APP.placeAt(ll); if (h.edge && c) return false;
    const tip = document.getElementById("tooltip"); tip.innerHTML = html(h);
    if (c && COUNTRIES[c.id]) { const b = document.createElement("button"); b.type = "button"; b.className = "tt-open"; b.textContent = `Open ${COUNTRIES[c.id].name} ›`; b.onclick = () => { tip.hidden = true; tip.classList.remove("finger", "pinned"); APP.select(c.id, { zoomIn: true }); }; tip.append(b); }
    tip.hidden = false; tip.classList.add("finger", "pinned");
    const w = tip.offsetWidth, t = y - tip.offsetHeight - 18, W = layer.cv.parentNode.clientWidth;
    tip.style.left = Math.max(8, Math.min(W - w - 8, x - w / 2)) + "px"; tip.style.top = (t >= 70 ? t : y + 24) + "px";
    return true;
  }

  // ---- open and close ---------------------------------------------------------------------------------------------------------------------
  function start() {
    state = "loading";
    load().then(f => {
      if (!layer.on) { state = "idle"; return; }
      if (!gl && !setup(f)) { state = "idle"; window.V10?.toast("This browser can't draw this map."); return; }
      // phones start over Europe, where little happens: the first time the map glides to Japan and Indonesia, if you have not moved it
      if (!seen && !window.SURPRISE?.current && !calm && APP.phone && !APP.globe && !APP.state.selected && !document.body.classList.contains("map-moved")) APP.flyTo([128, 12], Math.max(1.6, APP.k * .62));
      state = "ready"; tail = 0; lastKey = ""; clearLabels();
      if (calm) { rush(); day = END; speed = 0; layer.frame(); } else { intro = .001; day = 0; speed = 0; front = light = lit = 0; bar.playing(true); layer.run(true); }
      bar.set(calm ? LAST : FIRST);
      if (APP.state.selected) APP.refresh();   // the card can now say how many
    }).catch(() => { state = "idle"; if (layer.on) window.V10?.toast("The earthquakes could not be loaded. Check your connection."); });
  }
  const layer = LIVING.layer({
    id: "quakes", dark: true, under: true, bar, draw, tap,
    show() { box.hidden = false; start(); },
    hide() { box.hidden = true; clearLabels(); speed = intro = tail = 0; bar.playing(false); },
    away() { box.hidden = true; }, back() { box.hidden = false; },
  });
  layer.cv.after(box); document.getElementById("map").after(box);
  // phones may take the graphics memory away while the app is in the background
  layer.cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; if (state === "ready") state = "lost"; });
  layer.cv.addEventListener("webglcontextrestored", () => { if (layer.on) load().then(f => { if (setup(f)) { state = "ready"; layer.frame(); layer.go(); } }); });

  return { hit, html, get day() { return day; }, get state() { return state; },
    // for pictures and films: stand still at a moment, or go on by some milliseconds
    replay() { seen = false; intro = .001; day = speed = front = light = lit = tail = clock = 0; clearLabels(); },
    film(ms) { layer.run(false); step(ms); lastKey = ""; layer.frame(); },
    at(d, { sec = 3, run = 0 } = {}) { rush(); day = d == null ? END : d; speed = run; clock = sec; tail = 0; lastKey = ""; layer.run(false); bar.playing(false); bar.set(yearOf(Math.min(day, END - 1))); layer.frame(); } };
})();
