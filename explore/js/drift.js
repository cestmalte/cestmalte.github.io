/* v0.17: Drifting continents (map id "drift"), built on js/living.js. The last 300 million years, from Pangaea to today.
   Today's land is cut into some 250 pieces that travelled on their own. For every moment each piece gets one turn around the middle
   of the Earth, and the graphics chip works backwards: which place of today does this pixel show? So coasts, colours and
   countries stay sharp at any time and zoom, on the globe and on both flat maps.
   Layers: ocean, shallow seas around the land, the ground under gaps between pieces, the land, borders; above that a flat canvas with names and
   the route of the country you tapped.
   Data: data/drift/ (scripts/build_drift.py). Plate model: Merdith et al. 2021 (CC BY 4.0). Ground: NASA Blue Marble. */
window.DRIFT = (() => {
  const RAD = Math.PI / 180, KM = 6371, OLD = 300, HALO = 420, esc = s => Card.esc(s), calm = LIVING.calm;
  const small = () => matchMedia("(max-width: 760px)").matches;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  // ---- what happened when (million years ago) --------------------------------------------------------------------------------
  // Limits of the periods: International Chronostratigraphic Chart 2024
  const AGES = [["Permian", 300, 251.9, "#e2604a"], ["Triassic", 251.9, 201.4, "#9a57ab"], ["Jurassic", 201.4, 143.1, "#3fb0c4"], ["Cretaceous", 143.1, 66, "#86bf62"], ["Paleogene", 66, 23, "#eda05f"], ["Neogene", 23, 0, "#f1dc5a"]];
  const TOLD = [
    [300, "Pangaea", "Most land on Earth is one continent. You could walk from Canada to Australia."],
    [252, "The great dying", "Volcanoes in Siberia change the climate. Most species in the sea die out."],
    [246, "Life recovers", "It takes millions of years until forests and coral reefs are back."],
    [232, "The first dinosaurs", "They spread over all of Pangaea on foot: no ocean is in their way."],
    [201, "Pangaea tears open", "Between Africa and North America the ground splits. The Atlantic Ocean begins here."],
    [165, "North and south drift apart", "A young ocean separates North America from Africa and South America."],
    [130, "Africa and South America part", "The South Atlantic opens from the south, like a zip."],
    [105, "The last bridge breaks", "Brazil and West Africa lose touch. Their coasts still fit together today."],
    [88, "India sets off", "It leaves Madagascar behind and hurries north, faster than any large piece of land today."],
    [66, "The asteroid", "It strikes Mexico's Yucatán coast. The large dinosaurs die out."],
    [61, "The mammals' turn", "With the large dinosaurs gone, small mammals grow and spread. India is still an island."],
    [50, "India meets Asia", "The crash begins to push up the Himalayas. They are still growing."],
    [34, "Antarctica freezes", "Alone at the South Pole, with an ocean all around it, it turns to ice."],
    [22, "Arabia leaves Africa", "The Red Sea opens between them, and it is still getting wider."],
    [12, "Iceland grows from the sea", "Volcanoes build it where the Atlantic keeps splitting."],
    [3.5, "The Americas join", "Panama closes the gap, and animals wander between north and south."],
    [0.4, "Today", "The continents still move, about as fast as your fingernails grow."],
  ];
  const told = t => { let e = TOLD[0]; for (const x of TOLD) if (t <= x[0] + .01) e = x; return e; };
  const age = t => AGES.find(a => t > a[2]) || AGES.at(-1);
  const ago = t => (t < .5 ? "Today" : `${t < 10 ? Math.round(t) || 1 : Math.round(t)} million years ago`);

  // ---- state -----------------------------------------------------------------------------------------------------------------
  let t = 0, D = null, gl = null, P = null, ready = null, sel = null, over = null, wanted = null;
  let going = null;        // "back" = the way to Pangaea when the map opens, "wait", "on" = playing
  let from = 0, since = 0, anyBeen = false, bornNow = 0;
  const N = () => D.pieces;

  // ---- numbers ---------------------------------------------------------------------------------------------------------------
  let Q, turn, alpha, ids, IW = 2048, IH = 1024, parts, byLand = new Map(), places = null;
  async function numbers() {
    const [j, b, pl] = await Promise.all([fetch("data/drift/drift.json"), fetch("data/drift/drift.bin"), fetch("data/places.json")]);
    if (!j.ok || !b.ok) throw new Error("drift data");
    D = await j.json(); const buf = await b.arrayBuffer(); places = pl.ok ? await pl.json() : { labels: {} };
    let at = 0; const take = (T, n) => { const a = new T(buf, at, n); at += n * T.BYTES_PER_ELEMENT; return a; };
    Q = take(Int16Array, D.pieces * D.times * 4);
    D.ownP = take(Uint16Array, D.cells); D.ownC = take(Uint16Array, D.cells); D.unP = take(Uint16Array, D.under); D.unC = take(Uint16Array, D.under);
    D.seg = take(Int16Array, D.lines * 4); D.segP = take(Uint16Array, D.lines); D.segC = take(Uint8Array, D.lines * 2);
    turn = new Float32Array(D.pieces * 4); alpha = new Float32Array(D.pieces);
    parts = D.parts.map(p => p.split("/"));
  }
  // how piece p (from 0) is turned at time x; out = [w, x, y, z]
  function quat(p, x, out, o) {
    const f = clamp(x / D.step, 0, D.times - 1), i = Math.min(D.times - 2, Math.floor(f)), u = f - i, a = (p * D.times + i) * 4;
    let l = 0;
    for (let k = 0; k < 4; k++) { const v = Q[a + k] * (1 - u) + Q[a + 4 + k] * u; out[o + k] = v; l += v * v; }
    l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) out[o + k] *= l;
  }
  const shown = (p, x) => (D.born[p] > OLD ? 1 : ease((D.born[p] - x) / Math.max(2, D.born[p] * .12)));   // young land rises out of the sea
  function move() { for (let p = 0; p < N(); p++) { quat(p, t, turn, p * 4); alpha[p] = shown(p, t); } }
  const vec = ([x, y]) => [Math.cos(y * RAD) * Math.cos(x * RAD), Math.cos(y * RAD) * Math.sin(x * RAD), Math.sin(y * RAD)];
  const place = v => [Math.atan2(v[1], v[0]) / RAD, Math.asin(clamp(v[2], -1, 1)) / RAD];
  function spin(q, o, v, s = 1) {   // s = -1: the other way round
    const w = q[o], x = q[o + 1] * s, y = q[o + 2] * s, z = q[o + 3] * s, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
  }
  const pixel = ll => Math.min(IH - 1, Math.floor((90 - ll[1]) / 180 * IH)) * IW + Math.min(IW - 1, Math.max(0, Math.floor((ll[0] + 180) / 360 * IW)));
  const pieceAt = ll => ids.piece[pixel(ll)] - 1;
  const tmp = new Float32Array(4);
  function wasAt(ll, x, p = pieceAt(ll)) { if (p < 0) return null; quat(p, x, tmp, 0); return place(spin(tmp, 0, vec(ll))); }
  // the piece and the place of today under a point of the old map; null = sea
  function under(ll) {
    const v = vec(ll);
    for (let p = N() - 1; p >= 0; p--) {
      if (alpha[p] < .5) continue;
      const now = place(spin(turn, p * 4, v, -1)), i = pixel(now);
      if (ids.piece[i] === p + 1 && ids.land[i]) return { p, ll: now, c: ids.country[i] - 1 };
    }
    return null;
  }
  const been = i => { const [id, part] = parts[i], T = window.TERR; return part !== id && T?.separate && T.has(part) ? T.been(part) : !!COUNTRIES[id]?.visited; };

  // ---- pictures and the graphics chip -------------------------------------------------------------------------------------------
  const picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const load = () => (ready ||= Promise.all([numbers(), picture("data/drift/ids.webp"), picture("data/drift/coast.webp"), picture("data/drift/earth-s.webp")])
    .then(([, a, b, c]) => { read(a, b); return [a, b, c]; }).catch(e => { ready = null; throw e; }));
  function read(a, b) {   // which piece and country lies where, for taps and names
    const c = document.createElement("canvas"); c.width = IW; c.height = IH;
    const g = c.getContext("2d", { willReadFrequently: true, colorSpace: "srgb" }); g.imageSmoothingEnabled = false; g.drawImage(a, 0, 0, IW, IH);
    const x = g.getImageData(0, 0, IW, IH).data; g.drawImage(b, 0, 0, IW, IH); const y = g.getImageData(0, 0, IW, IH).data, n = IW * IH;
    ids = { piece: new Uint8Array(n), country: new Uint8Array(n), land: new Uint8Array(n) };
    for (let i = 0; i < n; i++) { ids.piece[i] = x[i * 4]; ids.country[i] = x[i * 4 + 1]; ids.land[i] = y[i * 4] >= 128 ? 1 : 0; }
    // some points on the edge of every country: enough to tell who its neighbours were
    byLand = new Map(); const seen = new Map();
    for (let r = 1; r < IH - 1; r++) for (let s = 1; s < IW - 1; s++) {
      const i = r * IW + s; if (!ids.land[i]) continue;
      const k = ids.country[i]; if (ids.country[i - 1] === k && ids.country[i + 1] === k && ids.country[i - IW] === k && ids.country[i + IW] === k && ids.land[i - 1] && ids.land[i + 1] && ids.land[i - IW] && ids.land[i + IW]) continue;
      const id = parts[k - 1]?.[0]; if (!id || parts[k - 1][1] !== id) continue;
      const n = (seen.get(id) || 0) + 1; seen.set(id, n);
      if (!byLand.has(id)) byLand.set(id, []); byLand.get(id).push([ids.piece[i] - 1, (s + .5) / IW * 360 - 180, 90 - (r + .5) / IH * 180]);
    }
    for (const [id, l] of byLand) { const step = Math.max(1, l.length / 70), o = []; for (let i = 0; i < l.length; i += step) { const q = l[Math.floor(i)]; o.push({ p: q[0], v: vec([q[1], q[2]]) }); } byLand.set(id, o); }
  }

  const COMMON = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uTurn2;   // per piece: its turn (row 0), how much of it is there (row 1)
  uniform float uTime, uCopy;
  vec4 turnOf(int p) { return texelFetch(uTurn2, ivec2(p - 1, 0), 0); }
  float bornOf(int p) { return texelFetch(uTurn2, ivec2(p - 1, 1), 0).r; }
  vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.yzw, cross(q.yzw, v) + q.x * v); }
  float latOf(vec3 v) { return atan(v.z, length(v.xy)); }   // asin is too rough close to the poles
  vec3 dir(vec2 ll) { return vec3(cos(ll.y) * cos(ll.x), cos(ll.y) * sin(ll.x), sin(ll.y)); }
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = x - i; f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return .5 * noise(p) + .25 * noise(p * 2.03) + .125 * noise(p * 4.1) + .0625 * noise(p * 8.3); }
  vec3 ocean(vec3 P, float n) { return mix(vec3(.018, .085, .185), vec3(.03, .145, .27), n * 1.15) * (1. - .28 * P.z * P.z); }
  `;
  // from a place on the old Earth to canvas pixels; w < 0: behind the globe
  const AHEAD = `
  vec2 onto(vec3 v, float mid, out float front) {
    front = 1.;
    if (uKind == 2) {
      float cl = cos(uTurn.x), sl = sin(uTurn.x), cp = cos(uTurn.y), sp = sin(uTurn.y);
      vec3 a = vec3(cl * v.x + sl * v.y, -sl * v.x + cl * v.y, v.z);
      front = cp * a.x + sp * a.z;
      vec2 q = vec2(a.y, cp * a.z - sp * a.x);
      if (front < 0.) q = q / max(length(q), 1e-4) * (1. - front);
      return uMid + uScale * vec2(q.x, -q.y);
    }
    float lon = atan(v.y, v.x), lat = latOf(v);
    lon = mid + mod(lon - mid + PI, 2. * PI) - PI;
    if (uKind == 1) { lat = clamp(lat, -1.53, 1.53); return uMid + uScale * vec2(lon, -log(tan(PI / 4. + lat / 2.))) + vec2(uCopy, 0.); }
    const float M = .8660254038, A1 = 1.340264, A2 = -.081106, A3 = .000893, A4 = .003796;
    float l = asin(M * sin(lat)), l2 = l * l, l6 = l2 * l2 * l2;
    return uMid + uScale * vec2(lon * cos(l) / (M * (A1 + 3. * A2 * l2 + l6 * (7. * A3 + 9. * A4 * l2))), -l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2))) + vec2(uCopy, 0.);
  }
  vec4 clip(vec2 px) { return vec4(px.x / uSize.x * 2. - 1., 1. - px.y / uSize.y * 2., 0., 1.); }`;

  const FULL = `#version 300 es
  void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
  const SEA = COMMON + LIVING.GLSL + `
  out vec4 o;
  float star(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); float lon, lat, z;
    vec3 night = vec3(.012, .022, .045);
    if (!where(px, lon, lat, z)) {
      if (uKind != 2) { o = vec4(night, 1.); return; }
      float h = (length(px - uMid) - uScale) / uDpr, a = .72 * exp(-h / 6.) + .24 * exp(-h / 34.);
      vec2 c = floor(px / (3. * uDpr)), m = (fract(px / (3. * uDpr)) - .5) * 3.;
      float s = step(.9957, star(c)) * smoothstep(1.1, .2, length(m)) * (.2 + .6 * star(c + 7.)) * smoothstep(6., 50., h);
      o = vec4(night + vec3(.32, .62, 1.) * a + vec3(.85, .9, 1.) * s, 1.); return;
    }
    vec3 P = dir(vec2(lon, lat)); vec3 c = ocean(P, fbm(P * 5.));
    if (uKind == 2) {   // light from the upper left, air along the edge
      c *= .62 + .55 * smoothstep(-.15, 1., dot(normalize(vec3(-.5, .55, .75)), vec3((px.x - uMid.x) / uScale, (uMid.y - px.y) / uScale, z)));
      c = mix(c + vec3(.10, .28, .52) * pow(1. - z, 4.), night + vec3(.32, .62, 1.) * .9, 1. - smoothstep(0., 1.6 * uDpr, uScale - length(px - uMid)));
    }
    o = vec4(c, 1.);
  }`;

  const CELL = COMMON + LIVING.GLSL + AHEAD + `
  layout(location = 0) in vec4 cell;    // west, east, south, north (radians)
  layout(location = 1) in float piece;
  flat out vec4 vCell; flat out int vPiece;
  void main() {
    int p = int(piece + .5); vPiece = p; vCell = cell;
    vec2 k = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : 0., gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : 0.);
    vec4 q = turnOf(p);
    vec3 m = spin(q, dir((cell.xz + cell.yw) / 2.));
    float f, g; vec2 at = onto(spin(q, dir(mix(cell.xz, cell.yw, k * 1.12 - .06))), atan(m.y, m.x), f);
    // out of the picture: gone, behind the globe, or so close to a pole that a flat map tears it apart (that part is drawn by CAP)
    onto(m, 0., g);
    if (bornOf(p) <= 0. || (uKind == 2 && g < -.06) || (uKind != 2 && abs(m.z) > .9976)) { gl_Position = vec4(2., 2., 2., 1.); return; }
    gl_Position = clip(at);
  }`;
  // a strip along the top or bottom of a flat map, for the pieces that lie on a pole
  const CAP = COMMON + LIVING.GLSL + AHEAD + `
  uniform int uPiece; uniform float uPole;
  flat out vec4 vCell; flat out int vPiece;
  void main() {
    vPiece = uPiece; vCell = vec4(-9., 9., -9., 9.); float f;
    vec2 a = onto(vec3(cos(1.45), 0., sin(1.45) * uPole), 0., f);
    float far = uPole > 0. ? min(a.y, 0.) - 4. * uSize.y : max(a.y, uSize.y) + 4. * uSize.y;
    vec2 k = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : 0., gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : 0.);
    gl_Position = clip(vec2(k.x * uSize.x, mix(a.y, far, k.y)));
  }`;
  const LAND = COMMON + LIVING.GLSL + `
  uniform sampler2D uIds, uCoast, uGround, uMarks;
  uniform int uPass;        // 0 shallow sea, 1 ground under the gaps, 2 land
  uniform float uAny, uGroundW;
  flat in vec4 vCell; flat in int vPiece;
  out vec4 o;
  float cubic(sampler2D t, vec2 uv, float lod) {
    vec2 s = vec2(textureSize(t, 0)) / exp2(lod), q = uv * s - .5, i = floor(q), f = q - i;
    vec2 a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, lod).r + g1.x * textureLod(t, vec2(h1.x, h0.y), lod).r)
         + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), lod).r + g1.x * textureLod(t, h1, lod).r);
  }
  ivec2 wrap(ivec2 i, ivec2 s) { return ivec2((i.x + s.x) % s.x, clamp(i.y, 0, s.y - 1)); }
  int idAt(vec2 uv) { ivec2 s = textureSize(uIds, 0); return int(texelFetch(uIds, wrap(ivec2(floor(uv * vec2(s))), s), 0).r * 255. + .5); }
  vec4 markAt(ivec2 i, ivec2 s) { return texelFetch(uMarks, ivec2(int(texelFetch(uIds, wrap(i, s), 0).g * 255. + .5), 0), 0); }
  vec4 marks(vec2 uv) {   // smooth at the borders
    ivec2 s = textureSize(uIds, 0); vec2 q = uv * vec2(s) - .5, f = fract(q); ivec2 i = ivec2(floor(q));
    return mix(mix(markAt(i, s), markAt(i + ivec2(1, 0), s), f.x), mix(markAt(i + ivec2(0, 1), s), markAt(i + ivec2(1, 1), s), f.x), f.y);
  }
  void main() {
    float lon, lat, z; vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
    if (!where(px, lon, lat, z)) discard;
    vec3 P = dir(vec2(lon, lat));
    if (uKind == 2) {
      vec2 d = (px - uMid) / uScale; float x = cos(uTurn.y) * z + sin(uTurn.y) * d.y;
      P = vec3(cos(uTurn.x) * x - sin(uTurn.x) * d.x, sin(uTurn.x) * x + cos(uTurn.x) * d.x, sin(uTurn.y) * z - cos(uTurn.y) * d.y);
    }
    vec4 q = turnOf(vPiece); vec3 v = spin(vec4(q.x, -q.yzw), P);
    vec2 ll = vec2(atan(v.y, v.x), latOf(v));
    if (ll.x < vCell.x || ll.x >= vCell.y || ll.y < vCell.z || ll.y >= vCell.w) discard;
    vec2 uv = vec2(ll.x / (2. * PI) + .5, .5 - ll.y / PI);
    bool mine = idAt(uv) == vPiece;
    if (mine == (uPass == 1)) discard;
    float across = uKind == 1 ? uScale / max(.05, cos(lat)) : uScale, kmpp = ${KM}. / across;
    float s = uPass == 2 ? cubic(uCoast, uv, 0.) : textureLod(uCoast, uv, 0.).r;
    float c = (s * 255. - 128.) / 127. * ${Math.asinh(HALO / 15).toFixed(5)}, km = 15. * sinh(c), born = bornOf(vPiece);
    float rim = uKind == 2 ? smoothstep(0., 1.6 * uDpr, uScale - length(px - uMid)) : 1.;
    float sun = uKind == 2 ? .42 + .70 * smoothstep(-.15, 1., dot(normalize(vec3(-.5, .55, .75)), vec3((px.x - uMid.x) / uScale, (uMid.y - px.y) / uScale, z))) : 1.;
    if (uPass == 0) {
      float d = clamp(1. + km / ${HALO}., 0., 1.), far = d * d * d, near = exp(min(km, 0.) / 42.), surf = exp(-abs(km) / max(5., kmpp * 1.3));
      vec3 w = ocean(P, fbm(P * 5.)); w = mix(w, vec3(.045, .29, .40), far * .62); w = mix(w, vec3(.16, .52, .56), near * .55); w += vec3(.30, .36, .33) * surf * .38;
      o = vec4(mix(ocean(P, 0.), w, born) * rim, 1.); return;
    }
    float a = smoothstep(-.7, .7, km / kmpp) * born * rim;
    if (uPass == 1) {   // only close to the piece itself, fading out
      if (km < 0.) discard;
      float n = 0.; vec2 e = vec2(1. / max(.1, cos(ll.y)), 2.) / 40030.;
      for (int i = 0; i < 6; i++) { float g = float(i) * 1.0472; vec2 u = vec2(cos(g), sin(g)) * e; n += float(idAt(uv + u * 45.) == vPiece) + float(idAt(uv + u * 105.) == vPiece); }
      a *= smoothstep(0., 3., n);
    }
    if (a < .004) discard;
    float per = uGroundW / (2. * PI * across);
    vec3 col = textureLod(uGround, uv, max(0., log2(per) - .25)).rgb;
    // no ice sheets in the warm ages: Antarctica was green until 34 million years ago, Greenland until about 3
    float white = smoothstep(.50, .74, min(col.r, min(col.g, col.b))) * smoothstep(.98, 1.03, abs(ll.y));
    float warm = ll.y < 0. ? smoothstep(32., 37., uTime) : smoothstep(2.5, 5., uTime);
    if (white * warm > 0.) {
      float n = fbm(v * 26.), h = fbm(v * 26. + vec3(.10, -.05, .12)) - n;
      vec3 bare = mix(vec3(.17, .24, .10), vec3(.42, .36, .23), smoothstep(.38, .62, fbm(v * 7. + 4.))) * (.82 + .4 * n) * (1. + 2.6 * h);
      col = mix(col, bare, white * warm);
    }
    // the ice cap of 300 million years ago, over whatever lay close to the South Pole
    float cap = smoothstep(.885, .925, -P.z + .10 * (fbm(P * 9.) - .45)) * smoothstep(268., 288., uTime);
    col = mix(col, vec3(.90, .94, .97), cap * .92);
    vec4 m = marks(uv);
    float lum = dot(col, vec3(.3, .59, .11));
    col = pow(col, vec3(.80));
    if (uAny > 0.) {
      vec3 calm = mix(vec3(lum), col, .72) * .66 + vec3(.0, .006, .016), gold = col * vec3(1.30, 1.20, 1.04) + vec3(.080, .050, .010) + vec3(.16, .10, .02) * lum;
      col = mix(calm, gold, m.r);
    }
    col = mix(col, vec3(1., .93, .78) * (.45 + .9 * lum), m.g * .26); col += .10 * m.b;
    col *= .80 + .20 * smoothstep(0., max(26., kmpp * 2.5), km);   // a little darker at the edge, so the land stands out
    col = col * sun + (uKind == 2 ? vec3(.10, .24, .44) * pow(1. - z, 4.) : vec3(0.));
    o = vec4(col * a, a);
  }`;

  const LINE = COMMON + LIVING.GLSL + AHEAD + `
  layout(location = 0) in vec4 ends; layout(location = 1) in float piece; layout(location = 2) in vec2 lands;
  uniform sampler2D uMarks; uniform float uAny;
  out float vSide; flat out vec4 vCol; flat out float vHalf;
  void main() {
    int p = int(piece + .5); vec4 q = turnOf(p), e = ends * PI; e.yw *= .5;
    vec3 A = spin(q, dir(e.xy)), B = spin(q, dir(e.zw)); float fa, fb, mid = atan(A.y, A.x);
    vec2 a = onto(A, mid, fa), b = onto(B, mid, fb);
    vec4 m = texelFetch(uMarks, ivec2(int(lands.x + .5), 0), 0), n = texelFetch(uMarks, ivec2(int(lands.y + .5), 0), 0);
    float inside = lands.y < .5 ? 0. : 1., gold = abs(m.r - n.r), pick = abs(m.g - n.g), both = inside * m.r * n.r;
    float zoomed = clamp(uScale / uDpr / 900., 0., 1.), half_ = pick > 0. ? 5. : gold > 0. ? mix(2.2, 3.6, zoomed) : .75;
    vCol = pick > 0. ? vec4(1., .96, .84, 1.) : gold > 0. ? vec4(1., .84, .48, mix(.62, .9, zoomed)) : vec4(mix(vec3(1.), vec3(1., .92, .70), both), inside * (uAny > 0. && both < .5 ? .17 : .27));
    vHalf = half_ * uDpr;
    if (vCol.a <= 0. || bornOf(p) < .5 || min(fa, fb) < .03 || (uKind != 2 && max(abs(A.z), abs(B.z)) > .9986)) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec2 d = b - a; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
    float along = gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : 0., side = gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1.;
    vSide = side * vHalf;
    gl_Position = clip(mix(a, b, along) + d * (along - .5) * .8 * uDpr + vec2(-d.y, d.x) * side * vHalf);
  }`;
  const INK = `#version 300 es
  precision highp float; uniform float uDpr; in float vSide; flat in vec4 vCol; flat in float vHalf; out vec4 o;
  void main() {
    float d = abs(vSide) / uDpr, a = vHalf > 2. * uDpr ? smoothstep(1.05, .3, d) + .30 * exp(-d * d / (vHalf / uDpr * .9)) * smoothstep(vHalf / uDpr, vHalf / uDpr * .5, d) : smoothstep(.95, .25, d);
    a = min(a, 1.) * vCol.a; o = vec4(vCol.rgb * a, a);
  }`;

  function setup([a, b, c]) {
    gl = layer.cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    P = { sea: LIVING.program(gl, FULL, SEA), land: LIVING.program(gl, CELL, LAND), cap: LIVING.program(gl, CAP, LAND), line: LIVING.program(gl, LINE, INK) };
    if (Object.values(P).some(p => !p)) { gl = null; return false; }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const tex = (unit, near, across) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, across ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    tex(0, true); tex(1, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, a);
    tex(2, false, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, b);
    tex(3, true); tex(4, false, true); ground(c);
    // the cells
    const cells = (Ps, Cs) => {
      const o = new Float32Array(Ps.length * 5), R = D.rows;
      for (let i = 0; i < Ps.length; i++) {
        const r = Math.floor(Cs[i] / (2 * R)), k = Cs[i] % (2 * R), n = Math.max(18, Math.round(2 * R * Math.sin((r + .5) / R * Math.PI)));
        o.set([(k / n * 2 - 1) * Math.PI, ((k + 1) / n * 2 - 1) * Math.PI, (.5 - (r + 1) / R) * Math.PI, (.5 - r / R) * Math.PI, Ps[i]], i * 5);
      }
      return vao(o, [[0, 4, gl.FLOAT, false, 20, 0], [1, 1, gl.FLOAT, false, 20, 16]], Ps.length);
    };
    const vao = (data, at, n) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, size, type, norm, stride, off] of at) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, stride, off); gl.vertexAttribDivisor(i, 1); } return { v, n }; };
    P.own = cells(D.ownP, D.ownC); P.under = cells(D.unP, D.unC);
    const l = new Float32Array(D.lines * 7);
    for (let i = 0; i < D.lines; i++) { for (let k = 0; k < 4; k++) l[i * 7 + k] = D.seg[i * 4 + k] / 32400; l[i * 7 + 4] = D.segP[i]; l[i * 7 + 5] = D.segC[i * 2]; l[i * 7 + 6] = D.segC[i * 2 + 1]; }
    P.lines = vao(l, [[0, 4, gl.FLOAT, false, 28, 0], [1, 1, gl.FLOAT, false, 28, 16], [2, 2, gl.FLOAT, false, 28, 20]], D.lines);
    P.none = gl.createVertexArray();
    paintMarks();
    // computers: the sharper picture of the ground follows
    if (!APP.phone) picture("data/drift/earth.webp").then(im => { if (gl && im.width <= gl.getParameter(gl.MAX_TEXTURE_SIZE)) { ground(im); layer.frame(); } }).catch(() => {});
    return true;
  }
  function ground(im) {
    gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P.width = im.width;
  }
  // per country: red = you have been there, green = the one you tapped, blue = under the pointer
  let marksKey = "";
  function paintMarks() {
    if (!D) return;
    const m = new Uint8Array(1024); anyBeen = false;
    parts.forEach(([id], i) => { const v = been(i); anyBeen ||= v; m[i * 4 + 4] = v ? 255 : 0; m[i * 4 + 5] = sel && id === sel ? 255 : 0; m[i * 4 + 6] = over && id === over ? 255 : 0; });
    const key = m.join(""); if (!gl || (key === marksKey && P.marked)) return;
    marksKey = key; P.marked = true;
    gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, m);
  }

  function draw(v, dt) {
    if (going) step(dt);
    if (!gl || !D) return;
    move();
    const n = N(), data = new Float32Array(n * 8); data.set(turn); for (let p = 0; p < n; p++) data[(n + p) * 4] = alpha[p];
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 2, 0, gl.RGBA, gl.FLOAT, data);
    gl.viewport(0, 0, v.w, v.h);
    const use = p => { gl.useProgram(p.p); LIVING.place(gl, p.U, v); const U = p.U; gl.uniform1i(U.uTurn2, 0); gl.uniform1i(U.uIds, 1); gl.uniform1i(U.uCoast, 2); gl.uniform1i(U.uMarks, 3); gl.uniform1i(U.uGround, 4); gl.uniform1f(U.uTime, t); gl.uniform1f(U.uAny, anyBeen ? 1 : 0); gl.uniform1f(U.uGroundW, P.width); return U; };
    const copies = v.globe ? [0] : [-2, -1, 0, 1, 2].map(i => i * v.worldW).filter(x => v.x0 + x < v.w + v.worldW * .06 && v.x0 + x + v.worldW > -v.worldW * .06);
    gl.disable(gl.BLEND); use(P.sea); gl.bindVertexArray(P.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // which pieces lie on a pole now
    const caps = [];
    if (!v.globe) for (const pole of [1, -1]) for (let p = 0; p < n; p++) {
      if (alpha[p] <= 0) continue;
      let own = false;
      for (let i = 0; i < 25 && !own; i++) { const r = i ? (i > 12 ? 6.6 : 3.2) : 0, a = place(spin(turn, p * 4, vec([i * 30, pole * (90 - r)]), -1)); own = ids.piece[pixel(a)] === p + 1; }
      if (own) caps.push([p + 1, pole]);
    }
    gl.enable(gl.BLEND);
    for (const pass of [0, 1, 2]) {
      if (pass) { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
      const c = pass === 1 ? P.under : P.own, U = use(P.land); gl.uniform1i(U.uPass, pass); gl.bindVertexArray(c.v);
      // a cell that crosses the date line hangs over the edge of its copy, so the neighbouring copies are drawn as well
      for (const x of v.globe ? [0] : [...new Set([...copies, ...copies.map(x => x - v.worldW), ...copies.map(x => x + v.worldW)])]) { gl.uniform1f(U.uCopy, x); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, c.n); }
      if (caps.length) { const W = use(P.cap); gl.uniform1i(W.uPass, pass); gl.uniform1f(W.uCopy, 0); gl.bindVertexArray(P.none); for (const [p, pole] of caps) { gl.uniform1i(W.uPiece, p); gl.uniform1f(W.uPole, pole); gl.drawArrays(gl.TRIANGLES, 0, 6); } }
    }
    const U = use(P.line); gl.bindVertexArray(P.lines.v);
    for (const x of copies) { gl.uniform1f(U.uCopy, x); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, P.lines.n); }
    write(v, dt);
  }

  // ---- names and the route ---------------------------------------------------------------------------------------------------------
  const top = document.createElement("canvas"), g = top.getContext("2d");
  let names = null, veil = new Map(), sleep = 0;
  const FONT = (px, w, f = "sans") => `${f === "serif" ? "italic " : ""}${w} ${px}px ${f === "serif" ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
  function list() {
    if (names) return names;
    names = Object.entries(places.labels).filter(([id]) => COUNTRIES[id]).map(([id, [x, y, w]]) => {
      const p = pieceAt([x, y]); return p < 0 ? null : { id, p, v: vec([x, y]), w, n: window.NAMES?.short(id) || COUNTRIES[id].name };
    }).filter(Boolean).sort((a, b) => b.w - a.w);
    return names;
  }
  // oceans: where they are and when they have that name
  const mid = (a, b) => () => { const p = wasAt(a, t), q = wasAt(b, t); return d3.geoDistance(p, q) * KM > 1700 ? d3.geoInterpolate(p, q)(.5) : null; };
  const SEAS = [
    { n: "Panthalassa", a: 301, b: 150, at: () => [-140, 2] }, { n: "Pacific Ocean", a: 145, b: -1, at: () => [-150, 4] },
    { n: "Tethys Ocean", a: 301, b: 62, at: d3.scaleLinear([300, 250, 200, 150, 100, 60], [[64, 9], [70, 12], [88, 8], [88, 2], [72, 10], [62, 14]]).clamp(true) },
    { n: "North Atlantic", a: 160, b: -1, at: mid([-72, 34], [-10, 31]) }, { n: "South Atlantic", a: 110, b: -1, at: mid([-41, -21], [12, -18]) },
    { n: "Indian Ocean", a: 75, b: -1, at: mid([48, -20], [115, -26]) },
  ];
  function write(v, dt) {
    if (top.width !== v.w || top.height !== v.h) { top.width = v.w; top.height = v.h; }
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.clearRect(0, 0, v.W, v.H); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = g.lineCap = "round";
    const S = ll => { const q = v.at(ll); return q && [q[0] / v.dpr, q[1] / v.dpr]; }, off = v.copies.map(x => x / v.dpr), front = ll => !v.globe || d3.geoDistance(ll, [v.lon, v.lat]) < 1.2;
    if (sel) route(v, S, off);
    const step = dt ? clamp(dt / 260) : 1, boxes = []; let busy = false;
    if (told_.offsetHeight) { const m = top.getBoundingClientRect(), b = told_.getBoundingClientRect(); boxes.push([b.left - m.left, b.top - m.top - 4, b.right - m.left, b.bottom - m.top + 4]); }   // no names under the text
    const say = (key, want, paint) => { const a = veil.get(key) || 0, b = clamp(a + (want ? step : -step)); veil.set(key, b); if (b !== (want ? 1 : 0)) busy = true; if (b > 0) { g.globalAlpha = b; paint(); g.globalAlpha = 1; } };
    const unit = v.scale / v.dpr / 1000, tall = small();
    for (const l of list()) {
      const seen = COUNTRIES[l.id].visited, ll = place(spin(turn, l.p * 4, l.v)), q = front(ll) && S(ll), big = l.w > 230, size = l.id === sel ? 14 : big ? 13 : 11;
      const w = l.n.length * size * .58 + 6, stretch = v.kind === 1 ? 1 / Math.max(.2, Math.cos(ll[1] * RAD)) : 1;
      let ok = !!q && alpha[l.p] > .5 && Math.abs(ll[1]) < 80 && (l.id === sel || w < l.w * unit * stretch * (seen ? 1.7 : 1.25));
      const at = q ? off.map(x => q[0] + x).filter(x => x > -80 && x < v.W + 80) : [];
      if (ok) { const b = [q[0] - w / 2 - 2, q[1] - 8, q[0] + w / 2 + 2, q[1] + 8]; if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) ok = false; else boxes.push(b); }
      if (!q) { veil.set(l.id, 0); continue; }
      say(l.id, ok, () => {
        g.font = FONT(size, l.id === sel ? 700 : seen ? 600 : 500); g.strokeStyle = "rgba(8,14,24,.72)"; g.lineWidth = 3; g.fillStyle = l.id === sel ? "#fff" : seen ? "#fff0cc" : "rgba(240,244,250,.78)";
        for (const x of at) { g.strokeText(l.n, x, q[1]); g.fillText(l.n, x, q[1]); }
      });
    }
    if ("letterSpacing" in g) g.letterSpacing = tall ? "1px" : "2.5px";
    for (const s of SEAS) {
      const ll = t <= s.a && t > s.b ? s.at(t) : null, q = ll && front(ll) && S(ll); if (!q) { veil.set(s.n, 0); continue; }
      const wet = ![-13, 0, 13].some(d => under([ll[0] + d, ll[1] - 3]));   // land drifts through: the name waits
      say(s.n, v.zoom < 5 && wet, () => { g.font = FONT(tall ? 13 : 16, 400, "serif"); g.fillStyle = "rgba(168,205,232,.62)"; const [a, b] = s.n.split(" "); for (const x of off) { g.fillText(a, q[0] + x, q[1]); if (b) g.fillText(b, q[0] + x, q[1] + (tall ? 16 : 20)); } });
    }
    if ("letterSpacing" in g) g.letterSpacing = "0px";
    clearTimeout(sleep); if (busy && !layer.running) sleep = setTimeout(() => layer.frame(40), 30);
  }
  // the way the chosen country has come: bright up to now, faint for what is still ahead
  const home = id => { const l = places.labels[id]; return l && pieceAt([l[0], l[1]]) >= 0 ? { ll: [l[0], l[1]], p: pieceAt([l[0], l[1]]) } : null; };
  const start = h => Math.min(OLD, D.born[h.p]);
  function route(v, S, off) {
    const h = home(sel); if (!h) return;
    const t0 = start(h), pts = []; for (let x = t0; x > 0; x -= 2.5) pts.push([x, wasAt(h.ll, x, h.p)]); pts.push([0, h.ll]);
    const here = [t, wasAt(h.ll, t, h.p)], line = (l, col, w) => {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let last = null;
      for (const [, ll] of l) { const q = S(ll); if (!q || (last && !v.globe && Math.abs(q[0] - last[0]) > v.worldW / v.dpr / 2)) { last = q; if (q) g.moveTo(q[0], q[1]); continue; } last ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); last = q; }
      g.stroke();
    };
    const gone = [...pts.filter(p => p[0] > t), here], ahead = [here, ...pts.filter(p => p[0] < t)];
    for (const x of off) {
      g.save(); g.translate(x, 0);
      g.setLineDash([2, 6]); line(ahead, "rgba(255,255,255,.55)", 1.8); g.setLineDash([]);
      if (gone.length > 1) { line(gone, "rgba(255,120,60,.25)", 9); line(gone, "rgba(255,160,90,.55)", 4.5); line(gone, "#fff1d6", 1.8); }
      for (const [y, ll] of pts) if (y % 50 === 0 && y > t) { const q = S(ll), me = S(here[1]); if (!q || (me && Math.hypot(q[0] - me[0], q[1] - me[1]) < 24)) continue; g.fillStyle = "#fff1d6"; g.beginPath(); g.arc(q[0], q[1], 3, 0, 7); g.fill(); g.font = FONT(10.5, 600); g.strokeStyle = "rgba(8,14,24,.8)"; g.lineWidth = 3; g.strokeText(`${y}`, q[0], q[1] - 10); g.fillText(`${y}`, q[0], q[1] - 10); }
      g.restore();
    }
  }

  // ---- time -----------------------------------------------------------------------------------------------------------------------------
  const PLAY = 7.2;   // million years per second
  function step(dt) {
    if (document.querySelector("dialog[open]")) return;   // the film waits while a window covers the map
    since += dt;
    if (going === "back") { const u = clamp(since / 4600); t = from + (OLD - from) * d3.easeCubicInOut(u); if (u >= 1) { going = "wait"; since = 0; } }
    else if (going === "wait") { if (since > 1500) { going = "on"; bar.playing(true); } }
    else if (going === "home") { const u = clamp(since / 900); t = from * (1 - ease(u)); if (u >= 1) stop(); }
    else { t = Math.max(0, t - PLAY * dt / 1000); if (t <= 0) stop(); }
    tell();
  }
  function run(how) { going = how; since = 0; from = t; bar.playing(how === "on"); layer.run(true); }
  function stop() { if (!going) return; going = null; bar.playing(false); layer.run(false); tell(true); APP.writeHash(); }
  function set(x) { going = null; bar.playing(false); layer.run(false); t = clamp(x, 0, OLD); tell(true); layer.frame(); }
  let saveAt = 0;
  const bar = LIVING.slider({
    min: 0, max: OLD, step: 1, value: OLD, label: "Million years ago", play: "Play from Pangaea to today", cls: "drift-bar", ends: ["Pangaea", "Today"],
    text: v => (OLD - v < .5 ? "Today" : `${Math.round(OLD - v)} million`),
    input: v => { set(OLD - v); clearTimeout(saveAt); saveAt = setTimeout(() => layer.on && APP.writeHash(), 300); },
    toggle: () => { if (going === "on") stop(); else { if (t < 1) t = OLD; run("on"); } },
  });
  // the ages of the Earth under the slider
  const strip = document.createElement("div"); strip.className = "drift-ages"; strip.setAttribute("aria-hidden", "true");
  strip.innerHTML = AGES.map(([n, a, b, c]) => `<i style="flex:${a - b};--c:${c}"><span>${n}</span></i>`).join("");
  bar.querySelector(".yb-ends").replaceWith(strip);
  // what is happening right now
  const told_ = document.createElement("div"); told_.className = "drift-say"; told_.hidden = true; told_.innerHTML = "<small></small><b></b><p></p>";
  let last = null, lastAge = null;
  function tell(now = false) {
    bar.set(OLD - t);
    const a = age(Math.max(t, .01)), e = told(t);
    if (a !== lastAge) { lastAge = a; strip.querySelectorAll("i").forEach((x, i) => x.classList.toggle("on", AGES[i] === a)); }
    told_.querySelector("small").textContent = t >= .5 ? `${ago(t)} · ${a[0]}` : "";
    if (going === "back") { if (last !== "back") { last = "back"; told_.querySelector("b").textContent = "Back to Pangaea"; told_.querySelector("p").textContent = ""; } }
    else if (e !== last) { last = e; told_.querySelector("b").textContent = e[1]; told_.querySelector("p").textContent = e[2]; told_.classList.remove("new"); void told_.offsetWidth; told_.classList.add("new"); }
    card(now);
  }

  // ---- the card: one country's journey ------------------------------------------------------------------------------------------------------
  const el = document.createElement("section"); el.className = "drift-card"; el.hidden = true; el.setAttribute("aria-label", "The journey of this country");
  const zone = y => { y = Math.abs(y); return y < 6 ? "close to the equator" : y < 23.4 ? "in the tropics" : y < 38 ? "in the subtropics" : y < 58 ? "in the temperate zone" : y < 66.6 ? "close to the polar circle" : "in the polar zone"; };
  const lat = y => (Math.abs(y) < 1 ? "0°" : `${Math.round(Math.abs(y))}° ${y > 0 ? "north" : "south"}`);
  let around = "", aroundAt = null, facts = null;
  // countries that were next door then and are far away now
  function neighbours(id) {
    const me = byLand.get(id); if (!me) return [];
    const at = l => l.filter(q => alpha[q.p] > .5).map(q => spin(turn, q.p * 4, q.v)), A = at(me), out = [], near = Math.cos(420 / KM), far = Math.cos(1500 / KM);
    if (!A.length) return [];
    for (const [k, l] of byLand) {
      if (k === id || !COUNTRIES[k]) continue;
      let now = -1, then = -1;
      for (const a of me) for (const b of l) { const d = a.v[0] * b.v[0] + a.v[1] * b.v[1] + a.v[2] * b.v[2]; if (d > now) now = d; }
      if (now > far) continue;
      for (const b of at(l)) for (const a of A) { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d > then) then = d; }
      if (then > near) out.push([then, COUNTRIES[k].name]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]);
  }
  function journey(id) {
    const h = home(id); if (!h) return null;
    const t0 = start(h), l = []; for (let x = 0; x <= t0; x += 5) l.push([x, wasAt(h.ll, x, h.p)]);
    let km = 0; for (let i = 1; i < l.length; i++) km += d3.geoDistance(l[i - 1][1], l[i][1]) * KM;
    const X = x => (1 - x / OLD) * 300, Y = y => 60 - y / 90 * 56, d = l.map(([x, [, y]], i) => `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join("");
    return { id, h, t0, km, d, X, Y };
  }
  function card(now) {
    if (!sel) { if (!el.hidden) { el.hidden = true; document.body.classList.remove("drift-open"); } return; }
    if (!D || !ids) return;
    if (facts?.id !== sel) {
      facts = journey(sel); around = ""; aroundAt = null; if (!facts) { sel = null; return card(); }
      const c = COUNTRIES[sel], f = facts;
      el.innerHTML = `<button type="button" class="card-close" data-drift="close" aria-label="Close">×</button><h2>${esc(c.name)}</h2><p class="dc-when"></p><p class="dc-where"></p>
        <div class="dc-chart" data-drift="scrub" title="Tap to go to that time"><div><svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true"><rect class="dc-trop" y="${f.Y(23.4)}" height="${f.Y(-23.4) - f.Y(23.4)}" width="300"/><path class="dc-eq" d="M0 60H300"/><path class="dc-line" d="${f.d}"/><path class="dc-now"/></svg><i></i></div><span class="n">North Pole</span><span class="e">Equator</span><span class="s">South Pole</span></div>
        <p class="dc-near"></p><p class="dc-far">It has travelled about ${(Math.round(f.km / 100) * 100).toLocaleString("en")} km in ${Math.round(f.t0)} million years, on average ${(f.km / f.t0 / 10).toFixed(1)} cm a year.</p>
        <div class="dc-btns"><button type="button" data-drift="play">Watch its journey</button><button type="button" data-drift="open">Open ${esc(window.NAMES?.short(sel) || c.name)} ›</button></div>`;
      el.hidden = false; document.body.classList.add("drift-open"); now = true;
    }
    const f = facts, there = t <= f.t0 && alpha[f.h.p] > .5, y = wasAt(f.h.ll, t, f.h.p)[1];
    el.querySelector(".dc-when").textContent = ago(t);
    el.querySelector(".dc-where").innerHTML = there ? `<b>${lat(y)}</b>, ${zone(y)}${t >= .5 ? `<span>Today: ${lat(f.h.ll[1])}</span>` : ""}` : `<b>Not there yet</b><span>Its ground formed about ${Math.round(f.t0)} million years ago.</span>`;
    el.querySelector(".dc-now").setAttribute("d", `M${f.X(t)} 0V120`);
    const dot = el.querySelector(".dc-chart i"); dot.style.left = f.X(t) / 3 + "%"; dot.style.top = f.Y(y) / 1.2 + "%"; dot.hidden = !there;
    const at = Math.round(t / 10);
    if (now || (going && at !== aroundAt)) { aroundAt = at; const l = there ? neighbours(sel) : []; around = t < 3 || !there ? "" : l.length ? `Next door then, far away today: <b>${l.map(esc).join(", ")}</b>` : ""; el.querySelector(".dc-near").innerHTML = around; }
  }
  function open(id) {
    sel = id; facts = null; if (APP.state.selected || APP.state.part) APP.select(null);
    paintMarks(); card(true); document.getElementById("legend").classList.remove("open"); APP.writeHash(); layer.frame();
    const h = facts && home(id), at = h && wasAt(h.ll, Math.min(t, start(h)), h.p);   // on the globe it turns to face you
    if (at && APP.globe && d3.geoDistance(at, [-APP.projection.rotate()[0], -APP.projection.rotate()[1]]) > .7) { APP.stopSpin(); APP.flyTo(at, APP.k); }
  }
  function close() { if (!sel) return; sel = null; paintMarks(); card(); APP.writeHash(); layer.frame(); }
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-drift]"); if (!b) return;
    const d = b.dataset.drift;
    if (d === "close") close();
    if (d === "play") { t = facts.t0 >= OLD ? OLD : Math.min(OLD, facts.t0 + 5); run("on"); }
    if (d === "open") { const id = sel; close(); APP.select(id, { zoomIn: true }); }
    if (d === "scrub") { const r = b.firstElementChild.getBoundingClientRect(); set(OLD * (1 - clamp((e.clientX - r.left) / r.width))); APP.writeHash(); }
  });
  document.addEventListener("keydown", e => {
    if (!layer.on || e.target.closest?.("input, select, textarea, dialog, [contenteditable]")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") set(Math.round(t) + 5);
    if (e.key === "ArrowRight") set(Math.round(t) - 5);
    if (e.key === " " && !e.target.closest?.("button, a, summary")) { e.preventDefault(); bar.querySelector("button").click(); }
  });
  const from_ = () => { const p = new URLSearchParams(location.hash.slice(1)); if (p.get("mode") !== "drift") return null; const x = p.get("ma"), s = p.get("land"); return { t: x == null || !Number.isFinite(+x) ? null : clamp(+x, 0, OLD), id: s }; };

  let link = from_();
  addEventListener("hashchange", () => { const l = from_(); if (!l) return; if (!layer.on) link = l; else { if (l.t != null && Math.abs(l.t - t) > .6) set(l.t); if (l.id && l.id !== sel && COUNTRIES[l.id]) open(l.id); } });

  // ---- the map ----------------------------------------------------------------------------------------------------------------------------------
  let opened = 0;
  const layer = LIVING.layer({
    id: "drift", dark: true, bar, draw,
    show() {
      top.hidden = told_.hidden = false; const turnNo = ++opened, asked = link; link = null;
      wanted = asked?.id || null; t = asked?.t ?? (calm ? OLD : 0); last = null; tell();
      setTimeout(() => {   // Pangaea in the middle; the globe holds still
        if (!layer.on || turnNo !== opened || APP.state.selected) return;
        APP.stopSpin(); APP.flyTo(small() && !APP.globe ? [32, 8] : [18, 8], 1);
      }, 60);
      load().then(p => {
        if (!layer.on || turnNo !== opened) return;
        if (!gl && !setup(p)) { window.V10?.toast("This map needs a newer browser with WebGL 2."); return; }
        paintMarks(); move();
        if (wanted && COUNTRIES[wanted]) open(wanted);
        if (asked?.t == null && !calm) run("back"); else layer.frame();
        tell(true); if (!going) APP.writeHash();
      }).catch(e => { console.warn("drift", e); if (layer.on) window.V10?.toast("The continents could not be loaded. Check your connection."); });
    },
    hide() { going = null; bar.playing(false); top.hidden = told_.hidden = true; sel = over = null; facts = null; card(); clearTimeout(sleep); },
    away() { top.classList.add("away"); }, back() { top.classList.remove("away"); },
  });
  top.id = "drift-names"; top.className = "living-view"; top.hidden = true; top.setAttribute("aria-hidden", "true"); layer.cv.after(top);
  document.querySelector(".map-wrap").append(told_); document.querySelector(".layout").append(el);
  layer.cv.addEventListener("webglcontextlost", ev => { ev.preventDefault(); gl = null; });
  layer.cv.addEventListener("webglcontextrestored", () => { if (layer.on) load().then(p => { if (setup(p)) layer.frame(); }); });
  // the country card is about today, so the time goes there too; and there is only one card at a time
  new MutationObserver(() => { if (!layer.on || document.getElementById("card").hidden) return; if (sel) close(); if (t > 0) calm ? set(0) : run("home"); })
    .observe(document.getElementById("card"), { attributes: true, attributeFilter: ["hidden"] });

  MODES.push({
    id: "drift", noRows: true, quiet: true, noNames: true, showVisitedToggle: false, anywhere: true, label: "Continents", title: "From Pangaea to today",
    legend: [{ key: "l", label: "Land", color: "#5b6b4a" }], classify: c => (c ? "l" : null), value: () => null,
    get header() {
      if (layer.on) paintMarks();
      const n = Object.values(COUNTRIES).filter(c => c.visited).length;
      return `<div class="drift-key">${n ? `<p><i></i>${n === 1 ? "The country" : `The ${n} countries`} you have visited</p>` : `<p>Tick countries as visited and they light up here.</p>`}<p class="soft">Tap any land to follow its journey.</p></div>`;
    },
    keyRows: [],
    hash: p => { if (t > .5) p.set("ma", Math.round(t)); else p.set("ma", 0); if (sel) p.set("land", sel); },
    hover(ll) {
      const u = D && ids && ll ? under(ll) : null, id = u ? parts[u.c]?.[0] : null;
      if (id !== over && !layer.running) { over = id; paintMarks(); layer.frame(); } else over = id;
      if (!u) return "";
      const c = COUNTRIES[id]; return `<strong>${esc(c?.name || parts[u.c]?.[1] || "Land")}</strong><br><span class="tt-value">${ago(t)}: ${lat(ll[1])}, ${zone(ll[1])}</span>`;
    },
    click(ll) { document.getElementById("tooltip").hidden = true; const u = D && ids && ll ? under(ll) : null, id = u && parts[u.c]?.[0]; id && COUNTRIES[id] ? open(id) : close(); },
    note: "Where today's land lay during the last 300 million years, with today's coasts, borders and colours, so you can recognise it. In truth the coasts kept changing, mountains rose and wore down, and the green and the desert lay elsewhere. The north-south positions are measured from magnetism in old rocks. How far east or west a continent lay is less certain, and small pieces in Asia least of all. Young land, like Iceland, appears when its ground formed. The ice is simplified. Events are written by us.",
  });
  if (window.MAP_INFO) MAP_INFO.drift = { what: "How the continents moved from Pangaea to where they are now.", src: "Plate model by Merdith et al. 2021 (CC BY 4.0), smoothed and drawn by us; ground: NASA Blue Marble", url: "https://zenodo.org/records/13635864", ed: "Version 1.2.4, last 300 of its 1,000 million years", taken: "2026-12-27" };
  if (window.V10?.ALIAS) for (const w of ["pangaea", "pangea", "continents", "continental drift", "drift", "plate tectonics", "plates", "gondwana", "dinosaurs"]) V10.ALIAS[w] ||= "drift";
  return { set, show: x => (layer.on ? set(x) : (link = { t: x, id: null })), play: () => run("on"), stop, open, close, under, get t() { return t; }, get ready() { return !!gl; }, get playing() { return going; } };
})();
