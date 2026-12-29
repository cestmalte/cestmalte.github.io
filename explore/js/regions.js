/* v0.14.8: states, provinces and regions on ordinary maps (weather, people, wealth, homicide, life expectancy, language, religion, LGBTQ+ laws).
   Shapes: data/regions-visited.topo.json (the same as Your map). Values: data/regions-data.json (scripts/build_region_data.py, then build_region_values.py).
   A region is coloured by the map's own rules, as if it were a country with its own numbers, so legend, months and colours
   always match. To add a map: put the values in the data file and a line in FIELDS.
   One switch for all maps, localStorage atlas.regview ("off" = countries only); Settings picks the countries (atlas.regcountries).
   Loaded after season.js and before app.js; the maps are looked up by id when needed. */
window.REGIONS = (() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  // map -> what a region has instead of its country's value; null = no figure for this region
  const climate = r => ({ climate: { city: r.city, temp: r.temp, rain: r.rain } });
  const ifKnown = (v, o) => (v == null ? null : o);
  const FIELDS = {
    weather: climate, rain: climate,
    population: r => ({ population: r.pop }),
    life: r => ifKnown(r.life, { life_expectancy: r.life }),
    safety: r => ifKnown(r.hom, {}),   // homicides and PPP are read from V07 by id, see extra()
    gdp: (r, cid) => ifKnown(r.gdp, { gdp_pc_usd: r.gdp, gdp_rel: r.gdp / average[cid] }),
    langfamily: r => ifKnown(r.lang, r.lang && { main_lang: r.lang[0], lang_family: r.lang[1], lang_branch: r.lang[2] }),
    religion: r => ifKnown(r.religion, { religion: r.religion, religion_branch: null }),
    // the seven rights on this map are the same all over the USA; these two state laws are not
    lgbt: r => ifKnown(r.laws, { regKey: ["us0", "us1", "0"][(r.laws || []).reduce((a, b) => a + b, 0)], laws: r.laws }),
  };
  const LAWS = ["Anti-discrimination law (work, housing)", "Conversion therapy ban (minors)"];
  // rows the legend needs only for regions
  const ROWS = {
    lgbt: [{ key: "us1", label: "US state with one of two extra laws", color: "#a99bd6" }, { key: "us0", label: "US state with neither", color: "#dcb6cf" }],
    langfamily: [{ key: "Dravidian", label: "Dravidian", color: "#e07b39" }], religion: [{ key: "Sikhism", label: "Sikhism", color: "#8c564b" }],
  };
  const NOTE = {
    weather: "Regions: NASA POWER averages 2001–2020 for the largest city or capital (open data), with temperatures adjusted for the height of mountain cities.",
    population: "Regions: national statistics offices, 2024 to 2026.",
    life: "Regions: national statistics offices. USA 2022, China 2020, India 2020–24, Germany 2022/24, France 2025, UK 2022–24. India has no figures for its smallest states.",
    safety: "Regions: FBI 2024, NCRB 2023 (India), Eurostat 2024 (Germany, France), UK statistics offices 2021–25. China publishes none. In small regions a few cases change the rate a lot from year to year.",
    gdp: "Regions: national statistics offices, 2024 or 2025, in US$ at that year’s rate. India’s are net state product. Prices within a country differ too, but PPP uses one rate for the whole country (Hong Kong and Macao: their own, World Bank 2025).",
    langfamily: "India’s states: most spoken first language, census 2011.",
    religion: "India’s states: largest religion, census 2011.",
    lgbt: "US states: whether state law bans discrimination over sexual orientation and gender identity at work and in housing, and whether the state bans conversion therapy for minors (December 2026). States with both keep the country’s colour. Marriage and the other rights are the same in every state.",
  };
  NOTE.rain = NOTE.weather;
  let shapes = null, values = null, average = {}, loading = false, groups = null, groupKey = "";
  let on = store("atlas.regview") !== "off", picked = readPicked();
  function readPicked() { try { const v = JSON.parse(store("atlas.regcountries") || "null"); return Array.isArray(v) ? new Set(v) : null; } catch { return null; } }
  const has = m => !!FIELDS[m?.id];
  // "Vs average" on the wealth map (js/v09.js) is about regions only, so the switch doesn't count there. Regions have no past: with an older year on the slider they are left out
  const within = m => m?.id === "gdp" && !!m.within;
  const activeOn = m => has(m) && (on || within(m)) && !window.YEARS?.active(m);
  const active = () => activeOn(window.APP?.state.mode);
  const allowed = cid => !picked || picked.has(cid);

  function load() {
    if (shapes || loading) return;
    loading = true;
    Promise.all(["data/regions-visited.topo.json", "data/regions-data.json"].map(u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); }))).then(([t, d]) => {
      const key = Object.keys(t.objects)[0], full = topojson.feature(t, t.objects[key]).features;
      const pre = topojson.presimplify(t), lite = topojson.feature(topojson.simplify(pre, topojson.quantile(pre, .8)), pre.objects[key]).features;
      values = d.regions; average = d.meta.gdpAverage;
      shapes = full.map((f, i) => ({ f, lite: lite[i], rid: f.properties.rid, cid: f.properties.cid, name: f.properties.rn, box: d3.geoBounds(f) })).filter(s => values[s.rid]);
      if (active()) { APP.refresh(); APP.redrawLayers(); }
    }).catch(() => { loading = false; });   // offline: the map simply stays without regions
  }
  // the region as the map's own code expects a country; null without a figure
  function asCountry(s, m) {
    const r = values[s.rid], own = FIELDS[m.id](r, s.cid);
    if (!own) return null;
    extra(s, r);
    return { ...COUNTRIES[s.cid], id: s.rid, ...own };
  }
  // homicides and PPP live in V07; not enumerable, so nothing that goes through all countries meets a region there
  function extra(s, r) {
    const v = window.V07, c = v?.[s.cid];
    if (!c || v[s.rid]) return;
    const us = COUNTRIES[s.cid].gdp_pc_usd;
    Object.defineProperty(v, s.rid, { value: { homicide: r.hom, homicide_y: HOM_YEAR[s.cid], gdpppp: OWN_PPP[s.rid] ?? (r.gdp && us && c.gdpppp ? Math.round(r.gdp * c.gdpppp / us) : null) } });
  }
  // prices in Hong Kong and Macao have nothing to do with those in China. World Bank, NY.GDP.PCAP.PP.CD, 2025
  const OWN_PPP = { "CHN-HK": 80523, "CHN-MO": 135848 };
  const HOM_YEAR = { USA: 2024, IND: 2023, DEU: 2024, FRA: 2024, GBR: 2024 };
  const keyOf = (m, x) => x.regKey ?? m.classify(x) ?? null;
  // a region without a figure is grey if others in its country have one, instead of borrowing the country's colour
  const known = m => new Set(shapes.filter(s => FIELDS[m.id](values[s.rid], s.cid)).map(s => s.cid));

  // One path per colour, not one per region: on phones every extra element in the map costs speed (it is drawn three times)
  function draw(lg, path, moving) {
    const show = active();
    lg.style("display", show && shapes ? null : "none");
    if (!show) return;
    if (!shapes) return load();
    const m = APP.state.mode, key = [m.id, m.title, window.MONTH, store("atlas.sub." + m.id), picked && [...picked].join(), !!window.V07].join("|");
    if (key !== groupKey) {
      groupKey = key;
      const some = known(m), by = new Map();
      for (const s of shapes) {
        if (!allowed(s.cid) || !COUNTRIES[s.cid] || !some.has(s.cid)) continue;
        const x = asCountry(s, m), k = x && keyOf(m, x);
        if (!by.has(k)) by.set(k, { k, x, l: [] });
        by.get(k).l.push(s);
      }
      groups = [...by.values()].map(({ k, x, l }) => ({ k, x, full: { type: "FeatureCollection", features: l.map(s => s.f) }, lite: { type: "FeatureCollection", features: l.map(s => s.lite) } }));
    }
    const hl = APP.state.highlight;
    lg.selectAll("path.regv").data(groups, d => d.k).join("path").attr("class", "regv")
      .style("fill", d => (d.k == null ? "var(--nodata-grey)" : (d.x.regKey == null && m.shade?.(d.x)) || m.legend.find(l => l.key === d.k)?.color || "var(--cat-other)"))
      .classed("dimmed", d => hl != null && d.k !== hl && !(d.k != null && m.matches?.(d.x, hl)))
      .attr("d", d => path(moving ? d.lite : d.full));
  }
  const inBox = (b, [x, y]) => y >= b[0][1] - .1 && y <= b[1][1] + .1 && (b[0][0] <= b[1][0] ? x >= b[0][0] - .1 && x <= b[1][0] + .1 : x >= b[0][0] - .1 || x <= b[1][0] + .1);
  const at = (ll, cid) => (shapes && ll && allowed(cid) ? shapes.find(s => s.cid === cid && inBox(s.box, ll) && d3.geoContains(s.f, ll)) : null);

  // v0.22.3: territories that are also a region (Hong Kong, Réunion ...) show the region's figure on their card, like on the map
  const shapeOfPart = (part, cid) => (part && shapes && allowed(cid) && window.TERR?.REGION[part] && shapes.find(s => s.rid === TERR.REGION[part])) || null;
  function ofPart(part, cid, m) {
    const s = activeOn(m) ? shapeOfPart(part, cid) : null;
    if (!s || !known(m).has(cid)) return null;
    const x = asCountry(s, m);
    return x ? { text: m.value(x) ?? "No data", color: APP.colorOf(m, x) || "var(--nodata-grey)" } : { text: "No figure for this territory", color: "var(--nodata-grey)" };
  }

  function hook(m) {
    const was = m.hover;
    m.hover = (ll, c, part) => {
      const s = active() && c ? shapeOfPart(part, c.id) || at(ll, c.id) : null;
      if (!s) return was ? was(ll, c, part) : null;
      const x = asCountry(s, m), head = `<strong>${Card.esc(s.name)}</strong> <span class="tt-value">· ${Card.esc(c.name)}</span><br>`;
      if (!x) return known(m).has(s.cid) ? `${head}<span class="tt-value">No figure for this region</span>` : was ? was(ll, c, part) : null;
      if (x.laws) return head + LAWS.map((t, i) => `<span class="tt-value">${x.laws[i] ? "✓" : "✗"} ${t}</span>`).join("<br>");
      return `${head}<span class="tt-value">${Card.esc(m.value(x) ?? "No data")}</span>${m.tip?.(x) || ""}`;
    };
    // js/years.js and js/v09.js set the note again later, so pass that on
    const d = Object.getOwnPropertyDescriptor(m, "note");
    let note = d?.value;
    Object.defineProperty(m, "note", { configurable: true, get: () => [d?.get ? d.get.call(m) : note, activeOn(m) ? NOTE[m.id] : ""].filter(Boolean).join(" "), set: v => { if (d?.set) d.set.call(m, v); else note = v; } });
    if (m.id === "lgbt") { const legend = m.legend; Object.defineProperty(m, "legend", { configurable: true, get: () => [...legend, ...rows(m)] }); }
  }
  // extra legend rows, without a count because the counts are countries. Religion and language ask for them in js/v11.js
  const rows = m => (shapes && activeOn(m) ? (ROWS[m.id] || []).map(r => ({ ...r, keep: true })) : []);

  const linkHtml = m => ((has(m) && !within(m) && !window.YEARS?.active(m)) || m.id === "visited" ? `<button type="button" class="reg-link" data-regview aria-pressed="${on}">${PANEL.ICON.regions}${on ? "Hide regions" : "Show regions"}</button>` : "");
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.("[data-regview]")) return;
    on = !on; store("atlas.regview", on ? "on" : "off");
    document.dispatchEvent(new Event("atlas:regview"));
    APP.refresh(); APP.redrawLayers();
    document.querySelector("[data-regview]")?.focus({ preventScroll: true });   // the legend was drawn again
  });
  document.addEventListener("atlas:regcountries", () => { picked = readPicked(); });
  (function start() {
    if (!window.APP?.addLayer) return setTimeout(start, 100);
    Object.keys(FIELDS).map(id => APP.modeById(id)).filter(Boolean).forEach(hook);
    APP.addLayer(draw);
    if (active()) APP.refresh();
  })();
  return { linkHtml, has, at, rows, ofPart };
})();
