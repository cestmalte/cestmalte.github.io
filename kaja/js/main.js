/* cestmalte.eu/kaja: thousands of dots, purple for women and orange for men, become the globe and then Kaja's name.
   The story is a generator that yields once per frame, so everything runs on one clock.
   Data: scripts/build_dots.mjs -> data/dots.json. Colours follow the "Gender ratio" map in v0.15 (--sex-1 to --sex-5), brighter for the dark background. */
import { makeGL } from "./gl.js";
import { makeMusic } from "./music.js";

const $ = s => document.querySelector(s), { sin, cos, PI, min, max, sqrt, tan, random, round } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const rad = PI / 180, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, music = makeMusic();
const WOMEN = [.66, .48, 1], MEN = [1, .56, .2], NONE = [.4, .35, .46];
const SCALE = [[90, [.55, .30, 1]], [98, [.76, .66, 1]], [102.0001, [.98, .92, .80]], [110.0001, [1, .74, .38]], [1e9, [1, .43, .08]]];   // upper limits as on the map
const colourOf = v => (v == null ? NONE : SCALE.find(([top]) => v < top)[1]);
const F = 1 / tan(20 * rad), MAX_MEN = 250, EXTRA = 7000;   // EXTRA: second dots on top of others, which later write the name

let G, D, N, W, H, dpr, globe, mapCol, A, C, clock = 0, dt = 0, year = null, plucked = 0;
const view = { lon: 10, lat: 20, dist: 3.6, x: 0, y: 0 }, u = { uGlobe: 0, uName: 0, uMap: 0, uIntro: 0, uBall: 0, uIn: 0, uMen: 0, uNear: 0, uFocus: 0, uNamePx: 3 };
let free = false, ended = false, spin = 0, vel = null, drag = null;

const valueAt = (p, y) => { if (!p.sex) return null; const i = clamp(y - D.from, 0, p.sex.length - 1), a = p.sex[Math.floor(i)], b = p.sex[Math.ceil(i)]; return a == null || b == null ? p.sex[p.sex.length - 1] : lerp(a, b, i % 1); };
const place = id => D.places.find(p => p.id === id);

function build() {
  const d = D.dots, n0 = d.length / 4; for (let i = 0; i < EXTRA; i++) { const j = 4 * Math.floor(random() * n0); d.push(d[j], d[j + 1], d[j + 2], d[j + 3]); } N = d.length / 4;
  const cloud = new Float32Array(N * 3), r = new Float32Array(N * 4), self = new Float32Array(N * 3); globe = new Float32Array(N * 3); mapCol = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const lon = d[4 * i] / 100 * rad, lat = d[4 * i + 1] / 100 * rad, sex = D.places[d[4 * i + 2]].sex?.at(-1) ?? 100, man = random() < sex / (100 + sex);
    globe.set([cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)], 3 * i);
    const q = .12 + 1.55 * sqrt(random()), a = (man ? PI : 0) + q * 2.6 + (random() + random() - 1) * 1.15; cloud.set([q * cos(a), q * sin(a), (random() - .5) * .22 * (1.9 - q)], 3 * i);
    r.set([random(), random(), i < N - EXTRA ? random() : -random(), d[4 * i + 3] ? d[4 * i + 2] + 1 : 0], 4 * i); self.set(man ? MEN : WOMEN, 3 * i);
  }
  A = { aGlobe: [G.buffer(globe), 3], aCloud: [G.buffer(cloud), 3], aR: [G.buffer(r), 4], aSelf: [G.buffer(self), 3], aMap: [G.buffer(mapCol), 3], aName: [G.buffer(new Float32Array(N * 3).fill(-10)), 3] };
  // two discs of dots, like seeds in a sunflower: 100 women, and up to 250 men
  const at = [], side = [];
  for (const [n, s] of [[100, 0], [MAX_MEN, 1]]) for (let i = 0; i < n; i++) { const q = sqrt(i + .5), a = i * 2.39996; at.push(q * cos(a), q * sin(a), i, i >= 100 ? 1 : 0); side.push(s); }
  C = { aAt: [G.buffer(new Float32Array(at)), 4], aSide: [G.buffer(new Float32Array(side)), 1] };
  setYear(D.to);
}
function setYear(y) {
  if (y === year) return; year = y; const c = D.places.map(p => colourOf(valueAt(p, y)));
  for (let i = 0; i < N; i++) mapCol.set(c[D.dots[4 * i + 2]], 3 * i);
  G.update(A.aMap[0], mapCol);
}

// ---- where things are on the screen ----
const wide = () => (W >= 800 && W / H >= 1.25) || H <= 520;
function resize() {
  W = innerWidth; H = innerHeight; dpr = min(devicePixelRatio || 1, 2); G.size(round(W * dpr), round(H * dpr));
  if (ended) Object.assign(view, endView()); if (ended || u.uName) writeName(); if (u.uIn) discs();
}
const distFor = px => sqrt((F * H / px) ** 2 + 1);   // how far away the camera is when the globe is px wide
function endView() { const [w, x, y] = wide() ? [min(W * .46, H * .84), W * .72, H * .5] : [min(W * .84, H * .4), W * .5, H * .43]; return { dist: distFor(w), x: x / W * 2 - 1, y: 1 - y / H * 2 }; }
const wholeView = () => ({ dist: distFor(wide() ? H * .68 : min(W * .92, H * .6)), x: 0, y: wide() ? .16 : .1 });
const closeView = c => ({ lon: c.at[0], lat: c.at[1], dist: 1 + c.near * (wide() ? 1 : 1.15), x: 0, y: -.12 });

function writeName() {
  const e = endView(), [x, y, w, h, align] = wide() ? [W * .06, H * (H <= 520 ? .09 : .17), W * .36, H * .25, 0] : [W * .11, H * .075, W * .78, H * .125, .5];
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true }); cv.width = 900; cv.height = 300; g.font = "800 220px Unbounded, system-ui, sans-serif"; g.fillText("Kaja", 20, 215);
  const d = g.getImageData(0, 0, 900, 300).data, px = []; let x0 = 900, x1 = 0, y0 = 300, y1 = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { const a = i / 4 % 900, b = i / 4 / 900 | 0; px.push([a, b]); x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); }
  const s = min(w / (x1 - x0), h / (y1 - y0)), left = x + (w - s * (x1 - x0)) * align, area = px.length * s * s, n = clamp(round(area / 7), 1800, EXTRA * .97), g2 = sqrt(px.length / n), dots = [], name = new Float32Array(N * 3).fill(-10);
  const inside = new Set(px.map(([a, b]) => b * 900 + a));
  for (let q = 0, b = y0; b <= y1; b += g2 * .866, q++) for (let a = x0 + (q % 2) * g2 / 2; a <= x1; a += g2) if (inside.has(round(b) * 900 + round(a))) dots.push([a, b]);
  // world position so that it lands there on the screen (plane z = 0)
  dots.slice(0, EXTRA).forEach(([a, b], i) => { const sx = (left + (a - x0) * s) / W * 2 - 1, sy = 1 - (y + (b - y0) * s) / H * 2; name.set([(sx - e.x) * e.dist * W / H / F, (sy - e.y) * e.dist / F, (a - x0) / (x1 - x0)], 3 * (N - EXTRA + i)); });
  u.uNamePx = g2 * s * .98 * dpr; G.update(A.aName[0], name);
}
function discs() {
  const step = min(W * .0125, H * .0105, 9), gap = min(W * .23, step * 21), y = H * (wide() ? .25 : .27);
  u.uStep = step; u.uW = [W / 2 - gap, y]; u.uM = [W / 2 + gap, y]; u.uFrom = [W / 2, H * .56];
  const below = y + step * 16.4 + 6;
  for (const [el, x] of [[$("#women"), u.uW[0]], [$("#men"), u.uM[0]]]) el.style.transform = `translate(${x}px, ${below}px) translateX(-50%)`;
}

function rot() {   // turns the globe so that lon, lat faces the camera
  const a = -view.lon * rad, b = view.lat * rad, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  return [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca];
}
function draw() {
  G.frame({ ...u, uRot: rot(), uDist: view.dist, uAsp: W / H, uF: F, uPx: H * dpr * F / 2, uOff: [view.x, view.y], uTime: clock, uScreen: [W, H], uDpr: dpr }, A, N, C, 100 + MAX_MEN);
}

// ---- the story ----
let tapped = false, run;
function* tween(d, f) { let t = 0; f(0); while (t < d) { yield; t += dt; f(clamp(t / d)); } }
function* wait(d) { let t = 0; while (t < d) { yield; t += dt; } }
function say(big, small = "") { $("#say").classList.toggle("on", !!big); if (big) { $("#say strong").textContent = big; $("#say span").innerHTML = small; } }
function moveTo(to) {
  const a = { ...view }, b = { ...a, ...to }; b.lon = a.lon + ((b.lon - a.lon + 540) % 360 + 360) % 360 - 180;
  const turn = Math.hypot(b.lon - a.lon, b.lat - a.lat), up = clamp(turn / 70) * 1.6;
  return t => { const k = ease(t); for (const n of ["lon", "lat", "x", "y"]) view[n] = lerp(a[n], b[n], k); view.dist = 1 + (a.dist - 1) ** (1 - k) * (b.dist - 1) ** k + up * sin(PI * t) ** 2; };
}
const tags = on => document.querySelectorAll(".tag").forEach(e => e.classList.toggle("on", on));
function men(v) { u.uMen = v; $("#women b").textContent = 100; $("#men b").textContent = round(v); }

const STOPS = [
  { id: "MDA", at: [28.6, 47.2], near: .5, big: "Moldova", small: "Fewer men per woman than any other country" },
  { id: "PAN", at: [-80.2, 8.5], near: .55, big: "Panama", small: "As many men as women" },
  { id: "QAT", at: [51.2, 25.2], near: .42, big: "Qatar", small: "More men per woman than any other country. Many are workers from abroad.", years: true },
];

function* story() {
  Object.assign(view, { lon: -20, lat: 18 }, wholeView()); Object.assign(u, { uGlobe: 0, uName: 0, uMap: 0, uBall: 0, uIn: 0, uNear: 0 });
  $("#start").hidden = false; tapped = false; let t = 0; while (!tapped) { u.uIntro = min(1, t); yield; t += dt; }
  u.uIntro = 1; $("#start").hidden = true; if (calm) return yield* finale(true);
  $("#skip").hidden = false;

  say("Imagine every dot is a person", `<i class="w">Purple</i> for women, <i class="m">orange</i> for men`); yield* wait(3);
  music.whoosh(3);
  yield* tween(3.6, k => { u.uGlobe = k; u.uBall = ease(clamp(k * 1.6 - .6)); view.lon += dt * 14; });
  say("Together, it's almost even", `${round(D.world.at(-1))} men for every 100 women in the world`);
  yield* tween(3.4, () => { view.lon += dt * 14; });
  say("Country by country, it isn't", `<i class="w">Purple</i>: more women. <i class="m">Orange</i>: more men.`); music.whoosh(1.6);
  yield* tween(5, k => { u.uMap = clamp(k * 2.4); view.lon += dt * 14; });

  for (const c of STOPS) {
    const p = place(c.id), now = p.sex.at(-1), first = c.years ? p.sex[0] : now;
    say(""); music.whoosh(1.6); const go = moveTo(closeView(c)), n0 = u.uNear;
    yield* tween(2.3, k => { go(k); u.uNear = lerp(n0, 1, ease(k)) - .7 * n0 * sin(PI * k); if (k > .5) { u.uFocus = D.places.indexOf(p) + 1; if (c.years) setYear(D.from); } });
    say(c.big, c.small); discs(); men(first); tags(true); if (c.years) { $("#year").textContent = D.from; $("#year").classList.add("on"); }
    plucked = 0;
    yield* tween(1.5, k => { u.uIn = k; if (k * 8 > plucked) music.pluck(plucked++ / 8 * .6); });
    if (c.years) {
      yield* wait(.6); plucked = 0;
      yield* tween(5.5, k => { const y = lerp(D.from, D.to, k); setYear(round(y)); $("#year").textContent = round(y); men(valueAt(p, y)); if (k * 26 > plucked) music.pluck(clamp(u.uMen / 250) * .7 + .25 * (plucked++ % 3) / 3); });
    }
    yield* wait(c.years ? 2.4 : 2);
    tags(false); $("#year").classList.remove("on"); yield* tween(.5, k => { u.uIn = .8 * (1 - k); }); u.uIn = 0;
  }
  yield* finale();
}

function* finale(still) {
  $("#skip").hidden = true; say(""); tags(false); $("#year").classList.remove("on"); u.uIn = 0; u.uIntro = 1; setYear(D.to); writeName();
  const move = moveTo({ lon: 25, lat: 22, ...endView() }), g0 = u.uGlobe, m0 = u.uMap, b0 = u.uBall, n0 = u.uNear;
  if (still) { move(1); u.uGlobe = u.uBall = u.uMap = u.uName = 1; u.uNear = 0; }
  else {
    music.whoosh(2.4);
    yield* tween(2.4, k => { move(k); u.uGlobe = lerp(g0, 1, k); u.uBall = lerp(b0, 1, k); u.uMap = lerp(m0, 1, k); u.uNear = lerp(n0, 0, k); });
    music.chime(); yield* tween(2.6, k => { u.uName = k; view.lon -= dt * 4 * ease(k); });
  }
  ended = free = true; spin = calm ? 0 : -4; $("#hint").textContent = "Turn the globe, or tap a country."; $("#end").hidden = false; void $("#end").offsetWidth;
  for (const el of $("#end").children) { el.classList.add("on"); if (!still) yield* wait(.5); }
  while (true) yield;
}

// ---- afterwards: turn the globe, tap a country ----
function turn(dx, dy) { view.lon -= dx; view.lat = clamp(view.lat + dy, -75, 75); }
function pick(x, y) {   // the point of the globe under the finger, then the nearest dot
  const ax = (x / W * 2 - 1 - view.x) * W / H / F, ay = (1 - y / H * 2 - view.y) / F, a = ax * ax + ay * ay + 1, q = view.dist ** 2 - a * (view.dist ** 2 - 1); if (q < 0) return null;
  const t = (view.dist - sqrt(q)) / a, p = [ax * t, ay * t, view.dist - t], m = rot(), v = [0, 1, 2].map(i => m[3 * i] * p[0] + m[3 * i + 1] * p[1] + m[3 * i + 2] * p[2]);
  let best = .9985, at = -1; for (let i = 0; i < N; i++) { const s = globe[3 * i] * v[0] + globe[3 * i + 1] * v[1] + globe[3 * i + 2] * v[2]; if (s > best) { best = s; at = i; } }
  return at < 0 ? null : D.places[D.dots[4 * at + 2]];
}
function controls() {
  const el = $("#sky"); let x0, y0;
  el.addEventListener("pointerdown", e => { if (!free) return; el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, far: false }; x0 = e.clientX; y0 = e.clientY; vel = null; spin = 0; });
  el.addEventListener("pointermove", e => { if (!drag) return; const k = (view.dist - 1) * 2 / F / H / rad, dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k; if (Math.hypot(e.clientX - x0, e.clientY - y0) > 6) drag.far = true; drag.x = e.clientX; drag.y = e.clientY; if (drag.far) { turn(dx, dy); vel = [clamp(dx * 60, -150, 150), clamp(dy * 60, -150, 150)]; } });
  el.addEventListener("pointerup", e => { if (drag && !drag.far) { const p = pick(e.clientX, e.clientY); if (p) { $("#hint").textContent = p.sex ? `${p.name}: ${round(p.sex.at(-1))} men per 100 women` : `${p.name}: no figures`; music.pluck(p.sex ? clamp((p.sex.at(-1) - 80) / 60) : 0); } } drag = null; });
  el.addEventListener("pointercancel", () => { drag = null; });
}

// ---- running ----
function reset() { free = ended = false; vel = drag = null; spin = 0; $("#end").hidden = true; for (const el of $("#end").children) el.classList.remove("on"); setYear(D.to); run = story(); }
function tick(d) {
  dt = d; clock += d; run.next();
  if (free && !drag) { if (vel) { turn(vel[0] * d, vel[1] * d); vel = vel.map(v => v * Math.exp(-3 * d)); } else view.lon += spin * d; }
  music.tick();
}
const SPEAKER = on => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;

async function begin() {
  D = await fetch("data/dots.json").then(r => { if (!r.ok) throw new Error("dots.json " + r.status); return r.json(); });
  await Promise.race([document.fonts.load("800 100px Unbounded", "Kaja"), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  G = makeGL($("#sky")); Object.assign(u, { uStep: 1, uW: [0, 0], uM: [0, 0], uFrom: [0, 0] }); build(); resize(); controls(); reset();
  addEventListener("resize", resize);
  $("#sky").addEventListener("webglcontextlost", () => location.reload());
  $("#go").onclick = () => { tapped = true; music.start(); $("#sound").hidden = false; };
  $("#skip").onclick = () => { run = finale(calm); };
  $("#again").onclick = () => { reset(); tapped = false; };
  $("#sound").innerHTML = SPEAKER(true);
  $("#sound").onclick = () => { const on = music.toggle(); $("#sound").innerHTML = SPEAKER(on); $("#sound").setAttribute("aria-pressed", on); };
  document.addEventListener("visibilitychange", () => music.pause(document.hidden));
  let last = 0; window.STORY = { tick, draw, view, u, hold: false };   // for the tests: set hold and step the clock by hand
  const frame = now => { if (!window.STORY.hold) { tick(clamp((now - last) / 1000, 0, .05)); draw(); } last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(t => { last = t; frame(t); });
}
begin().catch(err => {
  console.error(err); document.body.insertAdjacentHTML("beforeend", `<p class="plain">This page can't run on this device, sorry. <a href="/explore2/#mode=sex">Open the map instead</a></p>`);
});
