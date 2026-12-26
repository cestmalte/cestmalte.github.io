// Builds data/globe.json for cestmalte.eu/bianka: the land as dots, and the shape of every country on data/stops.json,
// cut into triangles small enough to follow the curve of the globe. Shapes: v0.14/data/world.topo.json (Natural Earth, public domain).
// Run: node bianka/scripts/build_globe.mjs   (after changing data/stops.json; new stops need a flag in flags/ too)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ShapeUtils, Vector2 } from "../vendor/three.module.min.js";
const require = createRequire(import.meta.url), here = p => new URL(p, import.meta.url);
const d3 = require("../../v0.14/vendor/d3.min.js"), topojson = require("../../v0.14/vendor/topojson-client.min.js");
const topo = JSON.parse(readFileSync(here("../../v0.14/data/world.topo.json"))), stops = JSON.parse(readFileSync(here("../data/stops.json")));
const shapes = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;
const r2 = x => Math.round(x * 100) / 100;

// ---- land dots: evenly spread points that fall on land ----
const N = 64000, dots = [], golden = Math.PI * (3 - Math.sqrt(5));
const boxed = shapes.map(f => ({ f, b: d3.geoBounds(f) }));
for (let i = 0; i < N; i++) {
  const y = 1 - 2 * (i + .5) / N, lat = Math.asin(y) * 180 / Math.PI, lon = ((i * golden * 180 / Math.PI) % 360 + 540) % 360 - 180;
  const hit = boxed.some(({ f, b }) => lat >= b[0][1] && lat <= b[1][1] && (b[0][0] <= b[1][0] ? lon >= b[0][0] && lon <= b[1][0] : lon >= b[0][0] || lon <= b[1][0]) && d3.geoContains(f, [lon, lat]));
  if (hit) dots.push(Math.round(lon * 10), Math.round(lat * 10));
}

// ---- countries ----
const MAX = 3;   // degrees: longest edge of a triangle
function mesh(polys) {
  const v = [], key = new Map(), tri = [], walls = [];
  const add = (x, y) => { x = r2(x); y = r2(y); const k = x + "," + y; if (!key.has(k)) { key.set(k, v.length / 2); v.push(x, y); } return key.get(k); };
  for (const rings of polys) {
    const rs = rings.map(r => r.slice(0, -1).map(([x, y]) => new Vector2(x, y))).filter(r => r.length > 2);
    if (!rs.length) continue;
    const flat = rs.flat();
    const cut = (a, b, c) => {
      const e = [[a, b, c], [b, c, a], [c, a, b]].sort((p, q) => len(q) - len(p))[0];
      if (len(e) <= MAX) { tri.push(add(a.x, a.y), add(b.x, b.y), add(c.x, c.y)); return; }
      const [p, q, o] = e, m = new Vector2((p.x + q.x) / 2, (p.y + q.y) / 2);
      cut(p, m, o); cut(m, q, o);
    };
    ShapeUtils.triangulateShape(rs[0], rs.slice(1)).forEach(t => cut(...t.map(i => flat[i])));
    rs.forEach(r => walls.push(r.map(p => add(p.x, p.y))));
  }
  return { v, tri, walls };
}
const len = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
const countries = stops.map(([id, iso, name, hi, emoji, at, note]) => {
  const f = shapes.find(s => s.properties.part === id);
  if (!f) throw new Error("no shape for " + id);
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const big = polys.map(c => ({ type: "Polygon", coordinates: c })).sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0];
  return { id, iso, name, hi, emoji, note, at: at || d3.geoCentroid(big).map(r2), area: +(d3.geoArea(f) * 6371 ** 2).toFixed(0), ...mesh(polys) };
});
writeFileSync(here("../data/globe.json"), JSON.stringify({ dots, countries }));
console.log(dots.length / 2, "dots,", countries.length, "stops,", countries.reduce((n, c) => n + c.tri.length / 3, 0), "triangles");
