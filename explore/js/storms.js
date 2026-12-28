/* v0.17: Storm tracks (map id "storms"), built on js/living.js.
   Every hurricane, typhoon and cyclone since 1980, in two views:
     Year   the storms of one year. At rest every track is there, with each storm spinning where it was strongest. Play runs the
            calendar: storms are born, turn across the ocean and leave their track behind, one year after the other.
     Month  all storms of that month since 1980 on top of each other, light running along their tracks, and the coasts glow by how
            often a storm comes close: which coast to avoid when.
   Everything is drawn by the graphics chip (WebGL2): the tracks as ribbons, the storms as small turning clouds. Names on a canvas of their own.
   Data: data/storms/ (scripts/build_storms.py). */
window.STORMS = (() => {
  const RAD = Math.PI / 180, T0 = Date.UTC(1980, 0, 1), HOUR = 36e5, esc = s => Card.esc(s);
  const calm = LIVING.calm, MON = d3.range(12).map(i => new Date(Date.UTC(2000, i, 1)).toLocaleDateString("en", { month: "long", timeZone: "UTC" }));
  const hoursOf = (y, m = 0) => (Date.UTC(y, m, 1) - T0) / HOUR, dateOf = h => new Date(T0 + h * HOUR);
  const day = (h, y) => d3.utcFormat(y ? "%-d %b %Y" : "%-d %b")(dateOf(h));
  const kmh = kn => Math.round(kn * 1.852 / 5) * 5;
  // ---- strength: the Saffir-Simpson scale, from the wind in knots
  const CLASS = [
    { from: 34, label: "Tropical storm", wind: "63–118 km/h", color: "#53bdf2" },
    { from: 64, label: "Category 1–2", wind: "119–177 km/h", color: "#ffdc73" },
    { from: 96, label: "Category 3", wind: "178–208 km/h", color: "#ff9d42" },
    { from: 113, label: "Category 4–5", wind: "209 km/h or more", color: "#ff4d62" }];
  const colorOf = w => (CLASS.findLast?.(c => w >= c.from) || [...CLASS].reverse().find(c => w >= c.from) || CLASS[0]).color;
  const category = w => (w >= 137 ? 5 : w >= 113 ? 4 : w >= 96 ? 3 : w >= 83 ? 2 : w >= 64 ? 1 : 0);
  const kind = s => (s.max < 64 ? "Tropical storm" : s.basin === "WP" ? "Typhoon" : ["NA", "EP"].includes(s.basin) ? "Hurricane" : "Cyclone");
  const nameOf = s => (s.name ? `${kind(s)} ${s.name}` : `Unnamed ${kind(s).toLowerCase()}`);
  // ---- how often a storm comes close to a coast in a month
  const OFTEN = [
    { key: "o4", from: 1 / 3, label: "Every 3 years or more often", color: "#ff4d62" },
    { key: "o3", from: .2, label: "Every 3 to 5 years", color: "#ff9d42" },
    { key: "o2", from: .1, label: "Every 5 to 10 years", color: "#ffdc73" },
    { key: "o1", from: 1e-9, label: "Less often", color: "#2fa9a0" }];
  const often = share => OFTEN.find(o => share >= o.from);

  let D = null, loading = null, by = "year", year = 1980, month = new Date().getMonth(), pick = -1;
  let clock = null, playing = false, intro = false, rest = 1;   // clock: hours since 1980 while a year runs, null = the whole year
  const NOW = new Date().getFullYear(); year = NOW;

  // ---- data --------------------------------------------------------------------------------------------------------------
  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const load = () => (loading ||= Promise.all([d3.json("data/storms/storms.json"), d3.buffer("data/storms/storms.bin"), picture("data/storms/months.webp"), d3.json("data/world.topo.json")])
    .then(([j, bin, sheet, topo]) => {
      const b = new DataView(bin); let o = 0;
      const storms = j.storms.map(([name, basin, start, n, x, y], i) => {
        const s = { i, name, basin, start, n, lon: new Float32Array(n), lat: new Float32Array(n), w: new Float32Array(n), low: new Uint8Array(n), max: 0, peak: 0 };
        for (let k = 0; k < n; k++) {
          let dx = b.getInt8(o), dy;
          if (dx === -128) { dx = b.getInt16(o + 1, true); dy = b.getInt16(o + 3, true); o += 5; } else { dy = b.getInt8(o + 1); o += 2; }
          const v = b.getUint8(o++); x += dx; y += dy;
          s.lon[k] = x / 10; s.lat[k] = y / 10; s.w[k] = (v & 63) * 5; s.low[k] = v >> 6;
          if (s.w[k] > s.max && !s.low[k]) { s.max = s.w[k]; s.peak = k; }
        }
        s.lon = calmer(s.lon); s.lat = calmer(s.lat);
        s.year = dateOf(start + s.peak * 6).getUTCFullYear();   // a storm around New Year belongs to the year in which it was strongest
        return s;
      });
      const cv = document.createElement("canvas"); cv.width = sheet.width; cv.height = sheet.height;
      const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(sheet, 0, 0);
      const px = g.getImageData(0, 0, cv.width, cv.height).data, W = cv.width / 4, H = cv.height / 3;
      D = { ...j, near_km: j.near, storms, last: dateOf(d3.max(storms, s => s.start + s.peak * 6)).getUTCFullYear(), years: j.to - j.from + 1, byYear: d3.group(storms, s => s.year), W, H,
        near: (m, x, y) => (x = ((x % W) + W) % W, y < 0 || y >= H ? 0 : px[4 * (((m >> 2) * H + y) * cv.width + (m & 3) * W + x)] / 5) };
      D.coast = coastOf(topo);
      return D;
    }).catch(e => { loading = null; throw e; }));
  // in how many of the years a storm came close to a place in a month (between the points of the grid)
  function nearAt(m, lon, lat) {
    const x = (lon + 180) * 2 - .5, y = (60 - lat) * 2 - .5, i = Math.floor(x), k = Math.floor(y), u = x - i, v = y - k;
    return (D.near(m, i, k) * (1 - u) + D.near(m, i + 1, k) * u) * (1 - v) + (D.near(m, i, k + 1) * (1 - u) + D.near(m, i + 1, k + 1) * u) * v;
  }
  function coastOf(topo) {
    const lines = [];
    for (const l of topojson.mesh(topo, topo.objects[Object.keys(topo.objects)[0]], (a, b) => a === b).coordinates) {
      let run = [];
      const flush = () => { if (run.length > 1) lines.push(run); run = []; };
      l.forEach((p, i) => {
        const q = i && l[i - 1], n = q ? Math.min(40, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / .5)) : 1;
        for (let k = 1; k <= n; k++) {
          const c = q ? [q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n] : p;
          let any = false; for (let m = 0; m < 12 && !any; m++) any = nearAt(m, c[0], c[1]) > 0;
          if (any && Math.abs(c[0]) < 179.99) run.push(c); else flush();
        }
      });
      flush();
    }
    return lines;
  }
  // positions are given to 0.1 degrees: a storm that hardly moves would draw a zigzag, so every point leans a little on its neighbours
  const calmer = a => a.map((v, i) => (i && i < a.length - 1 ? (a[i - 1] + 2 * v + a[i + 1]) / 4 : v));
  const at = (s, h) => {   // where a storm is at an hour: { lon, lat, w, low } on the same smooth line as its track
    const u = Math.max(0, Math.min(s.n - 1.0001, (h - s.start) / 6)), i = Math.floor(u), f = u - i, c = k => Math.max(0, Math.min(s.n - 1, k));
    const cr = a => { const p = a[c(i - 1)], q = a[i], r = a[c(i + 1)], t = a[c(i + 2)]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - t + f * (3 * (q - r) + t - p))); };
    return { lon: cr(s.lon), lat: cr(s.lat), w: s.w[i] + (s.w[c(i + 1)] - s.w[i]) * f, low: s.low[i] + (s.low[c(i + 1)] - s.low[i]) * f };
  };

  // ---- the country's season (tooltip, card, dots of small islands) ------------------------------------------------------------
  const rowOf = part => D?.countries[part] || null;
  function season(r) {
    const on = d3.range(12).map(m => r[m] >= D.years * .1), n = on.filter(Boolean).length;
    if (!n) return "Storms are rare";
    if (n === 12) return "Storms all year";
    const runs = []; for (let m = 0; m < 12; m++) if (on[m] && !on[(m + 11) % 12]) { let e = m; while (on[(e + 1) % 12]) e = (e + 1) % 12; runs.push(m === e ? MON[m] : `${MON[m]} to ${MON[e]}`); }
    return `Storm season: ${runs.join(" and ")}`;
  }
  const inMonth = (r, m) => `${MON[m]}: ${r[m] ? `a storm came close to some part of it in ${r[m]} of ${D.years} years` : "no storm came close since " + D.from}`;
  const bars = r => `<div class="st-year" aria-hidden="true">${d3.range(12).map(m => `<i class="${by === "month" && m === month ? "on" : ""}"><b style="height:${Math.round(Math.max(r[m] ? 6 : 0, r[m] / D.years * 100))}%;background:${(often(r[m] / D.years) || OFTEN[3]).color}"></b><span>${MON[m][0]}</span></i>`).join("")}</div>`;

  const swatches = l => l.map(c => `<li><i style="background:${c.color}"></i>${esc(c.label)}${c.wind ? `<small>${c.wind}</small>` : ""}</li>`).join("");
  function header() {
    if (!D) return `<p class="st-line">The storms are loading…</p>`;
    if (by === "month") return `<p class="st-line">How often a tropical storm comes within ${D.near_km} km of a coast in <b>${MON[month]}</b></p><ul class="st-key">${swatches(OFTEN)}</ul>`;
    const l = D.byYear.get(year) || [], top = [...l].sort((a, b) => b.max - a.max).slice(0, 3);
    return `<p class="st-line"><b>${l.length} storms</b> in ${year}${year === D.last && D.end < `${year}-12-31` ? " so far" : ""}, ${l.filter(s => s.max >= 64).length} of them with hurricane winds</p><ul class="st-key">${swatches(CLASS)}</ul>
      ${top.length ? `<div class="st-top"><span>Strongest</span>${top.map(s => `<button type="button" data-storm="${s.i}">${esc(s.name || "Unnamed")}<small>${kmh(s.max)} km/h</small></button>`).join("")}</div>` : ""}`;
  }
  MODES.push({
    id: "storms", noRows: true, quiet: false, noNames: true, label: "Storms", title: "Hurricanes, typhoons and cyclones", anywhere: true, tapInfo: true,
    legend: [...OFTEN, { key: "l", label: "Land", color: "var(--storm-land)" }],
    get keyRows() { return (by === "month" ? OFTEN.slice().reverse() : CLASS).map(c => ({ ...c, label: { "Every 3 years or more often": "Often", "Every 3 to 5 years": "Regular", "Every 5 to 10 years": "Now and then", "Less often": "Rare" }[c.label] || c.label, n: 1 })); },
    get header() { return `<div class="st-legend">${header()}</div>`; },
    classify(c) { if (!c) return null; const r = by === "month" && rowOf(c.id); return (r && often(r[month] / D.years)?.key) || "l"; },
    value(c) { const r = c && rowOf(c.id); return !D ? null : !r ? "No tropical storms" : by === "month" ? inMonth(r, month) : season(r); },
    tip(c) { const r = rowOf(c.id); return r ? (by === "month" ? `<br><span class="tt-value">${season(r)}</span>` : "") + bars(r) : ""; },
    hover, hash(p) { p.set("st", by === "month" ? `m${month + 1}` : year); },
    note: `Tropical storms are the same thing everywhere. They are called hurricanes in the Atlantic and the eastern Pacific, typhoons in the western Pacific and cyclones in the Indian Ocean and the South Pacific. They need warm water, so every ocean has its own season. North of the equator they turn against the clock, south of it with the clock. In the Month view a coast glows by how many of the years since 1980 had a storm close by in that month. "Close" is not "hit", and a month without colour is no promise. The figures for a country count its whole coast, so look at the glow for the part you want to visit. Check the forecast before you travel.`,
  });
  MAP_INFO.storms = { what: "The paths of all tropical storms with winds of 63 km/h or more.", src: "NOAA, IBTrACS v04r01: tracks of the US National Hurricane Center and Joint Typhoon Warning Center (public domain)", url: "https://www.ncei.noaa.gov/products/international-best-track-archive", ed: "1980 to today, newest storms provisional", taken: "2026-12-27" };
  for (const w of ["storm", "storms", "hurricane", "hurricanes", "typhoon", "typhoons", "cyclone", "cyclones", "storm season", "hurricane season", "typhoon season"]) V10.ALIAS[w] = "storms";

  // ---- the graphics chip --------------------------------------------------------------------------------------------------------
  // a place on Earth -> canvas pixels, the same three projections as LIVING.GLSL the other way round
  const PROJ = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uMid, uTurn; uniform float uScale, uDpr, uCopy; uniform highp int uKind;
  vec3 proj(vec2 p) {   // z: 1 in the middle of the globe, below 0 on its far side
    if (uKind == 2) {
      float l = p.x - uTurn.x, s = sin(p.y), c = cos(p.y), s0 = sin(uTurn.y), c0 = cos(uTurn.y);
      return vec3(uMid + uScale * vec2(c * sin(l), -(c0 * s - s0 * c * cos(l))), s0 * s + c0 * c * cos(l));
    }
    if (uKind == 1) return vec3(uMid.x + uCopy + uScale * p.x, uMid.y - uScale * log(tan(.785398163 + p.y / 2.)), 1.);
    const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
    float t = asin(M * sin(p.y)), t2 = t * t, t6 = t2 * t2 * t2;
    return vec3(uMid.x + uCopy + uScale * p.x * cos(t) / (M * (A1 + 3. * A2 * t2 + t6 * (7. * A3 + 9. * A4 * t2))), uMid.y - uScale * t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)), 1.);
  }
  vec4 screen(vec2 px) { return vec4(px.x / uSize.x * 2. - 1., 1. - px.y / uSize.y * 2., 0., 1.); }`;
  const RAMP = `
  vec3 strength(float w) {
    vec3 c = mix(vec3(.16, .40, .58), vec3(.325, .74, .95), smoothstep(22., 40., w));
    c = mix(c, vec3(1., .863, .45), smoothstep(58., 70., w)); c = mix(c, vec3(1., .616, .26), smoothstep(90., 102., w));
    return mix(c, vec3(1., .30, .385), smoothstep(107., 119., w));
  }
  vec3 heat(float s) {
    vec3 c = mix(vec3(.10, .42, .46), vec3(.19, .72, .68), smoothstep(0., .08, s));
    c = mix(c, vec3(1., .863, .45), smoothstep(.07, .13, s)); c = mix(c, vec3(1., .616, .26), smoothstep(.17, .23, s));
    return mix(c, vec3(1., .30, .385), smoothstep(.29, .37, s));
  }`;
  // ribbons: one piece per step of a track. a..d are four points in a row; the piece goes from b to c, its corners follow the bends
  const LINE_V = PROJ + `
  layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec4 c; layout(location = 3) in vec4 d;   // lon, lat, hour, storm
  layout(location = 4) in vec2 vb; layout(location = 5) in vec2 vc;   // wind and "ordinary low" (tracks), years in this and the last month (coast)
  uniform float uWide, uGlow, uPick, uCoast, uTurnTo, uRound;
  out vec2 value; out float side, hour, half_, front, lon, along; flat out float dim, len;
  void main() {
    gl_Position = vec4(2., 2., 0., 1.); value = vec2(0.); side = hour = half_ = front = lon = along = len = 0.; dim = 1.;
    if (b.w != c.w) return;
    vec3 B = proj(b.xy), C = proj(c.xy); if (B.z < -.02 && C.z < -.02) return;
    vec2 A = a.w == b.w ? proj(a.xy).xy : B.xy, E = d.w == c.w ? proj(d.xy).xy : C.xy;
    vec2 u = C.xy - B.xy; if (dot(u, u) < 1e-6) return; u = normalize(u);
    bool end = (gl_VertexID & 2) == 2; side = (gl_VertexID & 1) == 1 ? 1. : -1.;
    vec2 q = end ? E - C.xy : B.xy - A; q = dot(q, q) < 1e-6 ? u : normalize(q);
    vec2 t = u + q; t = dot(t, t) < .3 ? u : normalize(t);
    vec2 n = vec2(-t.y, t.x); n /= max(.6, dot(n, vec2(-u.y, u.x)));
    vec3 P = end ? C : B; value = end ? vc : vb; hour = end ? c.z : b.z; front = P.z; lon = end ? c.x : b.x;
    float w = uCoast > .5 ? mix(value.y, value.x, uTurnTo) : value.x;
    float grow = uCoast > .5 ? .55 + 1.5 * smoothstep(0., .4, w) : .62 + .95 * smoothstep(34., 135., w);
    half_ = uWide * grow * uDpr; side *= half_ + uGlow * grow * uDpr;
    dim = uPick < 0. ? 1. : uPick == b.w ? 1.5 : .22;
    vec2 at_ = P.xy + n * side;
    if (uRound > .5) {   // round at both ends instead: pieces shorter than they are wide (bays, storms standing still) melt into one line
      len = distance(B.xy, C.xy); float pad = abs(side); along = end ? len + pad : -pad; at_ = B.xy + u * along + vec2(-u.y, u.x) * side;
    }
    gl_Position = screen(at_);
  }`;
  const LINE_F = `#version 300 es
  precision highp float;
  in vec2 value; in float side, hour, half_, front, lon, along; flat in float dim, len;
  uniform float uNow, uRest, uAlpha, uGlow, uDpr, uCoast, uTurnTo, uMonth, uFlow, uRound; uniform highp int uKind;
  out vec4 o;` + RAMP + `
  void main() {
    if (uKind != 2 && abs(lon) > 3.14160) discard;
    float d = uRound > .5 ? length(vec2(side, along - clamp(along, 0., len))) : abs(side), core = 1. - smoothstep(half_ - .7, half_ + .7, d), halo = exp(-pow(max(0., d - half_) / (uGlow * uDpr * .42), 2.));
    float edge = uKind == 2 ? smoothstep(-.01, .22, front) : 1.; vec3 c; float a;
    if (uCoast > .5) {
      float s = mix(value.y, value.x, uTurnTo); if (s < .004) discard;
      c = heat(s); a = (core + halo * .5 * smoothstep(.02, .3, s)) * smoothstep(0., .06, s) * (.45 + .55 * smoothstep(.03, .25, s));
    } else {
      if (hour > uNow) discard;
      float w = value.x; c = mix(strength(w), vec3(.42, .52, .64), value.y * .8);
      if (uMonth > .5) {   // light runs along the tracks
        float f = fract(hour / 168. - uFlow); f = f * f * f * f;
        c = mix(mix(c, vec3(.36, .62, .95), .55), vec3(.80, .92, 1.), f * .45); a = core * (.07 + .09 * smoothstep(50., 120., w) + .42 * f) + halo * (.008 + .07 * f);
      } else {
        float fresh = exp(-(uNow - hour) / 70.), low = mix(1., .45, value.y) * (.55 + .45 * smoothstep(25., 60., w));
        a = (core * mix(.42 + .58 * fresh, .86, uRest) + halo * mix(.10 + .5 * fresh, .26, uRest)) * low; c += .25 * fresh * (1. - uRest) * core;
      }
    }
    a = clamp(a * uAlpha * edge * dim, 0., 1.); c = min(c, 1.); o = vec4(c * a, a);
  }`;
  // the storms: a disc of cloud, wound up around an eye
  const SPIN_V = PROJ + `
  layout(location = 0) in vec4 a; layout(location = 1) in vec3 b;   // lon, lat, radius in canvas pixels, wind; how clear, seed, storm
  uniform float uPick;
  out vec2 p; flat out float wind, clear, seed, south, r;
  void main() {
    p = vec2((gl_VertexID & 1) == 1 ? 1. : -1., (gl_VertexID & 2) == 2 ? 1. : -1.);
    vec3 C = proj(a.xy); vec2 e = vec2(1., 0.), n = vec2(0., -1.);
    if (uKind == 2) {   // lying flat on the ball
      float d = .01; e = (proj(a.xy + vec2(d / max(.2, cos(a.y)), 0.)).xy - C.xy) / (d * uScale); n = (proj(a.xy + vec2(0., d)).xy - C.xy) / (d * uScale);
    }
    wind = a.w; clear = b.x * (uPick < 0. || uPick == b.z ? 1. : .25) * (uKind == 2 ? smoothstep(.0, .25, C.z) : 1.); seed = b.y; south = a.y < 0. ? 1. : 0.; r = a.z;
    gl_Position = clear <= 0. || C.z < 0. ? vec4(2., 2., 0., 1.) : screen(C.xy + (e * p.x + n * p.y) * a.z);
  }`;
  const SPIN_F = `#version 300 es
  precision highp float;
  in vec2 p; flat in float wind, clear, seed, south, r; uniform float uSpin, uDpr; out vec4 o;` + RAMP + `
  float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 q) { vec2 i = floor(q), f = q - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 q) { return noise(q) * .52 + noise(q * 2.13 + 7.) * .28 + noise(q * 4.4 + 3.) * .2; }
  void main() {
    vec2 q = p; if (south > .5) q.x = -q.x;
    float d = length(q); if (d > 1.) discard;
    float power = smoothstep(34., 125., wind), th = atan(q.y, q.x), lr = log(d + .045);
    float turn = th - uSpin * (1. + .5 * power) + seed + lr * mix(1.7, 2.5, power);      // arms wind inwards against the clock
    vec2 s = d * vec2(cos(turn), sin(turn));                                       // the same place in the wound-up cloud
    float n = fbm(s * 5.5 + seed * 9.), arms = .5 + .5 * cos(turn * 2. + (n - .5) * 2.6), thin = .5 + .5 * cos(turn * 5. + n * 3.);
    float reach = 1. - smoothstep(.45, 1., d + (n - .5) * .3);
    float body = 1. - smoothstep(.10 + .12 * power, .46 + .10 * power, d + (n - .5) * .16);        // the dense middle
    float cloud = clamp(body * (.82 + .3 * n) + reach * pow(arms, 1.6) * (.55 + .55 * n) + reach * thin * .16, 0., 1.);
    float eye = smoothstep(75., 100., wind) * (1. - smoothstep(.035, .075, d));
    cloud *= 1. - eye * .92;
    float light = .74 + .26 * smoothstep(.25, .75, n + arms * .25) - .28 * smoothstep(.5, 1., d);
    vec3 tint = strength(wind), c = mix(vec3(.93, .97, 1.) * light, tint, .16 + .30 * smoothstep(.2, .8, d));
    float halo = exp(-d * d * 5.) * .55 * (1. - smoothstep(.7, 1., d));
    float a = cloud * .95; vec3 col = c * a + tint * halo * (1. - a); a += halo * (1. - a) * .8;
    col = mix(col, vec3(.03, .06, .12), eye * .9); a = max(a, eye * .95);
    o = vec4(col, max(a, max(col.r, max(col.g, col.b)))) * clear;
  }`;

  // around the globe: a thin shell of air and faint stars, as on the other moving maps
  const AIR_V = `#version 300 es
  void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
  const AIR_F = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uMid; uniform float uScale, uDpr; out vec4 o;
  float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); float h = (length(px - uMid) - uScale) / uDpr;
    if (h < 0.) {   // the edge of the ball shines a little, its middle catches some light
      float q = 1. + h * uDpr / uScale, z = sqrt(max(0., 1. - q * q)), a = .42 * pow(1. - z, 3.) + .07 * z;
      o = vec4(vec3(.30, .54, 1.) * a, a); return;
    }
    float a = .62 * exp(-h / 5.) + .26 * exp(-h / 30.);
    vec2 c = floor(px / (3. * uDpr)), m = (fract(px / (3. * uDpr)) - .5) * 3.; float n = hash(c);
    float star = step(.9955, n) * smoothstep(1.1, .2, length(m)) * (.25 + .6 * hash(c + 7.)) * smoothstep(6., 40., h);
    o = vec4(vec3(.40, .66, 1.) * a + vec3(.85, .9, 1.) * star, max(a, star));
  }`;

  let gl = null, P = null, L = null, spins = null, coast = null, meshes = [], old = null, fade = 1, turned = 1, flow = 0, spin = 0;
  function setup() {
    gl = L.cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    const line = LIVING.program(gl, LINE_V, LINE_F), storm = LIVING.program(gl, SPIN_V, SPIN_F), air = LIVING.program(gl, AIR_V, AIR_F);
    if (!line || !storm || !air) { gl = null; return false; }
    P = { line, storm, air }; meshes = []; old = coast = null;
    spins = { vao: gl.createVertexArray(), buf: gl.createBuffer(), data: new Float32Array(7 * 220) };
    gl.bindVertexArray(spins.vao); gl.bindBuffer(gl.ARRAY_BUFFER, spins.buf); gl.bufferData(gl.ARRAY_BUFFER, spins.data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 3, 16]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); gl.vertexAttribDivisor(i, 1); });
    gl.enable(gl.BLEND);
    return true;
  }
  // points [lon, lat (radians), hour, storm, value, value] -> something to draw; a storm of its own number separates the lines
  function mesh(a, usage) {
    const n = a.length / 6, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a, usage || gl.STATIC_DRAW);
    [[0, 4, 0], [1, 4, 24], [2, 4, 48], [3, 4, 72], [4, 2, 40], [5, 2, 64]].forEach(([i, size, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 24, off); gl.vertexAttribDivisor(i, 1); });
    return { vao, buf, n: Math.max(0, n - 3) };
  }
  // the tracks, rounded: `fine` points per six hours. `only`: hours that count (one month). Tracks over the date line are there twice.
  function tracks(list, fine, only) {
    const out = [-9, -9, 0, -1, 0, 0];
    for (const s of list) {
      const pts = [];
      let gap = 0;
      for (let k = 0; k < s.n - 1; k++) {
        if (only && !only(s.start + k * 6)) { if (pts.length && pts[pts.length - 1]) pts.push(null); continue; }
        for (let f = (pts.length && pts[pts.length - 1] ? 1 : 0); f <= fine; f++) { const h = s.start + (k + f / fine) * 6, q = at(s, h), l = pts[pts.length - 1]; if (!l || Math.hypot(q.lon - l[0], q.lat - l[1]) > .1) pts.push([q.lon, q.lat, h, q.w, q.low]); }
      }
      const real = pts.filter(Boolean); if (real.length < 2) continue;
      const lo = d3.min(real, q => q[0]), hi = d3.max(real, q => q[0]);
      for (const shift of [0, 360, -360]) {
        if (lo + shift > 180 || hi + shift < -180) continue;
        for (const q of pts) { if (!q) gap += .001; else out.push((q[0] + shift) * RAD, q[1] * RAD, q[2], s.i, q[3], q[4]); if (!q) out.push(-9, -9, 0, -2 - gap, 0, 0); }
        out.push(-9, -9, 0, -1, 0, 0);
      }
    }
    out.push(-9, -9, 0, -1, 0, 0);
    return new Float32Array(out);
  }
  const want = () => (by === "year" ? `y${year}` : `m${month}`);
  function current() {
    const key = want();
    if (meshes[0]?.key === key) return meshes[0];
    const a = by === "year" ? tracks(D.byYear.get(year) || [], 4) : tracks(D.storms.filter(s => { const y = dateOf(s.start).getUTCFullYear(); return y >= D.from && y <= D.to; }), 2, h => dateOf(h).getUTCMonth() === month);
    const m = mesh(a); m.key = key;
    if (old) drop(old);
    old = meshes[0] || null; meshes = [m]; fade = calm || !old ? 1 : 0;
    return m;
  }
  const drop = m => { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); };
  function coastMesh() {
    if (!coast) {
      let n = 0; const a = [-9, -9, 0, -1, 0, 0]; coast = { at: [] };
      for (const l of D.coast) { for (const [x, y] of l) { coast.at.push([a.length, x, y]); a.push(x * RAD, y * RAD, 0, n, 0, 0); } n++; a.push(-9, -9, 0, -1, 0, 0); }
      a.push(-9, -9, 0, -1, 0, 0); coast.a = new Float32Array(a); coast.month = -1;
    }
    if (coast.month !== month) {   // the old month stays next to the new one, so that the colours run from one to the other
      const first = coast.month < 0;
      for (const [i, x, y] of coast.at) { const v = nearAt(month, x, y) / D.years; coast.a[i + 5] = first ? 0 : coast.a[i + 4]; coast.a[i + 4] = v; }
      if (!coast.m) coast.m = mesh(coast.a, gl.DYNAMIC_DRAW); else { gl.bindBuffer(gl.ARRAY_BUFFER, coast.m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, coast.a); }
      coast.month = month; turned = calm ? 1 : 0;
    }
    return coast.m;
  }

  // the storms to show as clouds: while the year runs those that live at that hour, at rest each one at its strongest
  function clouds() {
    if (!D || by !== "year") return [];
    const l = D.byYear.get(year) || [];
    if (clock == null) return l.map(s => ({ s, lon: s.lon[s.peak], lat: s.lat[s.peak], w: s.max, show: Math.min(1, fade) * (s.max < 64 ? .8 : 1) }));
    const near = [...l, ...(D.byYear.get(year - 1) || []).slice(-6)];
    return near.filter(s => clock > s.start && clock < s.start + (s.n - 1) * 6).map(s => {
      const q = at(s, clock), age = clock - s.start, left = s.start + (s.n - 1) * 6 - clock;
      return { s, lon: q.lon, lat: q.lat, w: q.w, show: Math.min(1, age / 24, left / 30) * (1 - .55 * q.low) };
    });
  }
  // nearly true to size: a storm reaches 300 to 700 km from its middle, and never gets smaller than a finger can see
  const radius = (w, v) => { const f = v.globe ? 1 : v.kind === 1 ? 1.1 : 1; return Math.max((8 + 9 * Math.min(1, Math.max(0, w - 34) / 100)) * v.dpr, (300 + Math.min(110, Math.max(0, w - 34)) * 3.6) / 6371 * v.scale * f * (clock == null ? .82 : 1)); };

  function draw(v) {
    names(v);
    if (!gl || !D) return;
    const cur = current(), now = clock ?? 1e9, shown = clouds();
    gl.viewport(0, 0, v.w, v.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const use = p => { gl.useProgram(p.p); const U = p.U; LIVING.place(gl, U, v); gl.uniform1f(U.uPick, pick); return U; };
    if (v.globe) { use(P.air); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); }
    // light adds up, but never beyond white
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = use(P.line), big = Math.min(1.9, Math.pow(v.zoom, .35));
    // a year and the coasts: round pieces, the brightest light counts. A month: thousands of thin lines whose light adds up
    const ribbon = (m, alpha, monthly, coastal, till) => {
      gl.uniform1f(U.uRound, monthly ? 0 : 1); gl.blendEquation(monthly ? gl.FUNC_ADD : gl.MAX);
      gl.uniform1f(U.uMonth, monthly ? 1 : 0); gl.uniform1f(U.uCoast, coastal ? 1 : 0); gl.uniform1f(U.uAlpha, alpha); gl.uniform1f(U.uNow, till); gl.uniform1f(U.uRest, rest);
      gl.uniform1f(U.uWide, (coastal ? .85 : monthly ? .62 : .95) * big); gl.uniform1f(U.uGlow, (coastal ? 6 : monthly ? 3 : 5.5) * big); gl.uniform1f(U.uTurnTo, turned); gl.uniform1f(U.uFlow, flow);
      gl.bindVertexArray(m.vao);
      for (const x of v.copies) { gl.uniform1f(U.uCopy, x); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); }
    };
    if (old && fade < 1) ribbon(old, 1 - fade, old.key[0] === "m", false, 1e9);
    ribbon(cur, fade, by === "month", false, now);
    if (by === "month") ribbon(coastMesh(), 1, false, true, 1e9);
    gl.blendEquation(gl.FUNC_ADD);
    if (shown.length) {
      const S = use(P.storm), a = spins.data; let n = 0;
      shown.sort((p, q) => p.w - q.w);
      for (const c of shown.slice(-220)) { a.set([((c.lon + 540) % 360 - 180) * RAD, c.lat * RAD, radius(c.w, v), c.w, c.show, c.s.i % 6.283, c.s.i], n); n += 7; }
      gl.bindVertexArray(spins.vao); gl.bindBuffer(gl.ARRAY_BUFFER, spins.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n);
      gl.uniform1f(S.uSpin, spin); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const x of v.copies) { gl.uniform1f(S.uCopy, x); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / 7); }
    }
  }

  // ---- names of the strongest storms --------------------------------------------------------------------------------------------------
  const nameCv = document.createElement("canvas"), g = nameCv.getContext("2d");
  nameCv.id = "storm-names"; nameCv.className = "living-view"; nameCv.hidden = true; nameCv.setAttribute("aria-hidden", "true");
  function names(v) {
    if (nameCv.width !== v.w || nameCv.height !== v.h) { nameCv.width = v.w; nameCv.height = v.h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, v.w, v.h);
    if (!D || by !== "year") return;
    const d = v.dpr, taken = [], most = Math.round((v.W < 700 ? 7 : 13) * Math.min(3, Math.sqrt(v.zoom))); let n = 0;
    g.font = `600 ${11.5 * d}px system-ui, -apple-system, "Segoe UI", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 3 * d;
    const l = clouds().filter(c => c.s.name && (c.s.i === pick || c.w >= (v.zoom > 3 ? 34 : 64)) && c.show > .3).sort((p, q) => (q.s.i === pick) - (p.s.i === pick) || q.w - p.w);
    for (const c of l) {
      if (n >= most) break;
      const p = v.at([c.lon, c.lat]); if (!p) continue;
      const w = g.measureText(c.s.name).width / 2 + 4 * d, r = radius(c.w, v) * .62 + 9 * d; let any = false;
      for (const x of v.copies) {
        const X = p[0] + x, Y = p[1] + r, box = [X - w, Y - 8 * d, X + w, Y + 8 * d];
        if (box[2] < 0 || box[0] > v.w || Y < 0 || Y > v.h || taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
        taken.push(box); any = true;
        g.globalAlpha = Math.min(1, c.show) * (pick < 0 || pick === c.s.i ? 1 : .35); g.strokeStyle = "rgba(4, 12, 26, .8)"; g.fillStyle = "#f3f7ff"; g.strokeText(c.s.name, X, Y); g.fillText(c.s.name, X, Y);
      }
      if (any) n++;
    }
    g.globalAlpha = 1;
  }

  // ---- the pointer: which storm is this? ---------------------------------------------------------------------------------------------
  function hover(ll, c) {
    const s = ll && D && L.on && !(c && by === "month") ? stormAt(ll) : null;   // Month: a thousand tracks lie over the land, there the country's season is what counts
    if ((s ? s.s.i : -1) !== pick) { pick = s ? s.s.i : -1; L.frame(); }
    if (s) {
      const { s: st, k } = s, cat = category(st.max);
      return `<strong>${esc(nameOf(st))}</strong> <span class="tt-value">${day(st.start)} to ${day(st.start + (st.n - 1) * 6, true)}</span><br>` +
        `<span class="tt-value"><i class="st-dot" style="background:${colorOf(st.max)}"></i>At its strongest ${kmh(st.max)} km/h${cat ? `, category ${cat}` : ""}<br><i class="st-dot" style="background:${colorOf(st.w[k])}"></i>Here ${kmh(st.w[k])} km/h on ${day(st.start + k * 6)}${st.low[k] ? ", no longer tropical" : ""}</span>`;
    }
    if (!c || !D) return null;
    const part = APP.shapes.find(d => d.properties.id === c.id && d.properties.part !== c.id && d3.geoContains(d, ll))?.properties;   // a territory has its own season
    if (!part) return null;
    const r = rowOf(part.part);
    return `<strong>${esc(c.name)}</strong> <span class="tt-value">(${esc(part.partName || "")})</span><br><span class="tt-value">${r ? (by === "month" ? inMonth(r, month) + "<br>" : "") + season(r) : "No tropical storms"}</span>${r ? bars(r) : ""}`;
  }
  function stormAt(ll) {
    const v = LIVING.view(L.cv), m = v && v.at(ll); if (!m) return null;
    const far = (APP.phone ? 16 : 9) * v.dpr, deg = Math.max(1, far / v.scale / RAD * 2.5) + 3, wide = deg / Math.max(.3, Math.cos(ll[1] * RAD));
    let best = far, out = null;
    const list = by === "year" ? clock == null ? D.byYear.get(year) || [] : (D.byYear.get(year) || []).filter(s => s.start < clock) : D.storms;
    for (const s of list) for (let k = 0; k < s.n - 1; k++) {
      if (Math.abs(s.lat[k] - ll[1]) > deg || Math.abs(((s.lon[k] - ll[0]) % 360 + 540) % 360 - 180) > wide) continue;
      const h = s.start + k * 6; if (by === "month" ? dateOf(h).getUTCMonth() !== month : clock != null && h > clock) continue;
      const a = v.at([s.lon[k], s.lat[k]]), b = v.at([s.lon[k + 1], s.lat[k + 1]]); if (!a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) > 400 * v.dpr) continue;
      const x = b[0] - a[0], y = b[1] - a[1], f = Math.max(0, Math.min(1, ((m[0] - a[0]) * x + (m[1] - a[1]) * y) / (x * x + y * y || 1))), dist = Math.hypot(a[0] + f * x - m[0], a[1] + f * y - m[1]);
      if (dist < best) { best = dist; out = { s, k: f > .5 ? k + 1 : k }; }
    }
    if (!out) for (const c of clouds()) {   // not on a track, but on a cloud
      const p = v.at([c.lon, c.lat]), d = p && Math.hypot(p[0] - m[0], p[1] - m[1]), r = radius(c.w, v) * .55;
      if (p && d < r && d < (out?.d ?? 1e9)) out = { s: c.s, d, k: clock == null ? c.s.peak : Math.round((clock - c.s.start) / 6) };
    }
    return out;
  }
  document.getElementById("map").addEventListener("mouseleave", () => { if (pick >= 0) { pick = -1; L.frame(); } });

  // ---- time ----------------------------------------------------------------------------------------------------------------------------
  // The loop only passes on the time while the map itself moves: then every step of the drag or glide draws the picture (LIVING.frame), so it never lags behind the borders.
  let loop = null, last = 0, drawn = 0, where = "", moved = 0;
  function tick() {
    const t = performance.now(), dt = Math.min(60, t - last); last = t;
    if (!L.on || L.away || document.hidden) return;
    const v = APP.view, r = APP.globe && APP.projection.rotate(), key = [v.x, v.y, v.k, APP.k, r].join();
    if (key !== where) { where = key; moved = t; }
    step(dt);
    if (t - moved < 40 && t - drawn < 60) return;
    if (!playing && !intro && fade >= 1 && turned >= 1 && t - drawn < 30) return;   // a quiet picture turns at 30 a second
    drawn = t; L.frame();
  }
  function step(dt) {
    spin += dt / 1000 * 1.5; flow = (flow + dt / 6500) % 1;
    if (fade < 1) fade = Math.min(1, fade + dt / 450); else if (old && gl) { drop(old); old = null; }
    if (turned < 1) turned = Math.min(1, turned + dt / 500);
    if (clock == null) { rest = Math.min(1, rest + dt / 700); return; }
    rest = 0; if (!playing && !intro) return;   // paused: the storms turn where they are
    const end = hoursOf(year + 1), until = Math.min(end, D.storms[D.storms.length - 1].start + 480);
    if (intro) clock += dt / 1000 * (end - hoursOf(year)) / 4.2;
    else {   // three to four days a second while a strong storm is alive, faster when the oceans are quiet
      const l = clouds(), top = d3.max(l, c => c.w) || 0;
      pace += ((l.length ? (top >= 96 ? 3.6 : top >= 64 ? 5.5 : 9) : 30) - pace) * Math.min(1, dt / 350);
      clock += dt / 1000 * pace * 24;
    }
    if (clock >= until) {
      if (intro || year >= D.last) { stop(); return; }
      year++; clock = hoursOf(year); sync(); APP.legend();
    }
    date();
  }
  let pace = 6, turnedTo = false;
  function play() {
    if (playing) { playing = false; L.o.bar.playing(false); clearInterval(months); return; }
    playing = true; L.o.bar.playing(true);
    if (by === "month") { clearInterval(months); months = setInterval(() => setMonth((month + 1) % 12), 1800); setMonth((month + 1) % 12); return; }
    if (intro || clock == null) { intro = false; clock = hoursOf(year); pace = 6; }
  }
  let months = 0;
  function stop() { playing = intro = false; clock = null; clearInterval(months); L.o.bar.playing(false); date(); }
  function setMonth(m) { month = m; sync(); APP.paint(); APP.writeHash(); L.frame(); }
  function setYear(y) { stop(); year = y; sync(); APP.legend(); APP.writeHash(); L.frame(); }
  function setBy(b) {
    if (b === by) return;
    stop(); by = b; pick = -1; limits(); sync(); APP.paint(); APP.writeHash(); L.frame();
    if (APP.state.selected) APP.renderCard();
  }

  // ---- the bar: Year or Month, the slider, the date while a year runs --------------------------------------------------------------------
  const bar = LIVING.slider({ min: 1980, max: NOW, value: year, cls: "storm-bar", label: "Year or month of the storms", play: "Play", ends: [1980, NOW],
    text: v => (by === "month" ? MON[v - 1].slice(0, 3) : String(v)), input: v => (by === "month" ? (clearInterval(months), playing = false, bar.playing(false), setMonth(v - 1)) : setYear(v)), toggle: play });
  const seg = document.createElement("div"); seg.className = "st-by"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Show the storms by");
  seg.innerHTML = `<button type="button" data-by="year">Year</button><button type="button" data-by="month">Month</button>`;
  bar.append(seg); seg.onclick = ev => { const b = ev.target.closest("[data-by]"); if (b) setBy(b.dataset.by); };
  const ends = bar.querySelectorAll(".yb-ends span"), mid = document.createElement("span"); mid.className = "st-date"; ends[0].after(mid);
  function limits() {
    const i = bar.querySelector("input"), a = by === "month" ? [1, 12] : [D?.from || 1980, D?.last || NOW];
    [i.min, i.max] = a; ends[0].textContent = by === "month" ? "Jan" : a[0]; ends[1].textContent = by === "month" ? "Dec" : a[1];
  }
  function sync() { bar.set(by === "month" ? month + 1 : year); seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.by === by)); date(); }
  function date() { const t = by === "year" && clock != null ? day(clock) : ""; if (mid.textContent !== t) mid.textContent = t; }

  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-storm]"); if (!b || !D) return;
    const s = D.storms[+b.dataset.storm]; if (clock != null) stop();
    pick = s.i; APP.flyTo([(s.lon[s.peak] + 540) % 360 - 180, s.lat[s.peak]], 3); L.frame();
  });
  function fromLink() {
    const h = new URLSearchParams(location.hash.slice(1)).get("st"); if (!h) return;
    if (/^m([1-9]|1[0-2])$/.test(h)) { by = "month"; month = +h.slice(1) - 1; } else if (/^(19[89]|20\d)\d$/.test(h)) { by = "year"; year = +h; }
  }
  fromLink();

  L = LIVING.layer({
    id: "storms", dark: true, bar, draw,
    show() {
      nameCv.hidden = false; fade = rest = 1; limits(); sync();
      loop = d3.timer(tick); last = performance.now();
      load().then(() => {
        if (!L.on) return;
        year = Math.max(D.from, Math.min(D.last, year)); limits(); sync();
        if (!gl && !setup()) window.V10?.toast("This browser can't draw the storms.");
        // the first time, the map turns to where the storms are: phones open on Europe and the globe on Africa, where hardly one goes
        if ((APP.globe || APP.phone) && !turnedTo && !window.SURPRISE?.current && !APP.state.selected && !APP.state.part && !document.body.classList.contains("map-moved")) APP.flyTo(by === "year" || (month > 4 && month < 11) ? (APP.globe ? [138, 20] : [126, 18]) : APP.globe ? [92, -14] : [70, -14], APP.globe ? 1 : 1.8, { jump: calm });
        turnedTo = true;
        if (by === "year" && !calm) { intro = true; clock = hoursOf(year); rest = 0; }
        APP.paint(); L.frame();
      }).catch(e => { console.warn("storms:", e); if (L.on) V10.toast("The storms could not be loaded. Check your connection."); });
    },
    hide() { nameCv.hidden = true; loop?.stop(); loop = null; stop(); pick = -1; },
    away() { nameCv.hidden = true; }, back() { nameCv.hidden = false; },
  });
  L.cv.after(nameCv);
  // phones may take the graphics memory away while the app is in the background
  L.cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; });
  L.cv.addEventListener("webglcontextrestored", () => { if (D && setup()) L.frame(); });

  // `run(ms)`: moves the time by hand (pictures, films)
  return { get state() { return { by, year, month, clock, playing, pick }; }, setBy, setYear, setMonth, play, load, run(ms) { step(ms); L.frame(); } };
})();
