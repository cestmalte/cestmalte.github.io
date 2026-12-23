/* v0.11: Religion and Language can switch their subgroups off and on.
   "Main groups" colours every country by its religion / language family only;
   "With branches" is the v0.9/v0.10 look (shades per branch, Indo-European split, ▸ in the legend).
   Saved per map in localStorage atlas.sub.<map id>. */
(() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const TOGGLES = {};
  const esc = t => Card.esc(t);

  function subToggle(m, off) {
    if (!m) return;
    const on = {};
    for (const k of ["classify", "matches", "children", "shade", "note"]) on[k] = m[k];
    const legendDesc = Object.getOwnPropertyDescriptor(m, "legend");
    const onLegend = () => (legendDesc.get ? legendDesc.get.call(m) : legendDesc.value);
    const key = "atlas.sub." + m.id;
    let state = store(key) === "off" ? "off" : "on";
    const apply = () => {
      const o = state === "off" ? off(on, onLegend) : null;
      for (const k of ["classify", "matches", "children", "shade", "note"]) m[k] = o && k in o ? o[k] : on[k];
      Object.defineProperty(m, "legend", { configurable: true, get: () => (o?.legend ? o.legend() : onLegend()) });
    };
    Object.defineProperty(m, "header", { configurable: true, get: () =>
      `<div class="seg" role="group" aria-label="Subgroups">${[["off", "Main groups"], ["on", "With branches"]].map(([k, t]) =>
        `<button type="button" data-sub="${m.id}:${k}" class="${k === state ? "on" : ""}" aria-pressed="${k === state}">${t}</button>`).join("")}</div>` });
    TOGGLES[m.id] = v => { state = v; store(key, v); apply(); };
    apply();
  }

  // Religion: one colour per religion, no ▸ branches
  subToggle(MODES.find(m => m.id === "religion"), (on, legend) => ({
    children: () => [],
    matches: (c, k) => on.classify(c) === k,
    shade: c => { const k = on.classify(c); return k == null ? null : legend().find(l => l.key === k)?.color; },
    note: "Pew Research Center 2020. Switch to “With branches” to see Catholic, Protestant, Sunni, Shia and so on.",
  }));

  // Language: Indo-European back to one family, no ▸ branches
  const IE = "Indo-European", IE_COLOR = "#3b5fb6";
  subToggle(MODES.find(m => m.id === "langfamily"), (on, legend) => {
    const classify = c => { const k = on.classify(c); return k && k.startsWith(IE + " · ") ? IE : k; };
    const rows = () => {
      const out = [];
      for (const l of legend()) {
        if (!l.key.startsWith(IE + " · ")) out.push(l);
        else if (!out.some(r => r.key === IE)) out.push({ key: IE, label: IE, color: IE_COLOR });
      }
      return out;
    };
    return {
      classify, legend: rows, children: () => [],
      matches: (c, k) => classify(c) === k,
      shade: c => { const k = classify(c); return k == null ? null : rows().find(l => l.key === k)?.color || "var(--cat-other)"; },
      note: "Family of the most spoken language. Grey = smaller families. Switch to “With branches” to split families into Romance, Germanic, Slavic and so on.",
    };
  });

  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-sub]");
    if (!b) return;
    const [id, v] = b.dataset.sub.split(":");
    if (!TOGGLES[id] || b.classList.contains("on")) return;
    TOGGLES[id](v);
    const st = window.APP?.state;
    if (st && st.highlight != null) st.highlight = null;   // a highlighted branch may not exist any more
    window.APP?.refresh();
  });

  // ---- Time difference: once you share your location, compare with the country you're in ----------------
  const tz = MODES.find(m => m.id === "timezone");
  if (tz) {
    let here = null, from = "home", palette = tz.header || "";
    const seg = () => {
      if (!here || !window.TZ_FROM) return "";
      const h = TZ_FROM.home.name;
      return `<div class="seg" role="group" aria-label="Compare with">${[["here", `Where I am (${here.name})`], ["home", `Home (${h})`]].map(([k, t]) =>
        `<button type="button" data-tzfrom="${k}" class="${k === from ? "on" : ""}" aria-pressed="${k === from}">${Card.esc(t)}</button>`).join("")}</div>`;
    };
    Object.defineProperty(tz, "header", { configurable: true, get: () => seg() + palette, set: v => { palette = v || ""; } });
    const use = k => { from = k; TZ_FROM.set(k === "here" && here ? here : TZ_FROM.home); window.APP?.refresh(); };
    let lastHere = null;
    document.addEventListener("atlas:zones", () => { if (lastHere && from === "here") setHere({ detail: lastHere }); });   // v0.13: zones arrive a moment after the map
    document.addEventListener("atlas:here", ev => setHere(ev));
    function setHere(ev) {
      lastHere = ev.detail;
      if (!ev.detail) { here = null; if (window.TZ_FROM) use("home"); return; }   // location switched off (v0.11.3)
      const p = window.APP?.placeAt?.(ev.detail), c = p && COUNTRIES[p.id];
      if (!c || p.jan == null || !window.TZ_FROM) return;
      here = { ref: p.jan, name: c.name + (p.zoned ? ` (${TZ.utc(p.jan)})` : ""), here: true };
      use("here");
    }
    document.addEventListener("click", ev => {
      const b = ev.target.closest?.("[data-tzfrom]");
      if (b && b.dataset.tzfrom !== from) use(b.dataset.tzfrom);
    });
  }

  // ---- two maps in one, with a switch on the legend ----------------------------------------------------
  // The first map keeps its place in the list and takes the shared name; the second leaves the list
  // (old #mode=<second> links still work). Choice saved in localStorage atlas.<key>.
  const FIELDS = ["title", "legend", "classify", "value", "note", "greyNoData", "trend", "shade", "matches", "children", "noDataLabel", "noDataFill"];
  const combined = [];
  function combine({ ids: [aId, bId], label, tabs, key, place }) {
    const a = MODES.find(m => m.id === aId), b = MODES.find(m => m.id === bId);
    if (!a || !b) return;
    const grab = m => Object.fromEntries(FIELDS.map(k => [k, Object.getOwnPropertyDescriptor(m, k)]));
    const views = { [aId]: grab(a), [bId]: grab(b) };
    let info = null, view = store("atlas." + key) === bId ? bId : aId;
    const apply = () => {
      for (const k of FIELDS) { const d = views[view][k]; if (d) Object.defineProperty(a, k, { ...d, configurable: true }); else delete a[k]; }
      if (window.MAP_INFO) { info ||= MAP_INFO[aId]; MAP_INFO[aId] = view === bId ? MAP_INFO[bId] : info; }
    };
    a.label = label;
    a._ownLegend = () => (views[aId].legend.get ? views[aId].legend.get.call(a) : views[aId].legend.value);   // for the pride easter egg (v09.js)
    a._view = () => view;
    Object.defineProperty(a, "header", { configurable: true, get: () =>
      `<div class="seg" role="group" aria-label="${label}">${[aId, bId].map((k, i) =>
        `<button type="button" data-combo="${aId}:${k}" class="${k === view ? "on" : ""}" aria-pressed="${k === view}">${tabs[i]}</button>`).join("")}</div>` });
    apply();
    window.addEventListener("load", apply);   // MAP_INFO is filled by a later script
    TOGGLES["combo:" + aId] = v => { view = v; store("atlas." + key, v); apply(); };
    combined.push({ aId, bId, place });
  }
  combine({ ids: ["urban", "capital"], label: "City life", tabs: ["All towns & cities", "Capital only"], key: "city", place: "b" });
  combine({ ids: ["lgbt", "lgbt-att"], label: "LGBTQ+", tabs: ["Laws", "Acceptance"], key: "lgbtview", place: "a" });
  combine({ ids: ["vaccines", "malaria"], label: "Vaccines & malaria", tabs: ["Vaccines", "Malaria"], key: "health", place: "a" });
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-combo]");
    if (!b || b.classList.contains("on")) return;
    const [id, v] = b.dataset.combo.split(":");
    TOGGLES["combo:" + id]?.(v);
    const st = window.APP?.state; if (st) st.highlight = null;
    window.APP?.refresh();
  });
  // ---- New map groups and names (Malte's go, 2026-12-20) -----------------------------------------------
  // Names are fixed here: later code that sets a label (profile, GDP switch) can't change them back.
  const NAMES = { visited: "Your map", plain: "Plain", physical: "Landscape", unions: "Visa zones", weather: "Temperature & rain", fx: "Exchange rate",
    usdeur: "Dollars & euros", english: "English", friendly: "Friendliness", politics: "Left or right", gini: "Inequality",
    gdp: "Wealth (GDP)", growth: "Growth", hdi: "Quality of life", currency: "Currencies" };
  for (const [id, name] of Object.entries(NAMES)) {
    const m = MODES.find(x => x.id === id);
    if (m) Object.defineProperty(m, "label", { configurable: true, get: () => name, set: () => {} });
  }
  window.V09_GROUPS = () => {
    const have = new Set(MODES.map(m => m.id));
    return [
      ["Personal", ["visited"]],          // v0.11.2: Your map gets its own top spot (css: .mode-panel section:first-child)
      ["World", ["plain", "political"]],
      ["Before you go", [...MODES.filter(m => m.id.startsWith("visa-p")).map(m => m.id), "unions", "risk", "vaccines"]],
      ["Safety", ["safety", "lgbt", "air", "water"]],
      ["Weather", ["weather", "sun", "climate", "physical"]],
      ["Money", ["budget", "fx", "tipping", "usdeur", "pay"]],
      ["On the ground", ["plugs", "drive", "rides", "english", "timezone"]],
      ["People & culture", ["langfamily", "religion", "friendly"]],
      ["Population", ["population", "age", "life", "urban"]],
      ["Politics", ["democracy", "corruption", "politics", "gini"]],
      ["Economy", ["gdp", "growth", "hdi", "inflation", "currency"]],
    ].map(([g, ids]) => [g, ids.filter(i => have.has(i))]);
  };

  // ---- Your map: mark US states, Chinese provinces and the UK nations as visited ---------------------------
  // Shapes: data/regions-visited.topo.json (scripts/build_visited_regions.sh, Natural Earth, public domain),
  // loaded the first time Your map is shown. Marks are kept on this device in localStorage atlas.regions.
  const vis = MODES.find(m => m.id === "visited");
  if (vis) {
    const REG_OF = { USA: "states", CHN: "provinces", GBR: "nations", DEU: "states", FRA: "regions", IND: "states" };
    const NAME_OF = { USA: "United States", CHN: "China", GBR: "United Kingdom", DEU: "Germany", FRA: "France", IND: "India" };
    const RKEY = "atlas.regions" + (window.V10?.isMalte?.() ? ".malte" : "");   // Malte mode keeps its own marks
    let marked = new Set((() => { try { return JSON.parse(store(RKEY) || "[]"); } catch { return []; } })());
    // Malte's own regions (Malte asked, 2026-12-20). Added once, so he can still untick them later.
    const MALTE_SEED = { v: "1", regions: ["GBR-ENG", "GBR-NIR", ...["BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"].map(k => "DEU-" + k)], countries: ["LAO", "GBR", "DEU"] };   // the UK and Germany too, so their marked regions show
    if (window.V10?.isMalte?.() && store("atlas.malte.seed") !== MALTE_SEED.v) {
      MALTE_SEED.regions.forEach(r => marked.add(r));
      store(RKEY, JSON.stringify([...marked]));
      (function addCountries() {
        if (!window.APP || !window.PROFILE?.visited) return setTimeout(addCountries, 200);
        const v = PROFILE.visited(), add = MALTE_SEED.countries.filter(id => !v.includes(id));
        if (add.length) PROFILE.setVisited([...v, ...add]);
        store("atlas.malte.seed", MALTE_SEED.v);
      })();
    }
    let REG = null, loading = false;
    const saveMarks = () => store(RKEY, JSON.stringify([...marked]));
    const regionsOf = cid => (REG ? REG.filter(f => f.properties.cid === cid) : []);
    // v0.11.3: regions can be switched off on the legend, and Settings picks which countries show them
    let regOn = store("atlas.regview") !== "off";
    let regCountries = (() => { try { const v = JSON.parse(store("atlas.regcountries") || "null"); return Array.isArray(v) ? new Set(v) : new Set(Object.keys(REG_OF)); } catch { return new Set(Object.keys(REG_OF)); } })();
    const allowed = cid => regOn && regCountries.has(cid) && !!REG_OF[cid];
    const anyMarked = cid => allowed(cid) && [...marked].some(r => r.startsWith(cid + "-"));
    const shown = () => window.APP?.state.mode.id === "visited";
    const LIGHT = "color-mix(in srgb, var(--red) 30%, var(--land-empty))";
    Object.defineProperty(vis, "title", { configurable: true, get: () => "Your map · where you've been", set: () => {} });
    Object.defineProperty(vis, "note", { configurable: true, get: () => "Open a country and tap “Mark as visited”. In the United States, China, the United Kingdom, Germany, France and India you can also mark states and regions on the card (pick the countries in ⋯ → Settings). Your list stays on this device.", set: () => {} });
    vis.legend = [
      { key: "yes", label: "Visited", color: "var(--red)" },
      { key: "part", label: "Visited, other regions not yet", color: LIGHT },
      { key: "no", label: "Still to explore", color: "var(--land-empty)" },
    ];
    Object.defineProperty(vis, "header", { configurable: true, get: () =>
      `<div class="seg" role="group" aria-label="Regions"><button type="button" data-regview="off" class="${regOn ? "" : "on"}" aria-pressed="${!regOn}">Countries only</button><button type="button" data-regview="on" class="${regOn ? "on" : ""}" aria-pressed="${regOn}">With regions</button></div>` });
    vis.classify = c => (c.visited ? (REG_OF[c.id] && anyMarked(c.id) ? "part" : "yes") : "no");
    vis.shade = c => vis.legend.find(l => l.key === vis.classify(c)).color;
    vis.value = c => {
      if (!c.visited) return "Still to explore";
      if (!REG_OF[c.id] || !anyMarked(c.id)) return "Visited";
      const n = [...marked].filter(r => r.startsWith(c.id + "-")).length, all = regionsOf(c.id).length;
      return `Visited · ${n}${all ? " of " + all : ""} ${REG_OF[c.id]}`;
    };
    function load() {
      if (REG || loading) return;
      loading = true;
      fetch("data/regions-visited.topo.json").then(r => r.json()).then(t => {
        REG = topojson.feature(t, t.objects[Object.keys(t.objects)[0]]).features;
        APP.redrawLayers(); if (shown()) APP.refresh();
      }).catch(() => { loading = false; });
    }
    function draw(lg, path) {
      lg.style("display", shown() && REG ? null : "none");
      if (!shown()) return;
      if (!REG) { load(); return; }
      // only countries with at least one marked region show their inner borders, and marked regions in full red
      const fs = REG.filter(f => anyMarked(f.properties.cid));
      lg.selectAll("path.vreg").data(fs, d => d.properties.rid).join("path").attr("class", "vreg")
        .classed("on", d => marked.has(d.properties.rid)).attr("d", path);
    }
    vis.hover = (ll, c) => {
      if (!c || !allowed(c.id) || !REG || !ll) return null;
      const f = regionsOf(c.id).find(x => d3.geoContains(x, ll));
      if (!f) return null;
      const on = marked.has(f.properties.rid);
      return `<strong>${esc(f.properties.rn)}</strong> <span class="tt-value">· ${esc(c.name)}</span><br><span class="tt-value">${on ? "Visited" : c.visited ? "Not this one yet" : "Still to explore"}</span>`;
    };
    // the card: one button per state / province / nation, only on Your map
    function regionBlock(c) {
      if (!shown() || !allowed(c.id)) return "";
      if (!REG) { load(); return `<div class="vreg-card"><p class="small">Loading ${REG_OF[c.id]}…</p></div>`; }
      const rs = regionsOf(c.id).slice().sort((a, b) => a.properties.rn.localeCompare(b.properties.rn));
      const n = rs.filter(f => marked.has(f.properties.rid)).length;
      return `<div class="vreg-card"><h3>Your ${REG_OF[c.id]} <span class="count">${n} of ${rs.length}</span></h3><div class="vreg-chips">` +
        rs.map(f => `<button type="button" class="vreg-chip${marked.has(f.properties.rid) ? " on" : ""}" data-rid="${f.properties.rid}" aria-pressed="${marked.has(f.properties.rid)}">${esc(f.properties.rn)}</button>`).join("") + `</div></div>`;
    }
    if (window.X2) { const a = X2.actions; X2.actions = c => regionBlock(c) + (a ? a(c) : ""); }
    document.addEventListener("click", ev => {
      const b = ev.target.closest?.(".vreg-chip");
      if (!b) return;
      const rid = b.dataset.rid, cid = rid.split("-")[0];
      marked.has(rid) ? marked.delete(rid) : marked.add(rid);
      saveMarks();
      const card = document.getElementById("card"), top = card.scrollTop;
      if (marked.has(rid) && !COUNTRIES[cid]?.visited && window.PROFILE) PROFILE.setVisited([...PROFILE.visited(), cid]);
      else APP.refresh();
      card.scrollTop = top;
      APP.redrawLayers();
    });
    document.addEventListener("click", ev => {
      const b = ev.target.closest?.("[data-regview]");
      if (!b || b.classList.contains("on")) return;
      regOn = b.dataset.regview === "on"; store("atlas.regview", regOn ? "on" : "off");
      APP.refresh(); APP.redrawLayers();
    });
    window.REGION_SETTINGS = {
      html: () => `<fieldset class="settings-regions"><legend>States and regions on Your map</legend>` +
        `<p class="small">Mark states, provinces and regions in these countries. Switch them on or off on Your map.</p><div class="sr-list">` +
        Object.keys(REG_OF).map(id => `<label><input type="checkbox" name="reg-${id}" ${regCountries.has(id) ? "checked" : ""}> ${esc(NAME_OF[id])} <span class="small">(${REG_OF[id]})</span></label>`).join("") + `</div></fieldset>`,
      bind(dlg) {
        dlg.querySelectorAll(".settings-regions input").forEach(i => i.addEventListener("change", () => {
          regCountries = new Set([...dlg.querySelectorAll(".settings-regions input:checked")].map(x => x.name.slice(4)));
          store("atlas.regcountries", JSON.stringify([...regCountries]));
          APP.refresh(); APP.redrawLayers();
        }));
      },
    };
    document.addEventListener("atlas:mode", () => { if (shown()) load(); });
    (function waitApp() { if (!window.APP?.addLayer) return setTimeout(waitApp, 150); APP.addLayer(draw); })();
  }

  // ---- Malte's map: one tap in the ⋯ menu instead of typing "malte" (v0.11.3) ---------------------------
  (function malteItem() {
    const menu = document.querySelector(".more-menu");
    if (!menu || !window.V10?.setMalte) return setTimeout(malteItem, 200);
    if (menu.querySelector("[data-malte]")) return;
    const b = document.createElement("button");
    b.type = "button"; b.dataset.malte = "1";
    b.textContent = V10.isMalte() ? "Back to your own map" : "Malte's map";
    b.onclick = () => V10.setMalte(!V10.isMalte());
    menu.querySelector(".more-slot")?.after(b);
  })();
})();
