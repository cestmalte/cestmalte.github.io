/* cestmalte.eu/bianka: a letter that folds itself into a paper plane and flies to every country Bianka has been to.
   The story is a generator (story, tour, finale) that yields once per frame, so everything runs on one clock.
   Countries and greetings: data/stops.json -> scripts/build_globe.mjs -> data/globe.json. The same list is in v0.14/js/v10.js. */
import * as THREE from "../vendor/three.module.min.js";
import { shared, night, ocean, air, landDots, country, border, glow, trail, stars, nameStars, confetti } from "./shaders.js";
import { makeStage } from "./letter.js";
import { makeMusic } from "./music.js";

const $ = s => document.querySelector(s), { sin, cos, PI, min, max, abs, hypot, acos } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), outBack = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, outCubic = t => 1 - (1 - t) ** 3;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TOTAL = 44, WORLD = 198;   // Hong Kong and Macau are stops too, but part of China in the count
const NOT_COUNTED = ["HKG", "MAC"];
// Malte has been to 39 of her 44 (his list in v0.14/js/v10.js); these five only she has
const ONLY_HERS = ["Iceland", "Cambodia", "Sri Lanka", "New Zealand", "Monaco"];
const NOTES = { home: "home", passport: "the one on your passport", farthest: "the farthest from home" };
const music = makeMusic();

const onSphere = (lon, lat, r = 1) => { const a = lon * PI / 180, b = lat * PI / 180; return V(r * cos(b) * sin(a), r * sin(b), r * cos(b) * cos(a)); };

let R, cam, scene, globe, stage, plane, W, H, S = [], land, glowPts, tourTrail, heartTrail, freeTrail, nameP, conf, sky;
const state = { free: false, dir: V(0, 0, 1), dist: 6, look: 0, tilt: 0, shift: [0, 0], fin: null, target: null, spin: 0 };

// ---- building the scene ------------------------------------------------------------------------------
function points(n, attrs, material) {
  const g = new THREE.BufferGeometry();
  for (const [k, size] of Object.entries({ position: 3, ...attrs })) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * size), size));
  const p = new THREE.Points(g, material); p.frustumCulled = false; return p;
}
const put = (p, name, i, v) => { const a = p.geometry.attributes[name]; if (v.isVector3) a.setXYZ(i, v.x, v.y, v.z); else a.setX(i, v); };
const sent = (p, ...names) => names.forEach(n => { p.geometry.attributes[n].needsUpdate = true; });

function build(data) {
  R = new THREE.WebGLRenderer({ canvas: $("#sky"), antialias: true, powerPreference: "high-performance" });
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, .15, 120); scene.add(cam);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-1.5, 2.5, 4); cam.add(sun, sun.target); scene.add(new THREE.AmbientLight(0xdfeaff, 2.2));

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), night()); back.frustumCulled = false; back.renderOrder = -10; scene.add(back);
  globe = new THREE.Group(); scene.add(globe);
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(.996, 96, 64), ocean()), new THREE.Mesh(new THREE.SphereGeometry(1.17, 64, 48), air()));
  land = points(data.dots.length / 2, {}, landDots());
  for (let i = 0; i < data.dots.length; i += 2) put(land, "position", i / 2, onSphere(data.dots[i] / 10, data.dots[i + 1] / 10, .9978));
  globe.add(land);

  S = data.countries.map(c => ({ ...c, pos: onSphere(...c.at), lit: -1, colours: ["#ffffff", "#8fc1ff"] }));
  shared.uHome.value.copy(S[0].pos);
  for (const c of S) {
    const n = c.v.length / 2, pos = [], top = [], idx = [...c.tri];
    for (let i = 0; i < n; i++) { pos.push(...onSphere(c.v[2 * i], c.v[2 * i + 1])); top.push(1); }
    for (const w of c.walls) w.forEach((a, i) => { const b = w[(i + 1) % w.length], k = top.length; for (const [j, t] of [[a, 1], [b, 1], [a, 0], [b, 0]]) { pos.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); top.push(t); } idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aTop", new THREE.Float32BufferAttribute(top, 1)); g.setIndex(idx);
    c.mesh = new THREE.Mesh(g, country()); c.mesh.visible = false; c.mesh.frustumCulled = false; globe.add(c.mesh);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", g.attributes.position); lg.setIndex(c.walls.flatMap(w => w.flatMap((a, i) => [a, w[(i + 1) % w.length]])));
    const line = new THREE.LineSegments(lg, border(c.mesh.material.uniforms.uUp)); line.frustumCulled = false; c.mesh.add(line);
  }
  glowPts = points(S.length, { aOn: 1, aSize: 1 }, glow());
  S.forEach((c, i) => { put(glowPts, "position", i, c.pos.clone().multiplyScalar(1.021)); put(glowPts, "aSize", i, c.area < 3000 ? .01 : clamp(Math.sqrt(c.area) / 6371 * 1.5, .06, .5)); });
  globe.add(glowPts);

  // the dotted line of the whole tour, and back home
  const legs = S.map((c, i) => route(c.pos, S[(i + 1) % S.length].pos)), count = l => clamp(Math.round(l.w / .013), 7, 150), total = legs.reduce((n, l) => n + count(l), 0);
  tourTrail = points(total, { aT: 1 }, trail(.0075, .16)); let k = 0;
  legs.forEach((l, i) => { const n = count(l); for (let j = 0; j < n; j++, k++) { const u = (j + .5) / n; put(tourTrail, "position", k, l.at(u)); put(tourTrail, "aT", k, i + u); } });
  freeTrail = points(150, { aT: 1 }, trail(.012, 0)); globe.add(tourTrail, freeTrail);
  S.forEach((c, i) => { c.leg = legs[i]; });

  sky = points(2600, { aR: 1 }, stars());
  for (let i = 0; i < 2600; i++) { const y = 2 * Math.random() - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - y * y); put(sky, "position", i, V(r * cos(a), y, r * sin(a)).multiplyScalar(60)); put(sky, "aR", i, Math.random()); }
  scene.add(sky);

  heartTrail = points(170, { aT: 1 }, trail(.05, 1, false)); heartTrail.renderOrder = 5;
  nameP = points(2200, { aTo: 3, aR: 1 }, nameStars()); nameP.renderOrder = 6; nameP.visible = false;
  for (let i = 0; i < 2200; i++) put(nameP, "aR", i, Math.random());
  cam.add(heartTrail, nameP);

  conf = points(260, { aC: 3, aL: 1 }, confetti()); conf.v = Array.from({ length: 260 }, () => V()); conf.i = 0; globe.add(conf);

  stage = makeStage("Bianka", ["the world is big, and you", `have already said hello to`, `${TOTAL} countries of it.`, "", "This letter knows the way.", "Hop on!"], "Malte");
  stage.root = new THREE.Group(); stage.root.add(stage.env); cam.add(stage.root);
  plane = stage.paper.group; scene.add(plane);
  colours();
}

// two or three strong colours of every flag, for the confetti
function colours() {
  for (const c of S) {
    c.flag = `flags/${c.iso}.svg`;
    const im = new Image(); im.onload = () => {
      const cv = document.createElement("canvas"); cv.width = 24; cv.height = 16; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 16);
      const d = g.getImageData(0, 0, 24, 16).data, n = {};
      for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].map(x => Math.round(x / 40) * 40); const lum = k[0] + k[1] + k[2]; if (d[i + 3] > 200 && lum > 90) n[k] = (n[k] || 0) + 1; }
      const l = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => `rgb(${k.split(",").map(x => min(255, +x + 25)).join(",")})`); if (l.length) c.colours = l;
    }; im.src = c.flag;
  }
}

// a flight between two points on the globe
function route(a, b) {
  const w = max(a.angleTo(b), 1e-4), h = min(.34, .02 + .27 * w), axis = a.clone().cross(b).normalize();
  const at = u => a.clone().applyAxisAngle(axis, w * u).multiplyScalar(1.05 + h * sin(PI * u));
  return { a, b, w, at, dir: u => at(min(1, u + .01)).sub(at(max(0, u - .01))).normalize() };
}

// ---- where things are on the screen --------------------------------------------------------------------
const wide = () => (W >= 800 && W / H >= 1.25) || H <= 520;
function resize() {
  W = innerWidth; H = innerHeight;
  R.setPixelRatio(min(devicePixelRatio || 1, 2)); R.setSize(W, H, false);
  cam.aspect = W / H; shared.uPx.value = H * R.getPixelRatio() / (2 * Math.tan(20 * PI / 180));
  // the end: globe inside a heart, her name in stars, words below (upright) or beside it (wide)
  const heart = wide() ? min(W * .44, H * .8) : min(W * .86, H * (H < 700 ? .36 : .4));
  state.fin = { dist: 3.14 * H / (2 * Math.tan(20 * PI / 180) * heart), centre: wide() ? [W * .71, H * .53] : [W * .5, H * (H < 700 ? .365 : .405)], name: wide() ? [W * .06, H * .16, W * .36, H * (H <= 520 ? .2 : .26), 0] : [W * .16, H * .065, W * .68, H * .125, .5] };
  if (state.end) { state.dist = state.fin.dist; state.shift = finShift(); }
  camera();
  if (state.end) { heartDots(); writeName(); }
}
const finShift = () => [state.fin.centre[0] - W / 2, state.fin.centre[1] - H / 2];
// a point of the screen, d units in front of the camera, in the camera's own space
function inCamera(x, y, d) { const v = V(x / W * 2 - 1, 1 - y / H * 2, .5).applyMatrix4(cam.projectionMatrixInverse); return v.multiplyScalar(d / -v.z); }
function toScreen(p) { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; }
const HEART = u => { const t = PI + u * 2 * PI, s = sin(t); return V(16 * s ** 3, 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2, 0).multiplyScalar(.098); };

function heartDots() {
  for (let i = 0; i < 170; i++) { put(heartTrail, "position", i, HEART((i + .5) / 170).add(V(0, 0, -state.fin.dist))); put(heartTrail, "aT", i, (i + .5) / 170); }
  sent(heartTrail, "position", "aT");
}
function writeName() {
  const [x, y, w, h, align] = state.fin.name, cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  cv.width = 700; cv.height = 260; g.font = '700 220px Caveat, "Segoe Print", cursive'; g.fillText("Bianka", 20, 190);
  const d = g.getImageData(0, 0, 700, 260).data, px = [];
  let x0 = 700, x1 = 0, y0 = 260, y1 = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { const a = (i / 4) % 700, b = (i / 4 / 700) | 0; px.push([a, b]); x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); }
  const s = min(w / (x1 - x0), h / (y1 - y0)), dist = state.fin.dist, left = x + (w - s * (x1 - x0)) * align;
  for (let i = 0; i < 2200; i++) {
    const p = px[(Math.random() * px.length) | 0], to = inCamera(left + (p[0] - x0) * s, y + (h - (y1 - y0) * s) / 2 + (p[1] - y0) * s, dist);
    put(nameP, "aTo", i, to); put(nameP, "position", i, inCamera(Math.random() * W, Math.random() * H, dist));
  }
  nameP.material.uniforms.uSize.value = dist * s * 7 / (H / (2 * Math.tan(20 * PI / 180)));
  sent(nameP, "aTo", "position");
}

function camera() {
  const c = cam.position.copy(state.dir).applyAxisAngle(V(1, 0, 0).cross(V(0, 1, 0)).cross(state.dir).lengthSq() ? V(0, 1, 0).cross(state.dir).normalize() : V(1, 0, 0), state.tilt).multiplyScalar(state.dist);
  const t = state.dir.clone().multiplyScalar(state.look);
  cam.up.set(0, 1, 0); cam.lookAt(t); cam.position.copy(c);
  cam.setViewOffset(W, H, -state.shift[0], -state.shift[1], W, H);
  cam.updateMatrixWorld(true);
}

// ---- the plane --------------------------------------------------------------------------------------------
const M = new THREE.Matrix4();
function aim(q, fwd, up) { const f = fwd.clone().normalize(), r = f.clone().cross(up).normalize(), u = r.clone().cross(f); return q.setFromRotationMatrix(M.makeBasis(r, f, u)); }
const planeSize = () => clamp(.034 * state.dist, .034, .17) * (W < 600 ? 1 : .85);
function placeOnGlobe(leg, u, bank = 0) {
  const p = leg.at(u), f = leg.dir(u), up = p.clone().normalize().applyAxisAngle(f, bank);
  plane.position.copy(p).add(globe.position); aim(plane.quaternion, f, up); plane.scale.setScalar(planeSize());
}
function placeInCamera(p, fwd, scale, roll = 0) {
  const q = new THREE.Quaternion(); aim(q, fwd, V(0, 0, 1).applyAxisAngle(fwd.clone().normalize(), roll));
  plane.position.copy(p).applyMatrix4(cam.matrixWorld); plane.quaternion.copy(cam.quaternion).multiply(q); plane.scale.setScalar(scale);
}

// ---- lighting up a country ----------------------------------------------------------------------------------
let clock = 0, counted = 0, shown = null;
function light(c, quiet) {
  const first = c.lit < 0; c.lit = clock; c.mesh.visible = true;
  if (first && !NOT_COUNTED.includes(c.id)) { counted++; $("#count b").textContent = counted; }
  if (quiet) return;
  shown = { c, t: clock };
  $("#bubble b").textContent = c.hi; $("#bubble i").textContent = c.emoji;
  $("#stop img").src = c.flag; $("#stop strong").textContent = c.name.replace(/^the /, "The "); $("#stop span").textContent = NOTES[c.note] || ""; $("#stop").classList.add("on");
  music.note(); burst(c);
}
function burst(c) {
  const up = c.pos, east = V(0, 1, 0).cross(up).normalize(), north = up.clone().cross(east), k = state.dist / 2.2;
  for (let i = 0; i < 34; i++) {
    const j = conf.i++ % 260, a = Math.random() * 6.283, s = (.05 + .13 * Math.random()) * k, col = new THREE.Color(c.colours[i % c.colours.length]).convertLinearToSRGB();
    put(conf, "position", j, up.clone().multiplyScalar(1.025)); put(conf, "aL", j, 1.1 + Math.random() * .5); conf.geometry.attributes.aC.setXYZ(j, col.r, col.g, col.b);
    conf.v[j].copy(east).multiplyScalar(cos(a) * s).addScaledVector(north, sin(a) * s).addScaledVector(up, (.16 + .16 * Math.random()) * k);
  }
  sent(conf, "aC");
}

function animate(dt) {
  shared.uTime.value = clock;
  const on = glowPts.geometry.attributes.aOn;
  S.forEach((c, i) => {
    const t = c.lit < 0 ? -1 : clock - c.lit; if (t < 0) { on.setX(i, 0); return; }
    if (c.up !== 1 || t < 2) { c.up = t > .8 ? 1 : max(outBack(clamp(t / .7)), c.up || 0); c.mesh.material.uniforms.uUp.value = c.up; c.mesh.material.uniforms.uFlash.value = max(0, 1 - t / 1.1); }
    on.setX(i, clamp(t * 4) + .5 * max(0, 1 - t));
  });
  on.needsUpdate = true;
  const p = conf.geometry.attributes.position, l = conf.geometry.attributes.aL;
  for (let j = 0; j < 260; j++) { if (l.getX(j) <= 0) continue; const v = conf.v[j], q = V().fromBufferAttribute(p, j); v.addScaledVector(q, -.34 * dt * state.dist / 2.2); v.multiplyScalar(1 - 1.4 * dt); q.addScaledVector(v, dt); p.setXYZ(j, q.x, q.y, q.z); l.setX(j, l.getX(j) - dt); }
  p.needsUpdate = l.needsUpdate = true;

  // greeting over the country
  const b = $("#bubble"), t = shown ? clock - shown.t : 9, hold = state.free || state.end ? 3 : 2.2;
  if (shown && t < hold + .3) {
    const q = shown.c.pos.clone().multiplyScalar(1.03).add(globe.position), [x, y] = toScreen(q), front = shown.c.pos.dot(cam.position.clone().normalize()) > .1;
    const w = b.offsetWidth, s = outBack(clamp(t / .35)) * (1 - ease(clamp((t - hold) / .3)));
    b.style.opacity = front ? clamp(s * 2) : 0; b.style.transformOrigin = `50% 115%`;
    b.style.transform = `translate(${clamp(x - w / 2, 10, max(10, W - w - 10)).toFixed(1)}px, ${max(70, y - b.offsetHeight - 26 - 10 * min(1, 2 / state.dist)).toFixed(1)}px) scale(${max(0, s).toFixed(3)})`;
  } else b.style.opacity = 0;
}

// ---- the story ----------------------------------------------------------------------------------------------
let dt = 0, tapped = false;
function* tween(d, f) { let t = 0; f(0); while (t < d) { yield; t += dt; f(clamp(t / d)); } }
function* wait(d) { let t = 0; while (t < d) { yield; t += dt; } }
function* tap(label, f) { tapped = false; $("#open span").textContent = label; $("#open").hidden = false; $("#open").setAttribute("aria-label", label); let t = 0; while (!tapped) { f?.(t); yield; t += dt; } $("#open").hidden = true; tapped = false; }

function* story() {
  const { env, hinge, seal, paper } = stage, D = 5, vh = 2 * D * Math.tan(20 * PI / 180);
  Object.assign(state, { free: false, end: false, dir: onSphere(18, 24), dist: 6, look: 0, tilt: 0, shift: [0, 0] });
  globe.position.set(0, 0, 0); globe.visible = false; plane.visible = false; camera();
  const vw = vh * W / H, es = min(.86 * vw / 1.62, .5 * vh / 1.08), ls = min(.86 * vw / 1.414, (wide() ? .7 : .74) * vh / 2);
  stage.root.visible = true; env.visible = true; stage.root.position.set(0, 0, -D); env.scale.setScalar(es); hinge.rotation.x = 0; seal.scale.setScalar(1); seal.visible = true; env.position.set(0, 0, 0);
  yield* tap("Tap to open", t => { const k = calm ? 1 : outBack(clamp(t / .9)); env.position.y = lerp(-vh, .06 * vh, k) + (calm ? 0 : .025 * sin(t * 1.6)); env.rotation.set(calm ? 0 : .05 * sin(t * 1.1), PI + (calm ? 0 : .1 * sin(t * .8)), calm ? 0 : .02 * sin(t * 1.3)); });
  music.wind();
  const y0 = env.position.y, r0 = env.rotation.y;
  yield* tween(.95, t => { const k = ease(t); env.rotation.set(0, lerp(r0, 2 * PI, k), 0); env.position.y = lerp(y0, -.12 * vh, k); env.scale.setScalar(es * (1 - .12 * sin(PI * t))); });
  music.pop(); yield* tween(.25, t => seal.scale.setScalar(1 + .5 * sin(PI * t) - t));
  seal.visible = false; music.paper();
  yield* tween(.6, t => { hinge.rotation.x = -PI * ease(t); hinge.position.z = lerp(.03, -.003, t); });

  // the letter slides out, unfolds to its full length and comes closer
  paper.fold(0, 0, 0, 0); plane.visible = true; music.paper();
  const put = (y, z, sx, sy) => { plane.position.set(0, y, z - D).applyMatrix4(cam.matrixWorld); plane.quaternion.copy(cam.quaternion); plane.scale.set(sx, sy, sx); };
  const e = env.position.y, small = es * 1.08;
  yield* tween(.9, t => { const k = ease(t); put(e + lerp(0, .98 * es, k), .008 * es, small, small * .47); });
  yield* tween(.9, t => { const k = ease(t); put(lerp(e + .98 * es, .035 * vh, k), lerp(.008, .25, k), lerp(small, ls, k), lerp(small * .47, ls, k)); env.position.y = e - 1.2 * vh * k * k; });
  env.visible = false;
  $("#say").textContent = `Dear Bianka, the world is big, and you have already said hello to ${TOTAL} countries of it. This letter knows the way. Hop on! Malte`;
  yield* tap("Tap to let it fly", t => { put(.035 * vh + (calm ? 0 : .012 * sin(t * 1.5)), .25, ls, ls); });
  if (calm) return yield* finale(true);

  // folding
  const f = [0, 0, 0, 0], y1 = .035 * vh, base = cam.quaternion.clone(), q = new THREE.Quaternion();
  let turn = 0, s = ls;
  const pose = () => { plane.position.set(0, y1, .25 - D).applyMatrix4(cam.matrixWorld); plane.quaternion.copy(base).multiply(q.setFromEuler(new THREE.Euler(-.55 * turn, .5 * sin(turn * PI), .0))); plane.scale.setScalar(s); paper.fold(...f); };
  for (const [i, d] of [[0, .75], [1, .75]]) { music.paper(); yield* tween(d, t => { f[i] = ease(t); pose(); }); yield* wait(.12); }
  music.paper(); yield* tween(1, t => { f[2] = ease(clamp(t * 1.5)); f[3] = ease(clamp(t * 1.6 - .6)); turn = ease(t); s = lerp(ls, ls * .8, t); pose(); });
  yield* wait(.35);

  // take-off: a loop across the sky while the world rises
  music.wind(); globe.visible = true; globe.position.y = -4;
  const from = plane.position.clone().applyMatrix4(cam.matrixWorldInverse), u = min(vw * .36, 1.5), g = .3 * vh;
  const path = new THREE.CatmullRomCurve3([from, V(0, g * .9, -4.7), V(u * .7, g * 1.15, -5), V(u, g * .2, -5.2), V(.2 * u, -g * .5, -5), V(-u * .9, -g * .1, -4.8), V(-u * .7, g * .9, -5), V(0, g * .75, -5.2)]);
  const q0 = plane.quaternion.clone(), s0 = s;
  yield* tween(3.1, t => {
    const k = ease(t) * .35 + t * .65; globe.position.y = -4 * (1 - outCubic(clamp(t * 1.15 - .1)));
    state.dir.copy(onSphere(18 + 30 * (1 - t), 24)); camera();
    placeInCamera(path.getPointAt(k), path.getTangentAt(k), lerp(s0, .17, outCubic(t)), .5 * sin(k * 9));
    plane.quaternion.slerp(q0, 1 - ease(clamp(t * 6)));
  });
  globe.position.y = 0;
  yield* tour(plane.position.clone(), plane.quaternion.clone(), plane.scale.x);
}

// the camera hangs behind and above the plane, a little to the south, and looks ahead of it
const chase = { alt: 1, p: V() };
function follow(p, alt, rate) {
  const k = 1 - Math.exp(-rate * dt); chase.p.lerp(p, k).normalize(); chase.alt = lerp(chase.alt, alt, 1 - Math.exp(-1.7 * dt));
  const far = W / H < .8 ? 1.35 : .75;
  state.dir.copy(chase.p); state.tilt = lerp(state.tilt, clamp(.5 * (state.dist - 1), .15, .5), k * .6); state.look = lerp(state.look, .96, k); state.dist = 1 + chase.alt * far; state.shift[1] = lerp(state.shift[1], .015 * H, k); camera();
}
const altitude = (w, u) => .62 + min(1.5, w * 1.35) * sin(PI * clamp(u)) ** .8;

function* tour(p0, q0, s0) {
  $("#skip").hidden = false; $("#count").classList.add("on");
  const first = S[0].leg, q1 = new THREE.Quaternion(), start = state.dir.clone(), d0 = state.dist;
  chase.p.copy(start); chase.alt = (d0 - 1) / (W / H < .8 ? 1.35 : .75);
  yield* tween(2.3, t => {   // from the sky down to the Netherlands
    follow(S[0].pos, .62, 1 + 3 * t); placeOnGlobe(first, 0); const k = ease(t);
    q1.copy(plane.quaternion); plane.position.lerpVectors(p0, plane.position.clone(), k); plane.quaternion.copy(q0).slerp(q1, k); plane.scale.setScalar(lerp(s0, planeSize(), k));
  });
  light(S[0]); yield* tween(1.7, () => { follow(S[0].pos, .62, 3); placeOnGlobe(first, 0); });
  for (let i = 1; i <= S.length; i++) {
    const leg = S[i - 1].leg, home = i === S.length, c = S[i % S.length], quick = clamp(1.25 - i * .035, .62, 1.25);
    const d = quick * .75 + min(2.3, leg.w * 1.9) + (home ? .5 : 0), rest = c.note && !home ? .9 : i < 5 ? .5 : .22;
    if (leg.w > .3) { music.wind(); $("#stop").classList.remove("on"); if (shown) shown.t = min(shown.t, clock - 1.6); }
    let lit = false;
    yield* tween(d, t => {
      const u = lerp(t, ease(t), .75); tourTrail.material.uniforms.uP.value = i - 1 + u;
      placeOnGlobe(leg, u, .35 * sin(t * PI * 2)); follow(leg.at(min(1, u + .12)).normalize(), altitude(leg.w, u), leg.w > .5 ? 3.4 : 2.6);
      if (!home && !lit && u > .9) { lit = true; light(c); }
    });
    if (home) break;
    const next = c.leg; yield* tween(rest, t => { follow(c.pos, .62, 2.6); const k = ease(t), a = plane.quaternion.clone(); placeOnGlobe(next, 0); plane.quaternion.slerp(a, 1 - k); });
  }
  yield* finale();
}

function* finale(still) {
  $("#skip").hidden = true; $("#stop").classList.remove("on"); $("#count").classList.remove("on"); shown = null;
  stage.root.visible = false; globe.visible = plane.visible = true; globe.position.set(0, 0, 0); stage.paper.fold(1, 1, 1, 1);
  S.forEach(c => { if (c.lit < 0) light(c, true); }); tourTrail.material.uniforms.uP.value = S.length;
  const from = { ...state, dir: state.dir.clone(), shift: [...state.shift] }, to = onSphere(42, 30), sh = finShift(), p0 = plane.position.clone(), q0 = plane.quaternion.clone(), s0 = plane.scale.x;
  const pull = t => {
    const k = ease(t); state.dir.copy(from.dir).lerp(to, k).normalize(); state.dist = from.dist * (state.fin.dist / from.dist) ** k; state.look = lerp(from.look, 0, k); state.tilt = lerp(from.tilt, 0, k);
    state.shift = [lerp(from.shift[0], sh[0], k), lerp(from.shift[1], sh[1], k)]; camera();
  };
  const hu = heartTrail.material.uniforms, nu = nameP.material.uniforms, tail = () => HEART(0).add(V(0, 0, -state.fin.dist));
  if (still) {
    pull(1); state.end = true; heartDots(); hu.uP.value = 1; writeName(); nameP.visible = true; nu.uA.value = nu.uP.value = 1; placeOnGlobe(S[0].leg, 0);
  } else {
    music.wind();
    yield* tween(2.6, t => { pull(t); const k = ease(t); placeInCamera(tail(), V(-1, .5, 0), .17); plane.position.lerpVectors(p0, plane.position.clone(), k); plane.quaternion.copy(q0).slerp(plane.quaternion.clone(), k); plane.scale.setScalar(lerp(s0, .17, k)); });
    state.end = true; heartDots(); writeName(); nameP.visible = true; music.chime();
    yield* tween(3.4, t => {   // around the world once, in the shape of a heart, while light runs through the countries
      const u = lerp(t, ease(t), .5), at = x => HEART(x).add(V(0, 0, -state.fin.dist)); hu.uP.value = u;
      placeInCamera(at(u), at(min(1, u + .006)).sub(at(max(0, u - .006))), .17); shared.uWave.value = t * 3.4; nu.uA.value = clamp(t * 2.5);
    });
    hu.uP.value = 1; shared.uWave.value = -1; music.chime();
    const p1 = plane.position.clone(), q1 = plane.quaternion.clone();
    yield* tween(2.4, t => { nu.uP.value = t; const k = ease(clamp(t * 1.4)); placeOnGlobe(S[0].leg, 0); plane.position.lerpVectors(p1, plane.position.clone(), k); plane.quaternion.copy(q1).slerp(plane.quaternion.clone(), k); });
  }
  words(); state.free = true; state.at = S[0]; state.spin = calm ? 0 : .05;
  for (const el of ["#end .big", "#end .share", "#end .next", "#end .row", "#end .hint"]) { $(el).classList.add("on"); if (!still) yield* wait(el === "#end .share" ? 2.2 : 1.3); }
  yield* play();
}
function words() {
  $("#end .big").textContent = `${TOTAL} countries, 5\u00a0continents, one\u00a0you.`;
  $("#end .share").textContent = `Malte has been to ${TOTAL - ONLY_HERS.length} of them too. ${ONLY_HERS.slice(0, -1).join(", ")} and ${ONLY_HERS.at(-1)} are yours alone.`;
  $("#end .next").textContent = `The other ${WORLD - TOTAL} are still waiting for you.`;
  $("#end").hidden = false; void $("#end").offsetWidth;
  $("#say").textContent = [".big", ".share", ".next"].map(s => $("#end " + s).textContent).join(" ");
}

// afterwards: turn the globe, tap a country and the plane goes there
let flyTo = null;
function* play() {
  while (true) {
    if (!flyTo || flyTo === state.at) {
      if (flyTo) { light(flyTo); flyTo = null; $("#stop").classList.remove("on"); }
      placeOnGlobe(state.leg || S[0].leg, state.leg ? 1 : 0); yield; continue;
    }
    const c = flyTo, leg = route(state.at.pos, c.pos), a = freeTrail.geometry.attributes; flyTo = null; state.spin = 0; state.vel = null;
    for (let i = 0; i < 150; i++) { a.position.setXYZ(i, ...leg.at((i + .5) / 150)); a.aT.setX(i, (i + .5) / 150); } sent(freeTrail, "position", "aT");
    freeTrail.material.uniforms.uKeep.value = .9; music.wind();
    const d0 = state.dir.clone();
    yield* tween(calm ? .01 : .7 + leg.w * .9, t => { const u = ease(t); placeOnGlobe(leg, u, .3 * sin(t * 6.28)); freeTrail.material.uniforms.uP.value = u; if (!drag) { const k = onSphere(...c.at); k.y = clamp(k.y, -.75, .75); state.dir.copy(d0).lerp(k.normalize(), u * .75).normalize(); camera(); } });
    light(c); $("#stop").classList.remove("on"); $("#say").textContent = `${c.name}: ${c.hi}`; state.at = c; state.leg = leg;
  }
}
let drag = null;
function turn(dx, dy) { const a = Math.atan2(state.dir.x, state.dir.z) - dx, b = clamp(Math.asin(clamp(state.dir.y, -1, 1)) + dy, -1.2, 1.2); state.dir.set(cos(b) * sin(a), sin(b), cos(b) * cos(a)); camera(); }
function pick(x, y) {
  const near = S.map(c => { const front = c.pos.dot(cam.position.clone().normalize()) > .12, [a, b] = toScreen(c.pos); return { c, d: front ? hypot(a - x, b - y) : 1e9 }; }).sort((a, b) => a.d - b.d)[0];
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam);
  const hit = near.d < 9 ? null : ray.intersectObjects(S.map(c => c.mesh), false)[0];
  if (hit && hit.point.dot(cam.position) > 0) return S.find(c => c.mesh === hit.object);
  return near.d < 24 ? near.c : null;
}
function controls() {
  const el = $("#sky");
  el.addEventListener("pointerdown", ev => { if (!state.free) return; el.setPointerCapture(ev.pointerId); drag = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, far: false }; state.vel = null; state.spin = 0; });
  el.addEventListener("pointermove", ev => { if (!drag) return; const k = .72 * state.dist / H, dx = (ev.clientX - drag.x) * k, dy = (ev.clientY - drag.y) * k; drag.x = ev.clientX; drag.y = ev.clientY; if (hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 6) drag.far = true; if (drag.far) { turn(dx, dy); state.vel = [clamp(dx * 60, -2.5, 2.5), clamp(dy * 60, -2.5, 2.5)]; } });
  el.addEventListener("pointerup", ev => { if (drag && !drag.far) { const c = pick(ev.clientX, ev.clientY); if (c) flyTo = c; } drag = null; });
  el.addEventListener("pointercancel", () => { drag = null; });
}

// ---- running -------------------------------------------------------------------------------------------------
let run;
function reset() {
  S.forEach(c => { c.lit = -1; c.up = 0; c.mesh.visible = false; }); counted = 0; shown = null; flyTo = null; state.leg = null; state.free = state.end = false; drag = null;
  $("#count b").textContent = 0; for (const t of [tourTrail, heartTrail, freeTrail]) t.material.uniforms.uP.value = -1; nameP.visible = false; nameP.material.uniforms.uP.value = nameP.material.uniforms.uA.value = 0; shared.uWave.value = -1;
  $("#end").hidden = true; document.querySelectorAll("#end .on").forEach(e => e.classList.remove("on")); stage.hinge.position.z = .03;
  run = story();
}
function tick(d) {
  dt = d; clock += d; run.next();
  if (state.free && !drag) { if (state.vel) { turn(state.vel[0] * d, state.vel[1] * d); state.vel = state.vel.map(v => v * Math.exp(-3 * d)); } else if (state.spin) turn(-state.spin * d, 0); }
  animate(d); music.tick();
}
const draw = () => R.render(scene, cam);
const SPEAKER = on => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;

async function begin() {
  const data = await fetch("data/globe.json").then(r => { if (!r.ok) throw new Error("globe.json " + r.status); return r.json(); });
  await Promise.race([document.fonts.load("700 100px Caveat", "Bianka"), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  build(data); resize(); controls(); reset();
  addEventListener("resize", resize);
  $("#open").onclick = () => { tapped = true; music.start(); $("#sound").hidden = false; };
  $("#skip").onclick = () => { run = finale(calm); };
  $("#again").onclick = reset;
  $("#sound").innerHTML = SPEAKER(true);
  $("#sound").onclick = () => { const on = music.toggle(); $("#sound").innerHTML = SPEAKER(on); $("#sound").setAttribute("aria-pressed", on); };
  document.addEventListener("visibilitychange", () => music.pause(document.hidden));
  let last = 0;
  const frame = now => { if (!window.STORY.hold) { tick(clamp((now - last) / 1000, 0, .05)); draw(); } last = now; requestAnimationFrame(frame); };
  window.STORY = { tick, draw, state, S, hold: false };   // for the tests: set hold and step the clock by hand
  requestAnimationFrame(t => { last = t; frame(t); });
  $("#sky").classList.add("on");
}
begin().catch(err => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<p class="plain">This letter can't fly on this device, sorry. <a href="/explore/?bianka#mode=visited">Open your map instead</a></p>`);
});
