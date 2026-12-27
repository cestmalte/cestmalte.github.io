/* Data for the Landscape map (data/landscape.json): names along mountains, deserts and seas, the great routes with their height
   profiles, the landmarks with a cross-section. Written content: scripts/landscape_content.json.
   Sources: Natural Earth 1:10m (public domain); heights from the Terrain Tiles on AWS (ETOPO1, GMTED2010, SRTM and others, see
   github.com/tilezen/joerd attribution). Pictures of the ground: scripts/build_landscape.py, which also writes e8.raw and cls.raw.
   Usage: node scripts/build_landscape.js <folder with the raw files and the Natural Earth files>; needs: npm i pngjs */
const fs = require("fs"), path = require("path"), vm = require("vm"), V = path.join(__dirname, "..");
const DEM = process.argv[2], { PNG } = require(require.resolve("pngjs", { paths: [DEM, process.cwd()] }));
const box = { self: {} }; box.window = box.globalThis = box; vm.createContext(box);
for (const f of ["d3.min.js", "topojson-client.min.js"]) vm.runInContext(fs.readFileSync(`${V}/vendor/${f}`, "utf8"), box);
const d3 = box.d3, topojson = box.topojson, read = f => JSON.parse(fs.readFileSync(f, "utf8")), RAD = Math.PI / 180, r2 = v => Math.round(v * 100) / 100;
const C = read(`${__dirname}/landscape_content.json`);
const buf = f => { const b = fs.readFileSync(`${DEM}/${f}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const E8 = new Float32Array(buf("e8.raw")), CL = new Uint8Array(buf("cls.raw"));
const at = (a, w, h, lon, lat) => a[Math.min(h - 1, Math.max(0, Math.floor((90 - lat) / 180 * h))) * w + ((Math.floor((lon + 180) / 360 * w) % w) + w) % w];
const elev = (lon, lat) => at(E8, 8192, 4096, lon, lat), life = (lon, lat) => at(CL, 2048, 1024, lon, lat).toString(16);
const topo = read(`${V}/data/world.topo.json`), shapes = topojson.feature(topo, topo.objects.world2).features.map(f => ({ f, b: d3.geoBounds(f) }));
const country = ll => { const s = shapes.find(({ f, b }) => f.properties.id && ll[1] >= b[0][1] && ll[1] <= b[1][1] && d3.geoContains(f, ll)); return s ? s.f.properties.id : null; };
const nearCountry = ll => { for (const r of [0, .1, .3, .6]) for (let i = 0; i < (r ? 8 : 1); i++) { const c = country([ll[0] + r * Math.cos(i * Math.PI / 4), ll[1] + r * Math.sin(i * Math.PI / 4)]); if (c) return c; } return null; };

// ---- names: a bent line through the middle of each shape (same method as js/history-draw.js) ---------------------------------
const inRing = (r, x, y) => { let c = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const p = r[a], q = r[b]; if (p[1] > y !== q[1] > y && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
function spine(g) {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates; let po = null, ba = 0;
  for (const p of polys) { const r = p[0]; let a = 0, m = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); m += r[i][1]; } a = Math.abs(a / 2) * Math.cos(m / r.length * RAD); if (a > ba) { ba = a; po = p; } }
  const r = po[0], ys = d3.extent(r, p => p[1]), xs = d3.extent(r, p => p[0]), c = Math.max(.15, Math.cos((ys[0] + ys[1]) / 2 * RAD)), inn = (x, y) => inRing(r, x, y);
  let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; const N = 40;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = xs[0] + (i + .5) / N * (xs[1] - xs[0]), y = ys[0] + (j + .5) / N * (ys[1] - ys[0]); if (!inn(x, y)) continue; const X = x * c; n++; sx += X; sy += y; xx += X * X; yy += y * y; xy += X * y; }
  const ox = sx / n, oy = sy / n, vx = xx / n - ox * ox, vy = yy / n - oy * oy, vxy = xy / n - ox * oy, l = Math.hypot((vx - vy) / 2, vxy), long = Math.sqrt(((vx + vy) / 2 + l) / Math.max(1e-6, (vx + vy) / 2 - l));
  let th = .5 * Math.atan2(2 * vxy, vx - vy); th *= Math.max(0, Math.min(1, (long - 1.3) / .9)); th = Math.max(-1.5, Math.min(1.5, th));
  const co = Math.cos(th), si = Math.sin(th), un = (u, v) => [(ox + u * co - v * si) / c, oy + u * si + v * co];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const p of r) { const X = p[0] * c - ox, Y = p[1] - oy, u = X * co + Y * si, v = -X * si + Y * co; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  // middle of the shape column by column, then smoothed: long ranges like the Andes keep their bends
  const K = 41, Q = 80, cols = [];
  for (let i = 0; i < K; i++) { const u = u0 + (i + .5) / K * (u1 - u0); let best = 0, mid = 0, run = 0; for (let j = 0; j <= Q; j++) { const v = v0 + (j + .5) / Q * (v1 - v0), p = un(u, v), ok = j < Q && inn(p[0], p[1]); if (ok) run++; else { if (run > best) { best = run; mid = v0 + (j - run / 2) / Q * (v1 - v0); } run = 0; } } cols.push({ u, h: best / Q * (v1 - v0), m: mid }); }
  const hm = d3.max(cols, d => d.h); let a = 0, b = K - 1; while (cols[a].h < hm * .25) a++; while (cols[b].h < hm * .25) b--;
  let use = cols.slice(a, b + 1).filter(d => d.h > 0); const passes = long > 3 ? 14 : 60;
  for (let s = 0; s < passes; s++) use = use.map((d, i) => ({ ...d, m: (use[Math.max(0, i - 1)].m + d.m * 2 + use[Math.min(use.length - 1, i + 1)].m) / 4 }));
  const pts = d3.range(9).map(i => { const d = use[Math.round(i / 8 * (use.length - 1))]; return un(d.u, d.m); });
  if (pts[0][0] > pts[8][0]) pts.reverse();
  return { pts: pts.map(p => p.map(r2)), h: r2(d3.median(use, d => d.h)) };
}
const pick = {   // k: m range, d desert, p plateau or plain, b basin or forest, g region, i island group
  "Range/mtn": "m", Desert: "d", Plateau: "p", Plain: "p", Basin: "p", Lowland: "p", Wetlands: "p", Valley: "p", Geoarea: "g" };
const SKIP = new Set(["Iberian Peninsula", "Punjab", "Caatinga", "Siwalik Hills", "Ahag", "Appennino Ligure", "Crystal Mountain", "Entre Ríos", "American Highland", "Dome A", "Dome C", "Dome F", "Talos Dome", "Hollick-Kenyon Plateau", "Rockefeller Plateau", "Pensacola Mountains", "Queen Maud Mountains",
  "Antarctic Plateau", "Transantarctic Mountains", "Alaska", "East Antarctica", "West Antarctica", "Marie Byrd Land", "Queen Maud Land", "Wilkes Land", "Coats Land", "Ellsworth Land", "Enderby Land", "Graham Land", "Kemp Land", "Knud Ramussen Land", "Mac. Robertson Land", "New Swabia", "Palmer Land", "Victoria Land", "Balochistan", "Banadir", "Hexi Corridor", "Jutland", "Riverina", "Chaco Austral", "Chaco Boreal", "Cordillera Occidental", "Cordillera Oriental", "Allegheny Plateau", "Cumberland Plateau", "Grande Sertão Veredas National Park", "Iwembere Steppe", "Laurentides", "Turan Depression", "Selva", "High Atlas", "Saharan Atlas", "Western Plateau", "Sudd", "Vychegda Lowland"]);
const NAME = { "Pamir mountains": "Pamir", "Amazon basin": "Amazon Basin", "Congo basin": "Congo Basin", "Southern Alps/Kā Tiritiri o te Moana": "Southern Alps", "Elburz Mountains": "Alborz", "Rub' al Khali": "Empty Quarter", "Great Rift Valley": "Great Rift Valley", "Betpak-Dala": "Betpak-Dala", "Atlantic coastal plain": "Atlantic Plain", "Pontic-Caspian steppe": "Pontic Steppe", "Murray–Darling basin": "Murray–Darling Basin", "Kyzyl Kum": "Kyzylkum" };
const props = f => Object.fromEntries(Object.entries(f.properties).map(([k, v]) => [k.toLowerCase(), v]));
const names = [], seen = new Set();
for (const f of read(`${DEM}/ne_10m_geography_regions_polys.geojson`).features) {
  const p = props(f), n0 = p.name_en || p.name, k = pick[p.featurecla]; if (/Lowlands|coastal plain|Bolshezem|Canadian Shield/.test(n0)) p.scalerank = 4; if (!k || p.scalerank > 4 || SKIP.has(n0) || !f.geometry) continue;
  const n = NAME[n0] || n0; if (seen.has(n)) continue; seen.add(n);
  const s = spine(f.geometry); names.push([n, k, p.scalerank, s.h, s.pts.flat()]);
}
const OCEANS = [["Atlantic Ocean", -46, 27, 32], ["Atlantic Ocean", -15, -22, 28], ["Pacific Ocean", -148, 22, 44], ["Pacific Ocean", -118, -28, 44], ["Pacific Ocean", 165, 14, 26], ["Indian Ocean", 79, -24, 40], ["Arctic Ocean", -10, 84, 60], ["Southern Ocean", 60, -60, 60], ["Southern Ocean", -110, -62, 60]];
for (const [n, x, y, w] of OCEANS) names.push([n, "o", 0, 14, d3.range(9).flatMap(i => [r2(x - w / 2 + w * i / 8), r2(y + 2.2 * Math.cos((i / 8 - .5) * Math.PI))])]);
for (const f of read(`${DEM}/ne_10m_geography_marine_polys.geojson`).features) { const p = props(f), n = p.name_en || p.name; if (p.scalerank < 1 || p.scalerank > 3 || seen.has(n) || /Campeche|Honduras|Luzon/.test(n)) continue; seen.add(n); const s = spine(f.geometry); names.push([n, "s", p.scalerank, s.h, s.pts.flat()]); }
names.sort((a, b) => a[2] - b[2]);

// ---- routes ----------------------------------------------------------------------------------------------------------------------
const KM = 6371, dist = (a, b) => d3.geoDistance(a, b) * KM;
function smooth(p) {
  const out = []; p = p.map(q => [q[0], q[1]]);
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], m = Math.max(4, Math.ceil(dist(b, c) / 25)), len = Math.hypot(c[0] - b[0], c[1] - b[1]), tan = (u, v, w) => { const l1 = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, l2 = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1, x = (v[0] - u[0]) / l1 + (w[0] - v[0]) / l2, y = (v[1] - u[1]) / l1 + (w[1] - v[1]) / l2; return [x * len * .42, y * len * .42]; }, t1 = tan(a, b, c), t2 = tan(b, c, d);
    for (let j = 0; j < m; j++) { const t = j / m, t_2 = t * t, t3 = t_2 * t, h = [2 * t3 - 3 * t_2 + 1, t3 - 2 * t_2 + t, -2 * t3 + 3 * t_2, t3 - t_2]; out.push([0, 1].map(k => h[0] * b[k] + h[1] * t1[k] + h[2] * c[k] + h[3] * t2[k])); } }
  out.push(p[p.length - 1]); return out;
}
const routes = C.routes.map(r => {
  const fine = smooth(r.p), far = [0]; for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + dist(fine[i - 1], fine[i]));
  const total = far[far.length - 1], N = 240, pts = [], raw = [];
  let k = 1; for (let i = 0; i < N; i++) { const d = total * i / (N - 1); while (k < far.length - 1 && far[k] < d) k++; const t = Math.max(0, Math.min(1, (d - far[k - 1]) / (far[k] - far[k - 1] || 1))); pts.push([0, 1].map(q => fine[k - 1][q] + (fine[k][q] - fine[k - 1][q]) * t)); }
  // roads and railways look for the valley: the lowest ground within about 5 km, and never higher than the highest pass
  const pass = d3.max(r.p, p => p[3]) || 9999;
  for (const [x, y] of pts) raw.push(r.sea ? elev(x, y) : Math.min(pass, d3.min([-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => elev(x + i * .044, y + j * .044))))));
  const stops = []; let from = 0;
  r.p.forEach(p => { let bi = from, bd = 1e9; for (let i = from; i < N; i++) { const d = dist(pts[i], p); if (d < bd) { bd = d; bi = i; } } from = bi; if (p[3]) for (let j = -3; j <= 3; j++) if (raw[bi + j] != null) raw[bi + j] = Math.max(raw[bi + j], p[3] - Math.abs(j) * 130); if (p[3]) raw[bi] = p[3]; if (p[2]) stops.push([p[2], bi]); });
  if (!r.sea) raw.forEach((v, i) => { if (v < 1) raw[i] = 1; });   // roads near the coast
  else raw.forEach((v, i) => { if (v > -5) raw[i] = -5; });
  const land = []; if (!r.sea) for (const p of pts) { const c = country(p); if (c && !land.includes(c)) land.push(c); } else for (const p of pts) { const c = nearCountry(p); if (c && !land.includes(c)) land.push(c); }
  if (r.c) land.splice(0, 99, ...r.c);
  const { p, ...rest } = r;
  return { ...rest, pts: pts.map(q => q.map(r2)).flat(), e: raw.map(Math.round), l: pts.map(q => life(...q)).join(""), stops, c: land, km: Math.round(total) };
});

// ---- landmarks: a cut through the ground, 120 points, from finer height tiles -------------------------------------------------------
const SPAN = { everest: 70, k2: 60, annapurna: 60, kailash: 40, denali: 70, aconcagua: 110, chimborazo: 110, cotopaxi: 60, elbrus: 60, kilimanjaro: 60, fuji: 35, maunakea: 260, teide: 160, mariana: 320, erebus: 45, uluru: 6, table: 12, sugarloaf: 5, grandcanyon: 26, fishriver: 14, colca: 30, deadsea: 60, titicaca: 160, baikal: 90, uyuni: 180, roraima: 30, krakatoa: 25, vesuvius: 20, etna: 35, matterhorn: 25, montblanc: 35, danakil: 110, milford: 25, geiranger: 25, angel: 25, halfdome: 25, monument: 12, sossusvlei: 60, halong: 0, bromo: 25, ararat: 50, nyiragongo: 40, table2: 0, paine: 30, fitzroy: 40, cappadocia: 40, perito: 40, wadirum: 25 };
const NS = new Set(["grandcanyon", "colca", "everest", "elbrus", "bromo", "matterhorn"]);   // cut from north to south, across the range
const tiles = new Map();
async function tile(z, x, y) { const k = `${z}/${x}/${y}`; if (!tiles.has(k)) tiles.set(k, fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`).then(r => r.arrayBuffer()).then(b => PNG.sync.read(Buffer.from(b)))); return tiles.get(k); }
async function high(z, lon, lat) { const n = 2 ** z * 256, x = (lon + 180) / 360 * n, y = (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2 * n, t = await tile(z, Math.floor(x / 256), Math.floor(y / 256)), i = (Math.floor(y % 256) * 256 + Math.floor(x % 256)) * 4; return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768; }
async function cut([id, lon, lat, , kind, h]) {
  const s = SPAN[id]; if (!s) return null; const N = 121, ns = NS.has(id), e = [], l = [], z = Math.max(5, Math.min(11, Math.round(Math.log2(40075 * Math.cos(lat * RAD) / 256 / (s * 2 / N)))));
  for (let i = 0; i < N; i++) { const d = (i / (N - 1) * 2 - 1) * s, x = ns ? lon : lon + d / 111.32 / Math.cos(lat * RAD), y = ns ? lat - d / 111.32 : lat; e.push(await high(z, x, y)); l.push(life(x, y)); }
  // the highest (or deepest) point lies between the samples: raise the nearest top to the true height
  if (h != null && /peak|horn|volcano|fire|kili|uluru|mesa|dome|deep|towers/.test(kind)) { const m = (N - 1) / 2, sign = kind === "deep" ? -1 : 1; let b = m; for (let i = m - 8; i <= m + 8; i++) if (e[i] * sign > e[b] * sign) b = i; if (e[b] * sign < h * sign) { const up = h - e[b]; for (let j = -3; j <= 3; j++) e[b + j] += up * Math.exp(-j * j / 2.4); } e[b] = h; }
  return { s, ns: ns || undefined, e: e.map(Math.round), l: l.join("") };
}
(async () => {
  const marks = await Promise.all(C.landmarks.map(async m => { const [id, x, y, n, k, h, r, t] = m; return { id, ll: [x, y], n, k, h, r, t, c: C.countries[id] || [nearCountry([x, y])].filter(Boolean), cut: await cut(m) }; }));
  const out = { names, routes, marks };
  fs.writeFileSync(`${V}/data/landscape.json`, JSON.stringify(out));
  console.log(names.length, "names,", routes.map(r => `${r.id} ${r.km} km max ${d3.max(r.e)} ${r.c}`).join("\n"), "\n" + marks.map(m => `${m.id}:${m.c}${m.cut ? ` ${d3.min(m.cut.e)}..${d3.max(m.cut.e)}` : ""}`).join(", "), fs.statSync(`${V}/data/landscape.json`).size);
})();
