/* cestmalte.eu/piotr: a dive from the globe to Easter Island, where seven moai come out of the ground and the stars write a thank-you.
   The story is a generator that yields once per frame, so everything runs on one clock.
   Data: scripts/build.mjs. three.js is shared with /bianka (bianka/vendor). */
import { THREE, ISLAND, TOP, SPACE, COUNT, onBall, makeGlobe, makeIsland, makeName } from "./world.js";
import { makeMusic } from "./music.js";

const $ = s => document.querySelector(s), { sin, PI, min, max, round, random, tan } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, small = min(innerWidth, innerHeight) < 600, music = makeMusic(), FOV = 35, HALF = tan(FOV / 2 * PI / 180);
const u = { uTime: { value: 0 }, uDpr: { value: 1 }, uPx: { value: 1 }, uStars: { value: 1 }, uPin: { value: 0 }, uName: { value: 0 }, uSize: { value: 4 } };
let W, H, R, globe, island, name, dt = 0, run, tapped = false, ended = false, onIsland = false, jolt = 0, look = [0, 0], sway = [0, 0];
const camera = new THREE.PerspectiveCamera(FOV, 1, .02, 1200), view = { lon: -30, lat: 15, far: 3.6 }, cam = { x: 0, y: 2, z: 20, tx: 0, ty: 3, tz: 0 };

const FACTS = [
  "Iorana! Tak się tu mówi „cześć”.",
  "Jest nas prawie 900. Większość patrzy w głąb wyspy, a nie na morze.",
  "Do najbliższych sąsiadów, na Pitcairn, mamy około 2000 km. Lubimy ciszę.",
  "Wykuto nas z tufu wulkanicznego w kamieniołomie Rano Raraku.",
  "Czerwone nakrycie głowy to pukao. Może ważyć nawet 12 ton.",
  "Na mapie też jestem. Przybliż Wyspę Wielkanocną i dotknij kropki.",
];

// ---- sizes ----
const wide = () => W / H > 1.15, low = () => H <= 520;
function resize() {
  W = innerWidth; H = innerHeight; const dpr = min(devicePixelRatio || 1, 2); R.setPixelRatio(dpr); R.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  u.uDpr.value = dpr; u.uPx.value = H * dpr / 2 / HALF; if (ended) Object.assign(cam, endShot()); if (u.uName.value) writeName(); hush();
}
function endShot() {   // all seven on a wide screen, the middle ones on a phone
  const across = wide() ? COUNT * SPACE + (low() ? 9 : 3.4) : lerp(7.4, 14, clamp((W / H - .46) / .7)), d = max(across / 2 / HALF / camera.aspect, 12.5), tall = 2 * d * HALF;
  return { x: 0, y: 1.9, z: d, tx: 0, ty: 3.3 + ((wide() ? .55 : .52) - .5) * tall, tz: 0 };
}
function writeName() {
  const lines = wide() ? ["Dziękuję, Piotrze!"] : ["Dziękuję,", "Piotrze!"], cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true }); cv.width = 1900; cv.height = 460;
  g.font = `${wide() ? 165 : 200}px Dela, system-ui, sans-serif`; g.textAlign = "center"; lines.forEach((t, i) => g.fillText(t, 950, 180 + i * 215));
  const d = g.getImageData(0, 0, 1900, 460).data, set = new Uint8Array(1900 * 460); let x0 = 1900, x1 = 0, y0 = 460, y1 = 0, area = 0;
  for (let i = 0; i < set.length; i++) if (d[4 * i + 3] > 128) { set[i] = 1; area++; const a = i % 1900, b = i / 1900 | 0; x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); }
  const bw = wide() ? W * .74 : W * .84, bh = H * (wide() ? .15 : .19), s = min(bw / (x1 - x0), bh / (y1 - y0)), top = wide() ? H * (low() ? .05 : .09) : H * .115, left = (W - s * (x1 - x0)) / 2;
  const n = clamp(round(area * s * s / 4), 2500, name.n * .95), step = Math.sqrt(area / n), at = []; name.to.array.fill(-9);
  for (let q = 0, b = y0; b <= y1; b += step * .866, q++) for (let a = x0 + q % 2 * step / 2; a <= x1; a += step) if (set[round(b) * 1900 + round(a)]) at.push([a, b]);
  for (let i = at.length - 1; i > 0; i--) { const j = Math.floor((i + 1) * ((i * .618034) % 1)); [at[i], at[j]] = [at[j], at[i]]; }
  at.slice(0, name.n).forEach(([a, b], i) => name.to.setXYZ(i, (left + (a - x0) * s) / W * 2 - 1, 1 - (top + (b - y0) * s) / H * 2, (a - x0) / (x1 - x0)));
  name.to.needsUpdate = true; u.uSize.value = step * s * 1.45 * u.uDpr.value;
}

function draw() {
  let scene;
  if (onIsland) {
    const q = jolt * jolt * .12, t = u.uTime.value; camera.up.set(0, 1, 0);
    camera.position.set(cam.x + sway[0] * .9 + q * sin(t * 71), max(.55, cam.y - sway[1] * .5 + q * sin(t * 83 + 1)), cam.z); camera.lookAt(cam.tx, cam.ty + q * sin(t * 67), cam.tz); island.pose(); scene = island.scene;
  } else { camera.position.copy(onBall(view.lon, view.lat, view.far)); camera.lookAt(0, 0, 0); scene = globe.scene; }
  R.autoClear = true; R.render(scene, camera); if (u.uName.value) { R.autoClear = false; R.render(name.scene, camera); }
}

// ---- the story ----
function* tween(d, f) { let t = 0; f(0); while (t < d) { yield; t += dt; f(clamp(t / d)); } }
function* wait(d) { let t = 0; while (t < d) { yield; t += dt; } }
function* all(...g) { g = [...g]; while (g.length) { for (const x of [...g]) if (x.next().done) g.splice(g.indexOf(x), 1); if (g.length) yield; } }
function* after(d, g) { yield* wait(d); yield* g; }
function say(big, less = "") { $("#say").classList.toggle("on", !!big); if (big) { $("#say strong").textContent = big; $("#say span").textContent = less; } }
function* fly(d, to, e = ease) { const a = { ...cam }; yield* tween(d, k => { for (const n in to) cam[n] = lerp(a[n], to[n], e(k)); }); }
function* veil(d, a, b) { yield* tween(d, k => { $("#veil").style.opacity = lerp(a, b, k); }); }

function* rise(m) {
  music.rumble(1.7); m.shake = 1; let puffs = 0;
  yield* tween(1.5, k => { m.up = -6.4 * (1 - k) ** 1.7; jolt = max(jolt, .45); if (k * 7 > puffs) { puffs++; island.puff(m.x, 9, .6); } });
  m.up = m.shake = 0; music.thud(.7); island.puff(m.x, 26); jolt = .8;
}
function* hop(m, h = .8, d = .5, turn = m.turn) { const a = m.turn; yield* tween(d, k => { m.hop = h * 4 * k * (1 - k); m.turn = lerp(a, turn, ease(k)); }); m.hop = 0; music.thud(.6); island.puff(m.x, 16, .8); jolt = max(jolt, .6); }
function* faceMe(m, d) { const a = m.turn, b = Math.atan2(cam.x - m.x, cam.z) * .9; yield* tween(d, k => { m.turn = lerp(a, b, ease(k)); m.tilt = .035 * sin(k * PI * 4) * (1 - k); }); }
function* nod(m) { yield* tween(1.1, k => { m.nod = .16 * sin(k * PI) ** 2; }); m.nod = 0; }
const LOST = 4;   // the one that comes up the wrong way round

function setGlobe() { onIsland = false; Object.assign(view, { lon: -20, lat: 12, far: wide() ? 4.6 : 3.7 / clamp(camera.aspect * 1.25, .4, 1) }); u.uPin.value = 0; u.uStars.value = 1; }
function setIsland() { onIsland = true; u.uName.value = 0; u.uStars.value = 1; island.dawn(0); for (const m of island.moai) Object.assign(m, { up: -7, hop: 0, turn: 0, nod: 0, tilt: 0, shake: 0 }); }

function* story() {
  setGlobe(); $("#veil").style.opacity = 0; $("#start").hidden = false; tapped = false;
  while (!tapped) { view.lon -= dt * 6; yield; }
  $("#start").hidden = true; if (calm) return yield* finale(true);
  $("#skip").hidden = false; const M = island.moai, z = wide() ? 1 : 1.45;

  // 1. from the globe down to the island
  say("Gdzieś na Pacyfiku", "3500 km od wybrzeży Chile"); music.whoosh(3);
  const a = { ...view }, goal = a.lon + ((ISLAND[0] - a.lon + 540) % 360 + 360) % 360 - 180;
  yield* tween(3.4, k => { const e = ease(k); view.lon = lerp(a.lon, goal, e); view.lat = lerp(a.lat, ISLAND[1], e); view.far = lerp(a.far, a.far * .86, e); u.uPin.value = clamp(k * 2.5 - 1.2); });
  yield* wait(.7); say(""); music.whoosh(1.9); const f = view.far;
  yield* all(tween(1.7, k => { view.far = 1 + (f - 1) * (.02 / (f - 1)) ** (k * k); }), after(1.05, veil(.65, 0, 1)));

  // 2. the empty platform under the stars
  setIsland(); Object.assign(cam, { x: -9, y: 9, z: 34 * z, tx: 0, ty: 9, tz: 0 }); say("Wyspa Wielkanocna", "Albo po prostu: Rapa Nui");
  yield* all(veil(1.2, 1, 0), fly(3.8, { x: -6.5, y: 1.5, z: 12.5 * z * (wide() ? 1 : 1.3), tx: -.4, ty: 4.2, tz: 0 }, out)); yield* wait(.3); say("");

  // 3. they come up
  music.drums(true); M[LOST].turn = PI;
  yield* all(fly(5.6, { x: 5.6, y: 1.35, z: 11.5 * z * (wide() ? 1 : 1.3), tx: .5, ty: 4.1 }), ...[3, 1, 5, 0, 2, 6, LOST].map((i, n) => after(.1 + n * .62, rise(M[i]))));
  yield* wait(.3);

  // 4. one looks out to sea
  say("Hej, nie w tę stronę!"); yield* fly(1.5, { x: M[LOST].x + 1.6, y: 2.2, z: 8.6 * z, tx: M[LOST].x, ty: 4.1 });
  yield* wait(.5); yield* hop(M[LOST], .35, .4, PI * .66); yield* hop(M[LOST], .35, .4, PI * .3); yield* hop(M[LOST], .35, .4, 0); yield* wait(.4); say("");

  // 5. all of them turn to him, and bow
  yield* all(fly(2, { ...endShot(), z: endShot().z * .9 }), after(.5, (function* () { say("Twoje uwagi dotarły aż tutaj", "Nawet kamienie są pod wrażeniem."); })()));
  yield* all(...M.map((m, i) => after(i * .07, faceMe(m, 1.1)))); music.rumble(.8); yield* all(...M.map((m, i) => after(Math.abs(i - 3) * .12, nod(m)))); yield* wait(.9);
  yield* finale();
}

function* finale(still) {
  $("#skip").hidden = true; say(""); hush(); const M = island.moai, shot = endShot(); $("#veil").style.opacity = 0; music.drums(true); let rings = 0;
  if (!onIsland) { setIsland(); Object.assign(cam, shot); }
  for (const m of M) Object.assign(m, { up: 0, hop: 0, nod: 0, tilt: 0, shake: 0, turn: Math.atan2(-m.x, shot.z) * .9 });
  writeName();
  const morning = k => { island.dawn(ease(k)); u.uStars.value = 1 - ease(clamp(k * 1.5)); };
  if (still) { Object.assign(cam, shot); u.uName.value = 1; morning(1); }
  else {
    music.whoosh(2.4);
    yield* all(fly(3, shot), tween(3, k => { u.uName.value = max(k, .001); if (k * 14 > rings) music.bell((rings++ * .37) % 1); }));
    yield* all(...M.map((m, i) => after(Math.abs(i - 3) * .05, hop(m, 1.1, .62)))); music.chime();
    yield* tween(3.6, morning);
  }
  ended = true; $("#end").hidden = false; void $("#end").offsetWidth;
  for (const el of $("#end").children) { el.classList.add("on"); if (!still) yield* wait(.35); }
  while (true) yield;
}

// ---- afterwards: tap a statue ----
let fact = 0, extra = [], quiet = 0; const ray = new THREE.Raycaster();
function hush() { $("#bubble").hidden = true; }
function speak(m) {
  const b = $("#bubble"); b.textContent = FACTS[fact++ % FACTS.length]; b.hidden = false; const p = new THREE.Vector3(m.x, TOP + m.tall + .15, 0).project(camera), x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H, w = b.offsetWidth, left = clamp(x - w / 2, 10, W - w - 10);
  b.style.transform = `translate(${round(left)}px, ${round(max(10, y - b.offsetHeight - 10))}px)`; b.style.setProperty("--tip", clamp(x - left - w / 2, 24 - w / 2, w / 2 - 24) + "px"); quiet = 7;
}
function controls() {
  addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) look = [e.clientX / W * 2 - 1, e.clientY / H * 2 - 1]; });
  $("#scene").addEventListener("pointerup", e => {
    if (!ended) return; ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), camera); const hit = ray.intersectObjects(island.moai.map(m => m.g), true)[0]; if (!hit) return hush();
    const m = island.moai[hit.object.parent.userData.i]; if (!m.hop && !calm) extra.push(hop(m, .5, .42)); speak(m);
  });
}

// ---- running ----
function reset() { ended = false; extra = []; hush(); say(""); $("#end").hidden = true; for (const el of $("#end").children) el.classList.remove("on"); u.uName.value = 0; music.drums(false); run = story(); }
function tick(d) {
  dt = d; u.uTime.value += d; run.next(); extra = extra.filter(g => !g.next().done); jolt = calm ? 0 : max(0, jolt - d * 2.2);
  if (quiet > 0 && (quiet -= d) <= 0) hush();
  for (const i of [0, 1]) sway[i] += ((ended && !calm ? look[i] : 0) - sway[i]) * min(1, d * 3);
  music.tick();
}
const SPEAKER = on => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;

async function begin() {
  R = new THREE.WebGLRenderer({ canvas: $("#scene"), antialias: true, powerPreference: "high-performance" }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const font = Promise.race([document.fonts.load("100px Dela", "Dziękuję, Piotrze!"), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  [globe, island] = await Promise.all([makeGlobe(u), makeIsland(u, small), font]); name = makeName(u, 14000); resize(); controls(); reset();
  island.moai.forEach(m => { m.up = 0; }); island.pose(); R.compile(island.scene, camera);   // so the first look at the island doesn't stutter
  addEventListener("resize", resize);
  $("#scene").addEventListener("webglcontextlost", () => location.reload());
  $("#go").onclick = () => { tapped = true; music.start(); $("#sound").hidden = false; };
  $("#skip").onclick = () => { run = finale(calm); };
  $("#again").onclick = reset;
  $("#sound").innerHTML = SPEAKER(true);
  $("#sound").onclick = () => { const on = music.toggle(); $("#sound").innerHTML = SPEAKER(on); $("#sound").setAttribute("aria-pressed", on); };
  document.addEventListener("visibilitychange", () => music.pause(document.hidden));
  let last = 0; window.STORY = { tick, draw, u, cam, hold: !!window.HOLD };   // for the tests: set hold and step the clock by hand
  const frame = now => { if (!window.STORY.hold) { tick(clamp((now - last) / 1000, 0, .05)); draw(); } last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(t => { last = t; frame(t); });
}
begin().catch(err => {
  console.error(err); $("#start").hidden = true; document.body.insertAdjacentHTML("beforeend", `<p class="plain">Ta strona nie działa na tym urządzeniu, przepraszam. <a href="/explore/">Otwórz mapę</a></p>`);
});
