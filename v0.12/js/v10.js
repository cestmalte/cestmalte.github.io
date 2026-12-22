/* v0.10 additions (Google Doc "The Map v0.10" + the v0.9 review). Loaded after v09.js, before app.js.
   - Three start maps in a new "Start" group: Countries (classic atlas colours), No borders, Physical
   - "Language family" is now called "Language", with clearly different colours per family
   - Driving side compared with your home country
   - Search finds maps too, F / G switch flat map and globe, a locate-me dot
   - Malte mode: type "malte" (or open ?malte) to swap to Malte's own passports and visited list and back */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const whenApp = fn => (window.APP ? fn() : setTimeout(() => whenApp(fn), 120));
  const homeId = () => { const p = window.PROFILE?.data; return p?.home || p?.passports?.[0] || null; };
  const C = id => window.COUNTRIES?.[id];

  // ---- Start maps --------------------------------------------------------------------------------
  // Countries: classic school-atlas look. Where a colour is traditional on political maps it is used
  // (Britain and the old Commonwealth dominions pink, France blue, ...); every other country gets one of
  // six soft atlas colours so that no two neighbours share one.
  const POL_PREF = { GBR: 2, CAN: 2, AUS: 2, NZL: 2, ZAF: 2, IND: 2, FRA: 6, USA: 1, CHN: 1, RUS: 3, BRA: 3, DEU: 4, ESP: 1, PRT: 3, ITA: 3, NLD: 4, JPN: 5, ARG: 6, MEX: 3, EGY: 4 };
  const POL = window.V10_POL = {};
  fetch("data/world.topo.json").then(r => r.json()).then(t => {
    const key = Object.keys(t.objects)[0], geoms = t.objects[key].geometries;
    const nb = topojson.neighbors(geoms), adj = {};
    geoms.forEach((g, i) => {
      const a = g.properties?.id; if (!a) return;
      adj[a] ||= new Set();
      nb[i].forEach(j => { const b = geoms[j].properties?.id; if (b && b !== a) adj[a].add(b); });
    });
    // close sea neighbours count as neighbours too, so islands next to each other differ (UK / Ireland, etc.)
    [["GBR", "IRL"], ["GBR", "FRA"], ["DNK", "SWE"], ["JPN", "KOR"], ["CUB", "USA"], ["LKA", "IND"], ["TWN", "CHN"], ["PHL", "TWN"], ["MDG", "MOZ"], ["CYP", "TUR"], ["CYN", "CYP"], ["BHR", "SAU"], ["SGP", "MYS"], ["HTI", "DOM"], ["NZL", "AUS"], ["ITA", "TUN"], ["ESP", "MAR"]]
      .forEach(([a, b]) => { (adj[a] ||= new Set()).add(b); (adj[b] ||= new Set()).add(a); });
    const ids = Object.keys(adj).sort((a, b) => (POL_PREF[b] ? 1 : 0) - (POL_PREF[a] ? 1 : 0) || adj[b].size - adj[a].size);
    for (const id of ids) {
      const used = new Set([...adj[id]].map(n => POL[n]).filter(Boolean));
      const pref = POL_PREF[id];
      if (pref && !used.has(pref)) { POL[id] = pref; continue; }
      const start = [...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 6;
      for (let k = 0; k < 6; k++) { const c = ((start + k) % 6) + 1; if (!used.has(c)) { POL[id] = c; break; } }
      POL[id] ||= 1;
    }
    whenApp(() => APP.refresh());
  }).catch(() => {});

  MODES.push({
    id: "political", noRows: true, label: "Countries", title: "Countries of the world", start: true,
    legend: [{ key: "c", label: "Countries", color: "var(--pol-1)" }],
    header: `<p class="pol-swatches">${[1, 2, 3, 4, 5, 6].map(i => `<span style="background:var(--pol-${i})"></span>`).join("")}</p>`,
    classify: c => (c ? "c" : null),
    shade: c => `var(--pol-${POL[c.id] || 1})`,
    value: c => [c.capital && "Capital: " + c.capital, c.population && (c.population >= 1e6 ? `${(c.population / 1e6).toFixed(c.population >= 1e7 ? 0 : 1)} million people` : `${Math.round(c.population / 1000).toLocaleString("en-US")} thousand people`)].filter(Boolean).join(" · ") || null,
    note: "Classic atlas colours: where a colour is traditional on political maps it is kept (Britain and the old dominions pink, France blue). The other countries get one of six soft colours, so neighbours never match. Tap a country for its card.",
  });
  MODES.push({
    id: "plain", noRows: true, label: "No borders", title: "The world without borders", start: true,
    legend: [{ key: "l", label: "Land", color: "var(--plain-land)" }],
    classify: c => (c ? "l" : null),
    value: c => c.subregion || c.region || null,
    note: "Just land and sea. The borders are still there to tap: tap anywhere for that country's card.",
  });
  MODES.push({
    id: "physical", noRows: true, label: "Mountains, rivers and deserts", title: "Mountains, rivers and deserts", start: true,
    legend: [{ key: "l", label: "Land", color: "var(--phys-land)" }],
    header: `<ul class="phys-key"><li><span class="sw" style="background:var(--phys-m)"></span>Mountain ranges</li><li><span class="sw" style="background:var(--phys-d)"></span>Deserts</li>` +
      `<li><span class="sw" style="background:var(--phys-p)"></span>High plateaus</li><li><span class="sw line"></span>Big rivers and lakes</li><li><span class="tri">▲</span>Famous peaks</li></ul>`,
    classify: c => (c ? "l" : null),
    value: c => c.subregion || c.region || null,
    note: "The most important natural features: big mountain ranges, deserts, high plateaus, rivers and lakes, and the highest peaks of each continent. Zoom in for more names. Natural Earth (public domain).",
  });
  window.START_MODE = "visited";   // v0.10.1: the Visited map is the first map for new visitors (without borders until you mark a country)
  if (window.MAP_INFO) Object.assign(MAP_INFO, {
    political: { what: "Every country in its own colour, like a school atlas.", src: "Own design; borders as on the other maps", url: "", ed: "", taken: "2026-12-19" },
    plain: { what: "Land and sea only, no borders.", src: "Own design", url: "", ed: "", taken: "2026-12-19" },
    physical: { what: "Mountain ranges, deserts, plateaus, big rivers and lakes, and famous peaks.", src: "Natural Earth 1:50m and 1:110m physical data (public domain)", url: "https://www.naturalearthdata.com/", ed: "Version 5", taken: "2026-12-19" },
  });

  // physical features layer: drawn inside the map so it moves, zooms and repeats with it
  let PHYS = null;
  fetch("data/physical.topo.json").then(r => r.json()).then(t => {
    const f = k => topojson.feature(t, t.objects[k]).features;
    PHYS = { rivers: f("rivers"), lakes: f("lakes"), regions: f("regions"), peaks: f("peaks") };
    PHYS.regions.forEach(r => { r.c = d3.geoCentroid(r); });
    // v0.10.1: names for rivers and lakes too, and every label gets a priority (lower = shown earlier)
    const lineLen = g => (g.type === "LineString" ? [g.coordinates] : g.coordinates).reduce((s, l) => s + d3.geoLength({ type: "LineString", coordinates: l }), 0);
    const midOf = g => { const ls = g.type === "LineString" ? [g.coordinates] : g.coordinates; const l = ls.reduce((a, b) => (b.length > a.length ? b : a)); return l[Math.floor(l.length / 2)]; };
    const rivers = new Map();   // one name per river: the longest piece
    PHYS.rivers.forEach(r => { const n = r.properties.n, len = lineLen(r.geometry); if (n && (!rivers.has(n) || rivers.get(n).len < len)) rivers.set(n, { r, len }); });
    PHYS.labels = [
      ...PHYS.regions.filter(r => r.c[1] > -60).map(r => ({ n: r.properties.n, ll: r.c, pri: r.properties.r + (r.properties.k === "p" ? 1 : 0), cls: `k-${r.properties.k}` })),
      ...PHYS.peaks.map(p => ({ n: `▲ ${p.properties.n} ${p.properties.e.toLocaleString("en-US")} m`, ll: p.geometry.coordinates, pri: p.properties.e > 8800 ? 1.2 : 1.5, cls: "peak" })),
      ...PHYS.lakes.map(l => ({ n: l.properties.n, ll: d3.geoCentroid(l), pri: d3.geoArea(l) > 2e-3 ? 2 : 3, cls: "water" })),
      ...[...rivers.values()].map(({ r, len }) => ({ n: r.properties.n, ll: midOf(r.geometry), pri: len > 0.35 ? 1.8 : len > 0.18 ? 2.6 : 3.4, cls: "water river" })),
    ].sort((a, b) => a.pri - b.pri);
    whenApp(() => { APP.addLayer(drawPhysical); });
  }).catch(() => {});
  function drawPhysical(lg, path, moving) {
    const on = APP.state.mode.id === "physical" && PHYS;
    lg.style("display", on ? null : "none");
    if (!on) return;
    const proj = path.projection();
    const front = ll => { if (!APP.globe) return true; const r = proj.rotate(); return d3.geoDistance(ll, [-r[0], -r[1]]) < Math.PI / 2 - 0.1; };
    lg.selectAll("path.phys-r").data(PHYS.regions).join("path").attr("class", d => `phys-r phys-${d.properties.k}`).attr("d", path);
    lg.selectAll("path.phys-lake").data(PHYS.lakes).join("path").attr("class", "phys-lake").attr("d", path);
    lg.selectAll("path.phys-river").data(PHYS.rivers).join("path").attr("class", d => `phys-river s${Math.min(4, Math.max(2, d.properties.scalerank))}`).attr("d", path);
    if (moving) { lg.selectAll("g.phys-lab").style("display", "none"); return; }
    // v0.10.1: labels that would overlap wait until you zoom in (1x, 2x, 4x), the most important first
    const cands = [];
    PHYS.labels.forEach(l => { if (!front(l.ll)) return; const p = proj(l.ll); if (p) cands.push({ ...l, p }); });
    const tiers = APP.globe ? [APP.k >= 4 ? 4 : APP.k >= 2 ? 2 : 1] : [1, 2, 4];
    const shown = new Map();
    for (const k of tiers) {
      const placed = [];
      for (const l of cands) {
        if (l.pri > (k === 1 ? 2 : k === 2 ? 3 : 9)) continue;
        const w = (l.n.length * 5.6 + 6) / (APP.globe ? 1 : k) / 2, h = 7 / (APP.globe ? 1 : k);
        const box = [l.p[0] - w, l.p[1] - h, l.p[0] + w, l.p[1] + h];
        if (placed.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
        placed.push(box);
        const e = shown.get(l.n) || { ...l, t: "" };
        e.t += APP.globe ? " s1 s2 s4" : ` s${k}`;
        shown.set(l.n, e);
      }
    }
    lg.selectAll("g.phys-lab").data([...shown.values()], d => d.n).join(en => { const g = en.append("g"); g.append("text"); return g; })
      .attr("class", d => `phys-lab ${d.cls}${d.t}`).style("display", null)
      .attr("transform", d => `translate(${d.p[0]},${d.p[1]})`)
      .select("text").text(d => d.n);
  }

  // ---- "Language" (was "Language family") with clearly different colours ---------------------------
  const lf = MODES.find(m => m.id === "langfamily");
  if (lf) {
    lf.label = "Language";
    lf.title = "Language · family of the most spoken language";
    // one distinct hue per family; the Indo-European branches stay blues (v0.9) but further apart
    const FAM = { "Afro-Asiatic": "#d9a23a", "Niger-Congo": "#7a9a3a", "Sino-Tibetan": "#c0504d", Austronesian: "#2a9d8f", Turkic: "#8e5ea2",
      Dravidian: "#e07b39", Japonic: "#e75480", Koreanic: "#a0522d", "Kra-Dai": "#f2c14e", Austroasiatic: "#5c946e", Kartvelian: "#b5838d",
      Mongolic: "#6d6875", Uralic: "#4f9fc8", "Nilo-Saharan": "#b8860b", Quechuan: "#9c6644", Creole: "#9aa7b0" };
    const IEB = { "Indo-European · Romance": "#3b5fb6", "Indo-European · Germanic": "#14305e", "Indo-European · Slavic": "#7fa8e0", "Indo-European · Indo-Aryan": "#7b4fd0", "Indo-European · other": "#b9c9e8" };
    const desc = Object.getOwnPropertyDescriptor(lf, "legend");
    Object.defineProperty(lf, "legend", { configurable: true, get() {
      const rows = desc.get ? desc.get.call(lf) : desc.value;
      return rows.map(l => ({ ...l, color: IEB[l.key] || FAM[l.key] || l.color }));
    } });
    const oldShade = lf.shade;
    lf.shade = c => { const k = lf.classify(c); return IEB[k] || FAM[k] || (oldShade ? oldShade(c) : null); };
  }

  // ---- Driving side, compared with home ------------------------------------------------------------
  const dr = MODES.find(m => m.id === "drive");
  if (dr) {
    const home = () => { const h = C(homeId()); return h?.drive ? h : null; };
    const plain = [{ key: "right", label: "Drive on the right", color: "var(--cat-1)" }, { key: "left", label: "Drive on the left", color: "var(--cat-2)" }];
    Object.defineProperty(dr, "legend", { configurable: true, get() {
      const h = home(); if (!h) return plain;
      const other = h.drive === "left" ? "right" : "left";
      return [{ key: "same", label: `Same as ${h.name}: on the ${h.drive}`, color: "var(--div-pos-2)" },
        { key: "other", label: `Other side: on the ${other}`, color: "var(--div-neg-2)" }];
    } });
    Object.defineProperty(dr, "title", { configurable: true, get() { const h = home(); return h ? `Driving side compared with ${h.name}` : "Driving side"; } });
    dr.classify = c => { if (!c.drive) return null; const h = home(); return h ? (c.drive === h.drive ? "same" : "other") : c.drive; };
    dr.value = c => { if (!c.drive) return null; const h = home(); return `Drive on the ${c.drive}` + (h && h.id !== c.id ? (c.drive === h.drive ? ` · same as ${h.name}` : ` · the other side from ${h.name}`) : ""); };
  }

  // ---- Map list: "Start" group first ----------------------------------------------------------------
  const groups09 = window.V09_GROUPS;
  // v0.10.1: "Borders in history" is hidden from the menu (Malte: "hide it"); search "history" to open it
  window.V09_GROUPS = () => [["Start", ["visited", "plain", "political", "physical"]], ...(groups09 ? groups09() : [])];

  // ---- after the map is drawn -------------------------------------------------------------------------
  whenApp(() => {
    // F = flat map, G = globe (not while typing)
    document.addEventListener("keydown", ev => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest?.("input, select, textarea, [contenteditable]")) return;
      const k = ev.key.toLowerCase();
      if (k === "f" && APP.globe) APP.setGlobe(false);
      if (k === "g" && !APP.globe) APP.setGlobe(true);
    });
    viewIcons();
    mapSearch();
    locateButton();
    maltePill();
  });

  // icons for the globe / flat map button (it shows the view you'd switch to)
  const ICON_GLOBE = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.5 9h17M3.5 15h17"/></svg>`;
  const ICON_FLAT = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5l6-2 6 2 6-2v13l-6 2-6-2-6 2z"/><path d="M9 4.5v13M15 6.5v13"/></svg>`;
  function viewIcons() {
    const b = document.querySelector(".view-toggle");
    if (!b) return;
    const paint = () => {
      const toFlat = APP.globe;
      b.innerHTML = toFlat ? ICON_FLAT : ICON_GLOBE;
      b.title = (toFlat ? "Show the flat map" : "Show the globe") + (toFlat ? " (F)" : " (G)");
      b.setAttribute("aria-label", toFlat ? "Show the flat map" : "Show the globe");
    };
    new MutationObserver(() => { if (!b.querySelector("svg")) paint(); }).observe(b, { childList: true, characterData: true, subtree: true });
    paint();
  }

  // search box: countries and maps ("weather", "visa", "plugs" ...)
  function mapSearch() {
    const input = document.getElementById("search"), list = document.getElementById("country-list");
    if (!input || !list) return;
    input.placeholder = matchMedia("(max-width: 760px)").matches ? "Search…" : "Find a country or map…";
    const PREFIX = "Map: ";
    const add = () => {
      list.querySelectorAll("option[data-map]").forEach(o => o.remove());
      for (const [, ids] of window.V09_GROUPS()) for (const id of ids) {
        const m = APP.modeById(id); if (!m) continue;
        const o = document.createElement("option"); o.value = PREFIX + m.label; o.dataset.map = id; list.appendChild(o);
      }
    };
    add();
    document.addEventListener("atlas:mode", add, { once: true });
    const over = document.createElement("option"); over.value = "Overlay: Climate zones"; list.appendChild(over);
    const go = () => {
      const v = input.value.trim();
      // v0.10.1 hidden option: "globe" turns the globe on for this phone (phones show only the flat map); again turns it off
      if (/^globe$/i.test(v)) {
        input.value = ""; input.blur();
        if (!APP.phone) { APP.setGlobe(true); return true; }
        const on = APP.setPhoneGlobe(!APP.phoneGlobe);
        if (on) APP.setGlobe(true);
        toast(on ? "Globe on for this phone. Search “globe” again to switch it off." : "Globe off. This phone shows the flat map.");
        return true;
      }
      // the climate zones overlay goes on top of the map you're on
      if (/^(overlay:\s*)?(climate zones?|köppen|koppen)$/i.test(v) && window.CLIMATE_ZONES) { CLIMATE_ZONES.set(true); input.value = ""; input.blur(); return true; }
      // "Map: …" from the list, an exact map name, or words that match no country ("weather", "visa")
      const id = /^map:/i.test(v) ? findMap(v.replace(/^map:\s*/i, ""), false) : findMap(v, true) || findMap(v, false);
      if (!id) return false;
      APP.setMode(id); input.value = ""; input.blur();
      return true;
    };
    // a whole map name typed (or picked from the list) switches the map; otherwise the country search runs as before
    input.addEventListener("change", ev => { if (go()) ev.stopImmediatePropagation(); }, true);
    input.addEventListener("keydown", ev => { if (ev.key === "Enter" && go()) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
  }
  // short message at the bottom of the screen
  function toast(text, ms = 3500) {
    let t = document.getElementById("atlas-toast");
    if (!t) { t = document.createElement("div"); t.id = "atlas-toast"; t.className = "atlas-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = text; t.classList.add("show");
    clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove("show"), ms);
  }
  function findMap(q, exactOnly) {
    q = q.toLowerCase().trim(); if (!q) return null;
    const all = window.V09_GROUPS().flatMap(([g, ids]) => ids.map(id => [id, APP.modeById(id), g])).filter(x => x[1]);
    const exact = all.find(([, m]) => m.label.toLowerCase() === q);
    if (!exactOnly && ALIAS[q] && APP.modeById(ALIAS[q])) return ALIAS[q];
    if (exact || exactOnly) return exact?.[0] || null;
    if (window.COUNTRIES && Object.values(COUNTRIES).some(c => c.name.toLowerCase().startsWith(q))) return null;
    const has = f => all.find(x => f(x).toLowerCase().includes(q));
    return (all.find(([, m]) => m.label.toLowerCase().startsWith(q)) || has(([, m]) => m.label) || has(([, m]) => m.title) || has(([, , g]) => g))?.[0] || null;
  }
  const ALIAS = { weather: "weather", climate: "climate", "climate zones": "climate", koppen: "climate", "köppen": "climate", temperature: "weather", rain: "weather", sun: "sun", visa: "visa-p0", visas: "visa-p0",
    safety: "risk", warning: "risk", warnings: "risk", danger: "risk", crime: "safety", homicide: "safety", homicides: "safety", murder: "safety", money: "budget", cost: "budget", costs: "budget", prices: "budget",
    plug: "plugs", socket: "plugs", sockets: "plugs", language: "langfamily", languages: "langfamily", religion: "religion", driving: "drive",
    time: "timezone", "time zone": "timezone", lgbt: "lgbt", "lgbtq+": "lgbt", gay: "lgbt", malaria: "vaccines", vaccine: "vaccines", health: "vaccines", capital: "urban", cities: "urban", city: "urban", urban: "urban", wealth: "gdp", gdp: "gdp", rich: "gdp", mountains: "physical",
    rivers: "physical", deserts: "physical", political: "political", borders: "plain", countries: "political",
    history: "history", historical: "history", "old borders": "history", empires: "history", colonies: "history", year: "history" };
  window.V10_FIND_MAP = findMap;

  // locate me: a blue dot where you are. Only asks for your location when you tap the button.
  function locateButton() {
    const zoom = document.querySelector(".zoom");
    if (!zoom || !navigator.geolocation) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "locate"; b.title = "Show where I am"; b.setAttribute("aria-label", "Show where I am");
    // v0.11.1: a pin in the site's ink and red (like the logo) instead of the blue Google-style dot
    b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 21.5c-.6-1.9-6.5-6.6-6.5-11.5a6.5 6.5 0 0 1 13 0c0 4.9-5.9 9.6-6.5 11.5z"/><circle class="pin-dot" cx="12" cy="10" r="2.3" fill="currentColor" stroke="none"/></svg>`;
    zoom.appendChild(b);
    let here = null;
    // v0.12: once you've shared your location, the site opens there. The place is remembered on this device only,
    // rounded to about 10 km, because Safari forgets the permission between visits. Tapping the button off deletes it.
    const SPOT = "atlas.here";
    const saved = (() => { try { const p = JSON.parse(localStorage.getItem(SPOT)); return Array.isArray(p) && p.every(Number.isFinite) ? p : null; } catch { return null; } })();
    const remember = p => { try { if (p) localStorage.setItem(SPOT, JSON.stringify(p.map(v => Math.round(v * 10) / 10))); else localStorage.removeItem(SPOT); } catch { /* private mode */ } };
    APP.addLayer((lg, path) => {
      if (!here) { lg.selectAll("*").remove(); return; }
      lg.raise();
      const proj = path.projection(), p = proj(here);
      let front = true;
      if (APP.globe) { const r = proj.rotate(); front = d3.geoDistance(here, [-r[0], -r[1]]) < Math.PI / 2; }
      const g = lg.selectAll("g.me").data(p && front ? [p] : []).join(en => { const g = en.append("g").attr("class", "me"); const pin = g.append("g").attr("class", "me-pin");
        pin.append("ellipse").attr("class", "me-halo").attr("rx", 9).attr("ry", 3.5);
        pin.append("ellipse").attr("class", "me-shadow").attr("rx", 3.5).attr("ry", 1.4);
        pin.append("path").attr("class", "me-body").attr("d", "M0 0C-1 -4 -8 -9 -8 -15.5A8 8 0 1 1 8 -15.5C8 -9 1 -4 0 0Z");
        pin.append("circle").attr("class", "me-dot").attr("cy", -15.5).attr("r", 3.2);
        return g; });
      g.attr("transform", d => `translate(${d[0]},${d[1]})`);
    });
    const show = pos => {
      b.classList.add("on"); b.title = "Hide my location";
      here = [pos.coords.longitude, pos.coords.latitude];
      remember(here);
      APP.redrawLayers();
      document.dispatchEvent(new CustomEvent("atlas:here", { detail: here }));   // v0.11.1: Time difference map
    };
    // v0.12: open on your location. Never asks: only when the browser already allows it, or a place was saved before.
    // A link to a country wins, and so does the visitor once they've touched the map or opened a country.
    (async () => {
      const off = "atlas.hereoff";
      const linked = !!APP.state.selected;
      let touched = false;
      document.querySelector(".map-wrap").addEventListener("pointerdown", () => { touched = true; }, { capture: true, once: true });
      const free = () => !linked && !touched && !APP.state.selected;
      if (saved && free()) APP.flyTo(saved, 4, { jump: true });
      let allowed = false;
      try { allowed = (await navigator.permissions.query({ name: "geolocation" })).state === "granted"; } catch { /* older Safari */ }
      let no = false; try { no = localStorage.getItem(off) === "1"; } catch { /* private mode */ }
      if (!allowed || no) return;
      navigator.geolocation.getCurrentPosition(pos => {
        if (b.classList.contains("on")) return;
        show(pos);
        if (free()) APP.flyTo(here, 4, { jump: !saved });
      }, () => {}, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    })();
    b.onclick = () => {
      // v0.12: switched off by hand = don't open on my location next time
      try { if (b.classList.contains("on")) localStorage.setItem("atlas.hereoff", "1"); else localStorage.removeItem("atlas.hereoff"); } catch { /* private mode */ }
      // v0.11.3: a second tap switches your location off again (pin gone, time difference back to home)
      if (b.classList.contains("on")) {
        b.classList.remove("on"); here = null; remember(null); APP.redrawLayers();
        b.title = "Show where I am";
        document.dispatchEvent(new CustomEvent("atlas:here", { detail: null }));
        return;
      }
      b.classList.add("busy");
      // v0.11.1: say why it failed (it used to only flash red), and try once more with more time,
      // because a Mac without GPS often needs longer than 10 s to find itself by Wi-Fi
      const mac = /Mac/.test(navigator.platform || navigator.userAgent) && !("ontouchend" in document);
      const fail = err => {
        b.classList.remove("busy");
        const msg = !window.isSecureContext ? "Location only works on the https:// address."
          : err.code === 1 ? (mac ? "Location is blocked. Allow it for this site in your browser, and in System Settings → Privacy & Security → Location Services for the browser."
            : "Location is blocked. Allow it for this site in your browser or phone settings.")
          : mac ? "Couldn't find your location. Is Wi-Fi on? Macs find themselves by Wi-Fi." : "Couldn't find your location. Try again outside or with Wi-Fi on.";
        b.title = msg; toast(msg, 8000);
        b.classList.add("err"); setTimeout(() => b.classList.remove("err"), 2500);
      };
      const ok = pos => { b.classList.remove("busy"); show(pos); APP.flyTo(here, 4); };
      navigator.geolocation.getCurrentPosition(ok, err => {
        if (err.code === 1) return fail(err);
        navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 25000, maximumAge: Infinity });
      }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    };
  }

  // ---- Malte mode (hidden): Malte's own passports and countries, without touching the visitor's profile ----
  const KEY = "worldmap.profile.v1", SAVED = "worldmap.profile.v1.visitor", FLAG = "atlas.malte";
  const MALTE = { passports: ["DEU", "POL"], home: "DEU", plug: null, malte: true,
    visited: ["ALB", "ARE", "ARG", "AUT", "BEL", "BGR", "BIH", "BOL", "BRA", "CAN", "CHE", "CHL", "CHN", "COL", "CYN", "CYP", "CZE", "DEU", "DNK", "DOM", "ESP", "EST", "FIN", "FRA", "GBR", "GRC", "HRV", "HUN", "IDN", "IND", "IRL", "ISR", "ITA", "JAM", "JOR", "JPN", "KAZ", "KGZ", "LAO", "LTU", "LUX", "LVA", "MAR", "MDA", "MLT", "MMR", "MNE", "MYS", "NLD", "OMN", "PAN", "PER", "POL", "PRT", "PSE", "ROU", "SMR", "SRB", "SVK", "SVN", "SWE", "THA", "TUR", "TWN", "URY", "USA", "VAT", "VEN", "VNM"],
    wonders: ["Colosseum", "Machu Picchu", "Great Wall of China", "Taj Mahal", "Christ the Redeemer"] };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } };
  const isMalte = () => ls(FLAG) === "1";
  function setMalte(on) {
    if (on === isMalte()) return;
    if (on) {
      ls(SAVED, ls(KEY) || "{}");
      // keep visited countries Malte ticks while in Malte mode
      const keep = JSON.parse(ls("worldmap.profile.v1.malte") || "null");
      ls(KEY, JSON.stringify(keep || MALTE)); ls(FLAG, "1");
    } else {
      ls("worldmap.profile.v1.malte", ls(KEY));
      ls(KEY, ls(SAVED) || "{}"); ls(SAVED, null); ls(FLAG, null);
    }
    const u = new URL(location.href), had = u.search;
    u.searchParams.delete("malte"); u.searchParams.delete("visitor");
    if (u.search !== had) location.replace(u.toString()); else location.reload();
  }
  const q = new URLSearchParams(location.search);
  if (q.has("malte")) setMalte(true);
  if (q.has("visitor")) setMalte(false);
  let typed = "";
  document.addEventListener("keydown", ev => {
    if (ev.target.closest?.("input, select, textarea")) return;
    typed = (typed + (ev.key || "")).slice(-5).toLowerCase();
    if (typed === "malte") { typed = ""; setMalte(!isMalte()); }
  });
  function maltePill() {
    if (!isMalte()) return;
    const logo = document.querySelector(".topbar .logo");
    const pill = document.createElement("button");
    pill.type = "button"; pill.className = "malte-pill"; pill.title = "Malte mode: your own passports and countries. Tap to go back to the visitor view.";
    pill.textContent = "Malte";
    pill.onclick = () => setMalte(false);
    logo?.after(pill);
  }
  window.V10 = { setMalte, isMalte };
})();

// ---- money: currencies visitors can't use (v0.9 review) -------------------------------------------
window.NO_VISITOR_FX = { PRK: "Visitors can't use the North Korean won. Tours are paid in advance; on the ground prices are in euro, US dollars or Chinese yuan." };
(() => {
  const fx = MODES.find(m => m.id === "fx");
  if (fx) { const old = fx.classify; fx.classify = c => (NO_VISITOR_FX[c.id] ? null : old(c)); const ov = fx.value; fx.value = c => (NO_VISITOR_FX[c.id] ? "Won not used by visitors" : ov(c)); }
})();

// ---- crime: figures older than 10 years look faded and say so (v0.9 review: Thailand's is from 2011) ----
(() => {
  const OLD = new Date().getFullYear() - 10;
  const v = c => window.V07?.[c.id] || {};
  const old = c => v(c).homicide_y != null && v(c).homicide_y < OLD;
  const sm = MODES.find(m => m.id === "safety");
  if (sm) {
    sm.label = "Homicide";   // v0.10.1: Malte asked to rename "Crime (homicides)"
    // v0.10.1 fix: shade() must return the normal colour too; returning null made the map paint every recent figure grey
    sm.shade = c => { const it = sm.legend.find(l => l.key === sm.classify(c)); if (!it) return null; return old(c) ? `color-mix(in srgb, ${it.color} 60%, #cfc8bd)` : it.color; };
    const ov = sm.value; sm.value = c => { const x = ov(c); return x && old(c) ? x + " · old figure" : x; };
    sm.note = (sm.note || "") + ` Faded colours: the latest figure is older than ${OLD} and may be out of date.`;
  }
  const s = window.Card?.SECTIONS?.find(x => x.title === "Safety");
  if (s) { const b = s.rows; s.rows = c => b(c).map(r => (r && r[0] === "Homicides" && old(c) ? [r[0], r[1] + ` <span class="old-tag" title="More than 10 years old">old figure</span>`] : r)); }
})();
