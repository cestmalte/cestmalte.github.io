/* v0.13: names on the map. Country names appear as soon as they fit inside the country; capitals join in from 4x zoom
   and other big cities from 8x. Names never overlap: the country with more room wins, the rest wait until you zoom in.
   Data: data/places.json (scripts/build_places.js, Natural Earth). Switch: ⋮ → "Names on the map" (atlas.names). */
window.NAMES = (() => {
  const KEY = "atlas.names";
  const get = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
  let on = get(), P = null, countries = [], cities = [], lastKey = "", globeTimer = 0;
  // names that are too long for a map
  const SHORT = { COD: "DR Congo", COG: "Congo", CAF: "Central African Rep.", ARE: "UAE", BIH: "Bosnia & Herz.", DOM: "Dominican Rep.", PNG: "Papua New Guinea",
    GBR: "United Kingdom", USA: "United States", STP: "São Tomé & Príncipe", ATG: "Antigua & Barbuda", KNA: "St Kitts & Nevis", VCT: "St Vincent",
    TTO: "Trinidad & Tobago", CYN: "N. Cyprus", MKD: "N. Macedonia", GNQ: "Eq. Guinea", FSM: "Micronesia", LCA: "St Lucia", SSD: "South Sudan" };
  const OFF = new Set(["plain", "physical", "history", "quiz"]);   // maps with labels of their own, or none on purpose
  const TIERS = [1, 2, 4, 8];

  const ready = fetch("data/places.json").then(r => r.json()).then(x => {
    P = x;
    const go = () => {
      if (!window.APP) return setTimeout(go, 60);
      countries = Object.entries(P.labels).filter(([id]) => COUNTRIES[id])
        .map(([id, [lon, lat, w]]) => ({ key: id, id, n: SHORT[id] || COUNTRIES[id].name, ll: [lon, lat], w, cls: w > 230 ? "big" : "" })).sort((a, b) => b.w - a.w);
      cities = P.cities.filter(c => c[4] < 3).map(([n, id, lon, lat, kind, pop]) => ({ key: `${id}/${n}/${lon}`, id, n: n.split(",")[0], ll: [lon, lat], kind, pop, city: true, cls: kind ? "town" : "cap" }));
      APP.addLayer(draw);
    };
    go();
    return P;
  }).catch(() => null);

  // light names on dark countries, dark names on light ones
  const tone = new Map();
  let probe = null;
  function dark(col) {
    if (!col || col.startsWith("url")) return false;
    const key = col + document.documentElement.dataset.theme + (document.documentElement.dataset.cvd || "");
    if (!tone.has(key)) {
      if (!probe) { probe = document.createElement("i"); probe.hidden = true; document.body.appendChild(probe); }
      probe.style.color = ""; probe.style.color = col;
      // color-mix() comes back as "color(srgb 0.1 0.2 0.3)", the rest as "rgb(1, 2, 3)"
      const s = getComputedStyle(probe).color, n = s.match(/[\d.]+/g).map(Number), [r, g, b] = s.startsWith("color(") ? n.map(v => v * 255) : n;
      tone.set(key, (r * .299 + g * .587 + b * .114) < 140);
    }
    return tone.get(key);
  }
  // Drawn on a canvas above the map, not inside the map's SVG: there every name would exist three times (the world repeats
  // left and right) and be restyled on every frame of a zoom, which made phones three times slower.
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  cv.id = "names"; cv.setAttribute("aria-hidden", "true");
  document.getElementById("map").after(cv);
  let tiers = new Map(), flip = {}, faded = {}, W = 0, H = 0;
  const active = () => on && P && window.APP && !OFF.has(APP.state.mode.id) && !APP.state.mode.noNames;

  function recolour() {
    const m = APP.state.mode, night = document.documentElement.dataset.theme === "dark";
    flip = {}; faded = {};
    for (const c of Object.values(COUNTRIES)) { faded[c.id] = APP.isDimmed(c); flip[c.id] = faded[c.id] ? night : dark(APP.colorOf(m, c) || "var(--nodata-grey)"); }
  }

  // called whenever the map is redrawn or repainted (APP.addLayer)
  function draw(_, path, moving) {
    clearTimeout(globeTimer);
    if (!active()) { clear(); return; }
    if (APP.globe) {   // a turning globe stays clean; the names fade in once it rests
      cv.classList.add("wait");
      globeTimer = setTimeout(() => { if (APP.globe && active()) { place(path); recolour(); frame(); cv.classList.remove("wait"); } }, 220);
      return;
    }
    cv.classList.remove("wait");
    place(path); recolour(); frame();
  }
  function clear() { clearTimeout(globeTimer); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }

  // which names fit at 1x, 2x, 4x and 8x zoom
  function place(path) {
    const proj = path.projection(), globe = APP.globe, scale = proj.scale();
    const night = APP.state.mode.id === "night";   // the Night map names only cities, the biggest ones from 2x zoom
    const key = [night, globe, scale.toFixed(2), proj.translate(), globe && proj.rotate(), globe && APP.k].join();
    if (key === lastKey) return;
    lastKey = key;
    const r = globe && proj.rotate(), front = ll => !globe || d3.geoDistance(ll, [-r[0], -r[1]]) < 1.25;
    const pos = l => (front(l.ll) ? proj(l.ll) : null);
    const cs = (night ? [] : countries).map(l => ({ ...l, p: pos(l) })).filter(l => l.p), ts = cities.map(l => ({ ...l, p: pos(l) })).filter(l => l.p);
    tiers = new Map();
    for (const k of globe ? [APP.k] : TIERS) {
      const boxes = [], out = [], z = globe ? 1 : k, unit = scale / 1000 * z;   // screen pixels per label unit at this zoom
      const tryPlace = (l, w, h, dx, under) => {
        const x = l.p[0] * z + dx, y = l.p[1] * z + (under ? 10 : 0), b = [x - (dx ? 5 : w / 2), y - h / 2, x + (dx ? w : w / 2), y + h / 2];
        if (boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return;
        boxes.push(b); out.push({ ...l, under });
      };
      for (const l of cs) {
        const w = l.n.length * (l.cls ? 7.4 : 6) + 6, room = l.w * unit;
        if (w > room * 1.3 && !(k >= 8 && room < 60) && !(k >= 4 && room < 14)) continue;
        tryPlace(l, w, 15, 0, room < 16);   // too small for its shape: the name goes below the dot
      }
      if (k >= 4 || (night && k >= 2)) for (const l of ts) {
        if (night ? l.pop < (k >= 8 ? 0 : k >= 4 ? 2000 : 8000) : l.kind === 0 ? (P.labels[l.id]?.[2] || 0) * unit < 46 : k < 8 || l.kind > 2) continue;
        tryPlace(l, l.n.length * 5.6 + 12, 13, 1);
      }
      tiers.set(k, out);
    }
  }

  // one picture for the current position; cheap enough for every frame of a drag or zoom
  const FONT = (px, w) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  function frame() {
    if (!active()) { if (APP.state.mode.noNames) clear(); return; }
    if (!tiers.size) return;
    const box = cv.parentNode, dpr = Math.min(3, devicePixelRatio || 1), v = APP.view;
    if (W !== box.clientWidth || H !== box.clientHeight || cv.width !== Math.round(box.clientWidth * dpr)) {
      W = box.clientWidth; H = box.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.textBaseline = "middle"; g.lineJoin = "round";
    const list = APP.globe ? [...tiers.values()][0] : tiers.get(TIERS.filter(t => t <= v.k + 1e-6).pop() || 1);
    for (const copy of v.worldW ? [-1, 0, 1] : [0]) for (const l of list) {
      const x = (l.p[0] + copy * v.worldW) * v.k + v.x, y = l.p[1] * v.k + v.y + (l.under ? 10 : 0);
      if (x < -90 || x > W + 90 || y < -10 || y > H + 10) continue;
      if (l.city && window.HANDY?.at?.name === l.n) continue;   // it has a pin with its name (js/handy.js)
      const inv = flip[l.id], ink = inv ? "#fff" : "#2b2622";
      g.globalAlpha = faded[l.id] ? .45 : 1;
      g.fillStyle = ink; g.strokeStyle = inv ? "rgba(20,17,15,.62)" : "rgba(255,253,248,.65)"; g.lineWidth = 2.6;
      let tx = x;
      if (l.city) {
        g.font = FONT(10.5, l.kind ? 400 : 600); g.textAlign = "left"; tx = x + 5;
        g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.stroke(); g.fill();
      } else { g.font = FONT(l.cls ? 13 : 11, 500); g.textAlign = "center"; }
      g.strokeText(l.n, tx, y); g.fillText(l.n, tx, y);
    }
    g.globalAlpha = 1;
  }

  function set(v) {
    on = v;
    try { localStorage.setItem(KEY, v ? "on" : "off"); } catch { /* private mode */ }
    lastKey = "";
    APP.redrawLayers();
  }
  return { ready, set, frame, clear, get on() { return on; }, get places() { return P; }, short: id => SHORT[id] };
})();
