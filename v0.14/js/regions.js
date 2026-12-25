/* v0.14.8: states, provinces and regions on ordinary maps (temperature, rain, best time, air).
   Shapes: data/regions-visited.topo.json (the same as Your map). Values: data/regions-data.json (scripts/build_region_data.py).
   A region is coloured by the map's own rules, as if it were a country with its own numbers, so legend, months and colours
   always match. To add a map: put the values in the data file and a line in FIELDS.
   One switch for all maps, localStorage atlas.regview ("off" = countries only); Settings picks the countries (atlas.regcountries).
   Loaded after season.js and before app.js; the maps are looked up by id when needed. */
window.REGIONS = (() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  const climate = r => ({ climate: { city: r.city, temp: r.temp, rain: r.rain } });
  const AIR = r => ({ pm25: r.pm25 });
  const FIELDS = { weather: climate, rain: climate, season: climate, air: AIR };
  const NOTE = {
    climate: "Regions: NASA POWER averages 2001–2020 for the largest city or capital (open data), with temperatures adjusted for the height of mountain cities.",
    air: "Regions: fine dust in their towns and cities in 2022, SatPM V6 (CC BY 4.0). The countries come from another source, so the two can differ a little.",
  };
  let shapes = null, values = null, loading = false, groups = null, groupKey = "";
  let on = store("atlas.regview") !== "off", picked = readPicked();
  function readPicked() { try { const v = JSON.parse(store("atlas.regcountries") || "null"); return Array.isArray(v) ? new Set(v) : null; } catch { return null; } }
  const has = m => !!FIELDS[m?.id];
  const active = () => on && has(window.APP?.state.mode);
  const allowed = cid => !picked || picked.has(cid);

  function load() {
    if (shapes || loading) return;
    loading = true;
    Promise.all(["data/regions-visited.topo.json", "data/regions-data.json"].map(u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); }))).then(([t, d]) => {
      const key = Object.keys(t.objects)[0], full = topojson.feature(t, t.objects[key]).features;
      const pre = topojson.presimplify(t), lite = topojson.feature(topojson.simplify(pre, topojson.quantile(pre, .8)), pre.objects[key]).features;
      values = d.regions;
      shapes = full.map((f, i) => ({ f, lite: lite[i], rid: f.properties.rid, cid: f.properties.cid, name: f.properties.rn, box: d3.geoBounds(f) })).filter(s => values[s.rid]);
      if (active()) { APP.refresh(); APP.redrawLayers(); }
    }).catch(() => { loading = false; });   // offline: the map simply stays without regions
  }
  // the region as the map's own code expects a country
  const asCountry = (s, m) => ({ ...COUNTRIES[s.cid], id: s.rid, ...FIELDS[m.id](values[s.rid]) });

  // One path per colour, not one per region: on phones every extra element in the map costs speed (it is drawn three times)
  function draw(lg, path, moving) {
    const show = active();
    lg.style("display", show && shapes ? null : "none");
    if (!show) return;
    if (!shapes) return load();
    const m = APP.state.mode, key = [m.id, window.MONTH, picked && [...picked].join()].join("|");
    if (key !== groupKey) {
      groupKey = key;
      const by = d3.group(shapes.filter(s => allowed(s.cid) && COUNTRIES[s.cid]), s => m.classify(asCountry(s, m)) ?? null);
      by.delete(null);
      groups = [...by].map(([k, l]) => ({ k, full: { type: "FeatureCollection", features: l.map(s => s.f) }, lite: { type: "FeatureCollection", features: l.map(s => s.lite) } }));
    }
    const hl = APP.state.highlight;
    lg.selectAll("path.regv").data(groups, d => d.k).join("path").attr("class", "regv")
      .style("fill", d => m.legend.find(l => l.key === d.k)?.color).classed("dimmed", d => hl != null && d.k !== hl)
      .attr("d", d => path(moving ? d.lite : d.full));
  }
  const inBox = (b, [x, y]) => y >= b[0][1] - .1 && y <= b[1][1] + .1 && (b[0][0] <= b[1][0] ? x >= b[0][0] - .1 && x <= b[1][0] + .1 : x >= b[0][0] - .1 || x <= b[1][0] + .1);
  const at = (ll, cid) => (shapes && ll && allowed(cid) ? shapes.find(s => s.cid === cid && inBox(s.box, ll) && d3.geoContains(s.f, ll)) : null);

  function hook(m) {
    const was = m.hover;
    m.hover = (ll, c) => {
      const s = active() && c ? at(ll, c.id) : null;
      if (!s) return was ? was(ll, c) : null;
      const x = asCountry(s, m);
      return `<strong>${Card.esc(s.name)}</strong> <span class="tt-value">· ${Card.esc(c.name)}</span><br><span class="tt-value">${Card.esc(m.value(x) ?? "No data")}</span>${m.tip?.(x) || ""}`;
    };
    const d = Object.getOwnPropertyDescriptor(m, "note"), extra = NOTE[m.id === "air" ? "air" : "climate"];
    let note = d?.get ? null : d?.value;
    Object.defineProperty(m, "note", { configurable: true, get: () => [d?.get ? d.get.call(m) : note, extra].filter(Boolean).join(" "), set: v => { note = v; } });
  }

  const linkHtml = m => (has(m) || m.id === "visited" ? `<button type="button" class="reg-link" data-regview aria-pressed="${on}">${on ? "Hide regions" : "Show regions"}</button>` : "");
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
  return { linkHtml, has, at };
})();
