/* Builds data/places.json: where to write each country's name, plus capitals and big cities.
   Usage: node scripts/build_places.js ne_10m_populated_places_simple.geojson
   (Natural Earth, public domain: github.com/nvkelso/natural-earth-vector/tree/master/geojson)
   labels: { id: [lon, lat, width] }  width = room for the name at that spot, in map units (Equal Earth, scale 1000)
   cities: [ [name, id, lon, lat, kind, people in thousands, other name] ]  kind 0 = capital, 1 = very big, 2 = big, 3 = search only */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const d3 = require(path.join(root, "vendor/d3.min.js")), topojson = require(path.join(root, "vendor/topojson-client.min.js"));
const topo = JSON.parse(fs.readFileSync(path.join(root, "data/world.topo.json")));
const shapes = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;
const entities = JSON.parse(fs.readFileSync(path.join(root, "data/core/entities.json")));
const countries = JSON.parse(fs.readFileSync(path.join(root, "data/core/countries.json"))).countries;
const proj = d3.geoEqualEarth().scale(1000).translate([0, 0]);

// room to the left and right of a point inside a ring set (even-odd), along its row
function chord(rings, x, y) {
  const xs = [];
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [x1, y1] = r[i], [x2, y2] = r[j];
    if ((y1 > y) !== (y2 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
  }
  xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i += 2) if (x >= xs[i] && x <= xs[i + 1]) return [xs[i], xs[i + 1]];
  return null;
}
const labels = {};
for (const e of entities) {
  const f = shapes.find(s => s.properties.id === e.id && s.properties.part === e.id);
  if (!f) { console.warn("no shape", e.id); continue; }
  const polys = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
  const big = d3.greatest(polys, p => d3.geoArea({ type: "Polygon", coordinates: p }));
  const rings = big.map(r => r.map(p => proj(p)));
  const ys = d3.extent(rings[0], p => p[1]), H = ys[1] - ys[0];
  let best = null;
  // the row with the most room, preferring rows near the middle of the country and with height around them
  for (let i = 1; i < 40; i++) {
    const y = ys[0] + H * i / 40, xs = d3.extent(rings[0], p => p[0]);
    for (let k = 1; k < 40; k++) {
      const c = chord(rings, xs[0] + (xs[1] - xs[0]) * k / 40, y);
      if (!c) continue;
      const mid = (c[0] + c[1]) / 2, w = c[1] - c[0];
      const up = chord(rings, mid, y - H * .06), dn = chord(rings, mid, y + H * .06);
      const room = Math.min(w, up ? up[1] - up[0] : w * .4, dn ? dn[1] - dn[0] : w * .4);
      const score = room * (1 - .45 * Math.abs(i / 40 - .5) * 2);
      if (!best || score > best.score) best = { score, x: mid, y, w: room };
    }
  }
  const ll = best ? proj.invert([best.x, best.y]) : d3.geoCentroid(f);
  labels[e.id] = [+ll[0].toFixed(2), +ll[1].toFixed(2), +(best ? best.w : 0).toFixed(1)];
}

const ids = new Set(entities.map(e => e.id));
const FIX = { KOS: "XKX", SDS: "SSD", PSX: "PSE", KA1: "KAZ", DN1: "DNK", FI1: "FIN", FR1: "FRA", NL1: "NLD", US1: "USA", GB1: "GBR", NZ1: "NZL", CH1: "CHN", IS1: "ISR", AU1: "AUS", CU1: "CUB" };
const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const cities = [], capitals = new Set();
for (const { properties: p } of JSON.parse(fs.readFileSync(process.argv[2])).features) {
  const id = [p.adm0_a3, FIX[p.adm0_a3], p.sov_a3, FIX[p.sov_a3]].find(x => ids.has(x));
  if (!id || /Scientific|Historic|Meteorological/.test(p.featurecla)) continue;
  const cap = countries[id]?.capital, own = p.adm0_a3 === id || FIX[p.adm0_a3] === id;
  // our own capital names decide (Natural Earth lists several "capitals" for some countries)
  const isCap = own && cap && !capitals.has(id) && [p.name, p.nameascii, p.namealt, p.namepar].some(n => n && plain(n) === plain(cap));
  if (isCap) capitals.add(id);
  const pop = Math.round(p.pop_max / 1000);
  const kind = isCap ? 0 : p.scalerank <= 1 || pop >= 5000 ? 1 : p.scalerank <= 3 || pop >= 1500 ? 2 : pop >= 250 || p.scalerank <= 4 ? 3 : null;
  if (kind == null) continue;
  const alt = [p.namealt, p.namepar, p.nameascii !== p.name && p.nameascii].filter(Boolean).join("|");
  cities.push([isCap ? cap : p.name, id, +p.longitude.toFixed(2), +p.latitude.toFixed(2), kind, pop, ...(alt ? [alt] : [])]);
}
// capitals Natural Earth lists under another name or not at all
const EXTRA = { AND: [1.52, 42.51, 23], CYN: [33.36, 35.19, 62], GNQ: [10.82, 1.6, 20], GRD: [-61.75, 12.05, 33], KIR: [172.98, 1.33, 70], MNG: [106.92, 47.92, 1600],
  NRU: [166.92, -0.55, 1], PLW: [134.62, 7.5, 1], SMR: [12.45, 43.94, 4], ZAF: [28.19, -25.75, 2900, "Pretoria"] };
for (const [id, [lon, lat, pop, name]] of Object.entries(EXTRA)) {
  if (capitals.has(id)) continue;
  for (let i = cities.length - 1; i >= 0; i--) if (cities[i][1] === id && Math.hypot(cities[i][2] - lon, cities[i][3] - lat) < 0.25) cities.splice(i, 1);
  capitals.add(id);
  cities.push([name || (id === "MNG" ? "Ulaanbaatar" : id === "SMR" ? "San Marino" : countries[id].capital), id, lon, lat, 0, pop]);
}
cities.sort((a, b) => a[4] - b[4] || b[5] - a[5]);
const miss = entities.filter(e => !capitals.has(e.id)).map(e => `${e.id} ${countries[e.id]?.capital}`);
console.log("capitals missing:", miss.join(", "));
console.log(cities.length, "places", d3.rollup(cities, v => v.length, c => c[4]));
fs.writeFileSync(path.join(root, "data/places.json"), JSON.stringify({ labels, cities }));
