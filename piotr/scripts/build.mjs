// Builds the data for cestmalte.eu/piotr:
//   data/moai.bin   a moai, sculpted as a distance field and turned into a mesh (surface nets), with baked shade
//   data/dots.bin   the land of the globe as evenly spread points (lon, lat in 1/100 degree)
// Shapes of the land: v0.16/data/world.topo.json (Natural Earth, public domain).
// Run: node piotr/scripts/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), here = p => new URL(p, import.meta.url);
const { sqrt, abs, min, max, sin, cos, floor, hypot, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;

// ---- the statue, front towards +z, feet at y = 0 ----
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
const box = (x, y, z, w, h, d, r) => { const a = abs(x) - w + r, b = abs(y) - h + r, c = abs(z) - d + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; };
const ball = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g ? k * (k - 1) / g : -min(a, b, c); };
const rod = (p, a, b, r) => { const d = [0, 1, 2].map(i => b[i] - a[i]), q = [0, 1, 2].map(i => p[i] - a[i]), t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return hypot(...q.map((v, i) => v - d[i] * t)) - r; };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), h = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function moai(X, y, z) {
  const x = abs(X), p = [x, y, z];
  // body: wide shoulders, a round belly, arms down the sides and long hands that meet in front
  const wB = mix(.66, .84, clamp(y / 1.6));
  let d = box(x, y - .85, z + .06, wB, .98, .47 - .05 * y, .26);
  d = smin(d, ball(x, y - .72, z - .16, .56, .62, .38), .2);
  d = smin(d, rod(p, [.8, 1.5, -.02], [.77, .55, .1], .15), .07);
  d = smin(d, rod(p, [.76, .55, .12], [.17, .32, .49], .085), .06);
  // head: long, a little narrower at the top, leaning back
  const hz = z - .06 + (y - 2.2) * .1, wH = mix(.60, .50, clamp((y - 2) / 2.1)) + .035 * sin(clamp((y - 1.95) / .7) * PI);
  let h = box(x, y - 2.98, hz, wH, 1.17, .5, .19);
  h = smax(h, -(box(x, y - 2.72, hz - .62, .5, .56, .2, .16)), .12);                                   // the face lies deeper than the brow
  h = smin(h, box(x, y - 3.42 - .05 * x, hz - .46, .5, .13, .15, .09), .07);                            // brow
  h = smax(h, -ball(x - .25, y - 3.17, hz - .52, .17, .13, .15), .06);                                 // eye sockets
  const n = clamp((3.42 - y) / .85);                                                                   // nose: from the brow, wider and further out below
  h = smin(h, box(x, y - 3.0, hz - mix(.42, .56, n), mix(.085, .17, n), .42, mix(.12, .2, n), .07), .06);
  h = smin(h, ball(x - .15, y - 2.66, hz - .57, .1, .1, .13), .05);
  h = smin(h, box(x, y - 2.38, hz - .47 + x * x * .5, .3, .05, .13, .045), .04);                       // lips, pushed out
  h = smin(h, box(x, y - 2.25, hz - .46 + x * x * .5, .27, .05, .12, .045), .04);
  h = smin(h, box(x, y - 2.02, hz - .4, .36, .13, .2, .12), .1);                                       // chin
  let ear = box(x - wH - .015, y - 2.95, hz + .06, .075, .62, .15, .06);
  ear = smax(ear, -box(x - wH - .1, y - 2.98, hz + .03, .05, .42, .07, .04), .03);
  h = smin(h, ear, .04);
  d = smin(d, h, .1);
  d = max(d, -y);
  const e = noise(X * 2.3 + 5, y * 2.3, z * 2.3) - .5, f = noise(X * 7, y * 7 + 9, z * 7) - .5, g = noise(X * 17, y * 17, z * 17) - .5;
  return (d + e * .05 + f * .022 + g * .008) * .8;
}

function mesh(f, lo, hi, s) {   // surface nets: one point per cell that the surface crosses
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), at = (i, j, k) => (k * n[1] + j) * n[0] + i, v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const id = new Int32Array(v.length).fill(-1), pos = [], tri = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [0, 0, 0]; let m = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { if (a >> b & 1) continue; const q = a | 1 << b, A = v[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], B = v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (A < 0 === B < 0) continue; const t = A / (A - B); for (let o = 0; o < 3; o++) c[o] += (a >> o & 1) + (o === b ? t : 0); m++; }
    if (m) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + c[0] / m) * s, lo[1] + (j + c[1] / m) * s, lo[2] + (k + c[2] / m) * s); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const A = v[at(i, j, k)] < 0;
    for (const [o, q] of [[v[at(i + 1, j, k)] < 0, [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]]], [v[at(i, j + 1, k)] < 0, [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]]], [v[at(i, j, k + 1)] < 0, [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]]]]) {
      if (A === o) continue; const [a, b, c, d] = q.map(([x, y, z]) => id[at(i + x, j + y, k + z)]); tri.push(...(A ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    }
  }
  return { pos, tri };
}
const { pos, tri } = mesh(moai, [-1.2, -.12, -.95], [1.2, 4.4, 1.15], .047), N = pos.length / 3;
if (N > 65535) throw new Error("too many points for 16 bit");
const out = Buffer.alloc(8 + N * 10 + tri.length * 2); out.writeUInt32LE(N, 0); out.writeUInt32LE(tri.length, 4);
for (let i = 0; i < N; i++) {
  const p = pos.slice(3 * i, 3 * i + 3), e = .02, g = [0, 1, 2].map(a => { const q = [...p], r = [...p]; q[a] += e; r[a] -= e; return moai(...q) - moai(...r); }), l = hypot(...g), m = g.map(v => v / l);
  let shade = 0, w = 0; for (const [h, k] of [[.06, 1], [.13, .8], [.25, .6], [.45, .4]]) { shade += k * clamp(moai(...p.map((v, a) => v + m[a] * h)) / .8 / h); w += k; }
  p.forEach((v, a) => out.writeInt16LE(Math.round(v * 6000), 8 + i * 6 + a * 2)); m.forEach((v, a) => out.writeInt8(Math.round(v * 127), 8 + N * 6 + i * 3 + a)); out.writeUInt8(Math.round(255 * clamp(shade / w)), 8 + N * 9 + i);
}
tri.forEach((v, i) => out.writeUInt16LE(v, 8 + N * 10 + i * 2)); writeFileSync(here("../data/moai.bin"), out);
console.log("moai:", N, "points,", tri.length / 3, "triangles,", out.length, "bytes");

// ---- land dots ----
const d3 = require("../../explore/vendor/d3.min.js"), topojson = require("../../explore/vendor/topojson-client.min.js"), topo = JSON.parse(readFileSync(here("../../explore/data/world.topo.json")));
const land = topojson.feature(topo, Object.values(topo.objects)[0]).features.map(f => ({ f, b: d3.geoBounds(f) })), dots = [], M = 52000;
for (let i = 0; i < M; i++) {
  const lat = Math.asin(1 - 2 * (i + .5) / M) * 180 / PI, lon = ((i * PI * (3 - sqrt(5)) * 180 / PI) % 360 + 540) % 360 - 180;
  if (land.some(({ f, b }) => lat >= b[0][1] && lat <= b[1][1] && (b[0][0] <= b[1][0] ? lon >= b[0][0] && lon <= b[1][0] : lon >= b[0][0] || lon <= b[1][0]) && d3.geoContains(f, [lon, lat]))) dots.push(Math.round(lon * 100), Math.round(lat * 100));
}
writeFileSync(here("../data/dots.bin"), Buffer.from(Int16Array.from(dots).buffer)); console.log(dots.length / 2, "dots");
