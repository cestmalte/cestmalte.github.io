// Builds data/dots.json for cestmalte.eu/kaja: evenly spread points on land, the country of each point, and men per 100 women.
// Shapes: v0.15/data/world.topo.json (Natural Earth, public domain). Figures: v0.15/data/people.json (World Bank, CC BY 4.0).
// Run: node kaja/scripts/build_dots.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), here = p => new URL(p, import.meta.url), json = p => JSON.parse(readFileSync(here(p)));
const d3 = require("../../v0.15/vendor/d3.min.js"), topojson = require("../../v0.15/vendor/topojson-client.min.js");
const topo = json("../../v0.15/data/world.topo.json"), people = json("../../v0.15/data/people.json");
const CLOSE = ["MDA", "PAN", "QAT", "BHR", "KWT", "ARE"];   // seen from close up, so they get finer dots
const FROM = 1960, TO = 2025, i0 = people.years.indexOf(FROM), i1 = people.years.indexOf(TO);

const shapes = topojson.feature(topo, Object.values(topo.objects)[0]).features.filter(f => f.properties.part !== "ATA").map(f => ({ f, b: d3.geoBounds(f), ...f.properties }));
const inBox = (b, lon, lat) => lat >= b[0][1] && lat <= b[1][1] && (b[0][0] <= b[1][0] ? lon >= b[0][0] && lon <= b[1][0] : lon >= b[0][0] || lon <= b[1][0]);
const places = [], index = new Map(), dots = [];
function place(s) {   // a territory without its own figure counts with the country it belongs to
  const id = people.sex[s.part] ? s.part : s.id || s.part;
  if (!index.has(id)) { index.set(id, places.length); places.push({ id, name: shapes.find(x => x.part === id)?.partName || s.partName, sex: people.sex[id]?.slice(i0, i1 + 1) || null }); }
  return index.get(id);
}
function spread(n, list, fine) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const lat = Math.asin(1 - 2 * (i + .5) / n) * 180 / Math.PI, lon = ((i * golden * 180 / Math.PI) % 360 + 540) % 360 - 180;
    const s = list.find(s => inBox(s.b, lon, lat) && d3.geoContains(s.f, [lon, lat]));
    if (s && CLOSE.includes(s.part) === fine) dots.push(Math.round(lon * 100), Math.round(lat * 100), place(s), +fine);
  }
}
spread(90000, shapes, false);
spread(1400000, shapes.filter(s => CLOSE.includes(s.part)), true);
writeFileSync(here("../data/dots.json"), JSON.stringify({ from: FROM, to: TO, world: people.sex.WLD.slice(i0, i1 + 1), places, dots }));
console.log(dots.length / 4, "dots,", places.length, "places; no figures:", places.filter(p => !p.sex).map(p => p.name).join(", "));
