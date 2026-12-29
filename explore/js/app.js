/* World map: drawing, zoom, hover, selection, legend. Data-agnostic:
   everything country-specific comes from data/*.json and js/modes.js. */
(async function () {
  const BASE = "";   // v0.10: core data lives in data/core/ (own copy, see scripts/copy_core_data.py)
  const [topo, entities, visited, countryData, WONDERS, FRESH_FX, regionShapes] = await Promise.all([
    d3.json("data/world.topo.json"),   // Explore 2: own borders (Crimea in Ukraine, disputed areas marked)
    d3.json(BASE + "data/core/entities.json"),
    window.PROFILE ? PROFILE.visited() : d3.json(BASE + "data/core/visited.json"),
    d3.json(BASE + "data/core/countries.json").catch(() => ({})),
    d3.json(BASE + "data/core/wonders.json").catch(() => []),
    d3.json("data/fx.json").catch(() => null),
    // Explore 2: regions where the UK FCDO advises against travel (shown on the travel-warnings map)
    d3.json("data/regions.topo.json").then(t => topojson.feature(t, t.objects[Object.keys(t.objects)[0]]).features).catch(() => []),
  ]);

  const shapes = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;
  attachLite(topo, shapes);
  // v0.14: the visitor decides which non-UN states count as countries (js/territories.js, Settings)
  await window.TERR?.recognise(entities, (countryData.countries ||= {}), shapes);

  // ---- data model -------------------------------------------------------
  const visitedSet = new Set(visited);
  const COUNTRIES = {};
  for (const e of entities) {
    COUNTRIES[e.id] = { ...e, ...(countryData.countries?.[e.id] || {}), visited: visitedSet.has(e.id) };
  }
  window.COUNTRIES = COUNTRIES;
  // v0.10: time differences for today's date. Between the end of March and the end of October most of the
  // northern hemisphere is on summer time, so the July offsets apply (the code reads utc_jan as "the offset now").
  const now = new Date(), md = (now.getMonth() + 1) * 100 + now.getDate();
  window.TZ_SUMMER = md >= 329 && md <= 1025;
  window.TZ_SEASON = TZ_SUMMER ? "summer time" : "winter time";
  if (TZ_SUMMER) for (const c of Object.values(COUNTRIES)) if (c.utc_jul != null) { c.utc_winter = c.utc_jan; c.utc_jan = c.utc_jul; c.utc_jul = c.utc_winter; }
  // v0.10: one exchange rate everywhere. The country data has a snapshot from 7 Dec; data/fx.json is refreshed
  // every few days (the converter already used it), so the rate row, the "favourable?" verdict and budgets use it too.
  window.FX_DATE = null;
  if (FRESH_FX?.rates) {
    window.FX_DATE = FRESH_FX.date;
    for (const c of Object.values(COUNTRIES)) {
      const f = c.fx, r = f && FRESH_FX.rates[f.code];
      if (!f || !r || f.status === "euro" || f.code === "EUR") continue;
      if (c.budget_local && c.budget_local.code === f.code && c.budget_eur != null) c.budget_local = { ...c.budget_local, amount: Math.round(c.budget_eur * r) };
      c.fx = { ...f, rate: r, change: f.avg ? r / f.avg - 1 : f.change };
    }
  }
  // public version (/explore): the visitor's passports, home country and wonders
  if (window.PROFILE) await PROFILE.apply(COUNTRIES, WONDERS, BASE);
  window.DATA_META = countryData.meta || null;
  // yearly series for trend charts; loaded in the background so the map shows at once
  d3.json(BASE + "data/core/history.json").then(h => {
    window.HISTORY = h;
    renderCard();
  }).catch(() => {});

  // v0.9.2: the globe was slow because every frame of spinning, dragging or zooming re-drew every border
  // in full detail (about 275 kB of SVG per frame). Each shape now also gets two lighter copies with fewer
  // points (shape.lite[0] ~6% of the points, shape.lite[1] ~25%); the globe uses them while it moves
  // and swaps back to full detail as soon as it stops (see redraw()).
  // v0.16: islands and lakes that shrink to a point or a line when simplified are left out (a country made only of such
  // islands keeps its full shape). There were hundreds of them, invisible, and iPhones drew them wrongly: for a moment
  // the whole screen filled with one country's colour while the map moved.
  function hasArea(r) {
    let a = 0;
    for (let i = 1; i < r.length; i++) a += (r[i - 1][0] - r[0][0]) * (r[i][1] - r[0][1]) - (r[i][0] - r[0][0]) * (r[i - 1][1] - r[0][1]);
    return Math.abs(a) > 1e-6;
  }
  function solid(f) {
    const g = f.geometry, many = g?.type === "MultiPolygon";
    if (!many && g?.type !== "Polygon") return f;
    const polys = (many ? g.coordinates : [g.coordinates]).filter(p => hasArea(p[0])).map(p => p.filter(hasArea));
    return polys.length ? { ...f, geometry: { type: "MultiPolygon", coordinates: polys } } : null;
  }
  function attachLite(t, features) {
    if (!topojson.presimplify) return;   // simplify library missing: always full detail
    const key = Object.keys(t.objects)[0];
    const pre = topojson.presimplify(t);
    for (const q of [0.06, 0.25]) {
      const lite = topojson.feature(topojson.simplify(pre, topojson.quantile(pre, q)), pre.objects[key]).features;
      features.forEach((f, i) => { (f.lite ||= []).push(solid(lite[i]) || f); });
    }
    // v0.14.1: Antarctica always keeps its full shape. Simplified it loses its edge along the South Pole, and Mercator then
    // draws it as everything except Antarctica: the whole world disappeared under it while the map moved.
    features.forEach(f => { if (f.properties.part === "ATA") delete f.lite; });
  }

  // ---- elements ---------------------------------------------------------
  const svg = d3.select("#map");
  const tooltip = document.getElementById("tooltip");
  const cardEl = document.getElementById("card");
  const legendEl = document.getElementById("legend");
  const modeSelect = document.getElementById("mode");
  const visitedToggle = document.getElementById("visited-toggle");
  const search = document.getElementById("search");

  const state = { mode: MODES[0], selected: null, part: null, highlight: null, showVisited: false, k: 1, gk: 1 };

  // v0.14: a territory (state.part, e.g. Greenland) has its own small card; its country is state.selected
  function renderCard() {
    if (state.part) delete cardEl.dataset.id;
    if (state.part === NULLISLAND.PART) NULLISLAND.card(cardEl);   // v0.16: easter egg (js/nullisland.js)
    else if (state.part) TERR.card(cardEl, state.part);
    else if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
  }

  // ---- projection & layers ---------------------------------------------
  const defs = svg.append("defs");
  defs.append("pattern").attr("id", "hatch-visited").attr("patternUnits", "userSpaceOnUse")
    .attr("width", 5).attr("height", 5).attr("patternTransform", "rotate(45)")
    .append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 5)
    .attr("stroke", "var(--ink)").attr("stroke-width", 1.2).attr("stroke-opacity", .35);
  const nd = defs.append("pattern").attr("id", "hatch-nodata").attr("patternUnits", "userSpaceOnUse")
    .attr("width", 4).attr("height", 4).attr("patternTransform", "rotate(45)");
  nd.append("rect").attr("width", 4).attr("height", 4).attr("fill", "var(--panel)");
  nd.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 4)
    .attr("stroke", "var(--hatch)").attr("stroke-width", 1.1);

  // v0.10: zg carries the pan/zoom transform; g (#world) holds every layer. On the flat map two <use>
  // copies of #world sit left and right of it, so the map never ends when you pan sideways (like Google Maps).
  const zg = svg.append("g");
  const g = zg.append("g").attr("id", "world");
  const copies = zg.selectAll("use").data([-1, 1]).join("use").attr("href", "#world").attr("class", "world-copy");
  let worldX0 = 0, worldW = 0, worldY0 = 0, worldY1 = 0, landY0 = 0, landY1 = 0;   // flat map extent in map units (set in layout)
  // Explore 2: flat map (Equal Earth) or a spinning globe (orthographic); see setGlobe()
  // v0.14: the flat map comes in two projections: Mercator (north is always straight up, shapes keep their form, fills an
  // upright phone screen) and Equal Earth (countries keep their true size). atlas.proj: "auto" (Mercator on phones), "mercator", "equal".
  const PROJ = { mercator: d3.geoMercator(), equal: d3.geoEqualEarth() };
  const MERC_MAX = 84 * Math.PI / 180;
  let forceProj = null;   // "True size" (js/truesize.js) needs Mercator for a while
  const projKind = () => { const v = forceProj || lsGet("atlas.proj"); return v === "mercator" || v === "equal" ? v : PHONE || matchMedia("(max-width: 760px)").matches ? "mercator" : "equal"; };
  let flatProj = PROJ.equal, flatKind = "equal";   // set in fitFlat
  const globeProj = d3.geoOrthographic().clipAngle(90).rotate([-20, -15]);
  // v0.7: every visit opens on the spinning globe; the first country click morphs it into the flat map.
  // Only someone who picks the globe with the button keeps it (stored as "globe").
  const VIEW_PREF = (() => { try { return localStorage.getItem("atlas.view"); } catch { return null; } })();
  // v0.10.1: phones and computers move the map differently.
  // Computers always draw borders in full detail, also while moving (the lighter shapes and the switched-off
  // blur made v0.10 look jumpy on a fast Mac). Phones keep those speed-ups and show only the flat map, like
  // Google Maps on the phone. Hidden option: type "globe" in the search box (or open ?globe) to get the globe
  // on a phone anyway; type it again to switch it off. ?phone / ?desktop force either behaviour for testing.
  const QS = new URLSearchParams(location.search);
  const PHONE = QS.has("phone") || (!QS.has("desktop") &&
    matchMedia("(pointer: coarse) and (hover: none)").matches && Math.min(screen.width, screen.height) < 600);
  const LITE = PHONE;   // lighter shapes + no blur while moving
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  if (QS.has("globe")) try { localStorage.setItem("atlas.phoneglobe", "1"); } catch { /* private mode */ }
  let GLOBE_OK = !PHONE || QS.has("globe") || lsGet("atlas.phoneglobe") === "1";
  let GLOBE = GLOBE_OK;
  let introPending = GLOBE && VIEW_PREF !== "globe";
  let projection = GLOBE ? globeProj : flatProj;
  const path = d3.geoPath(projection).digits(GLOBE ? 1 : 3);
  let globeMid = null;   // v0.16: where the middle of the globe sits while a country card covers part of the map (null = middle of the map)
  let globeBase = 1;   // orthographic scale that fits the screen
  const sphere = g.append("path").datum({ type: "Sphere" }).attr("class", "sphere");
  const graticule = g.append("path").datum(d3.geoGraticule10()).attr("class", "graticule");
  const zoneLayer = g.append("g").attr("class", "tz-zones").style("pointer-events", "none").style("display", "none");
  // v0.7: real time zones inside countries that span several (timezone-boundary-builder, ODbL)
  // v0.13: loaded after the map shows (loadZones, below) instead of before it; until then the Time difference map
  // shows each country in its capital's time
  let zoneShapes = [], ZONED = new Set();
  // v0.9: under the zone pieces, the whole country in its capital's colour, so no gap shows where a piece was dropped
  const zoneBaseG = zoneLayer.append("g"), zoneG = zoneLayer.append("g");
  let zoneBasePaths = zoneBaseG.selectAll("path"), zonePaths = zoneG.selectAll("path");
  async function loadZones() {
    try {
      const t = await d3.json("data/tz.topo.json"), f = topojson.feature(t, t.objects.zones).features;
      if (LITE) attachLite(t, f);
      if (window.TZ_SUMMER) f.forEach(d => { const j = d.properties.jan; d.properties.jan = d.properties.jul; d.properties.jul = j; });
      zoneShapes = f; ZONED = new Set(f.map(d => d.properties.id));
      zoneBasePaths = zoneBaseG.selectAll("path").data(shapes.filter(d => d.properties.id && ZONED.has(d.properties.id))).join("path").attr("d", path);
      zonePaths = zoneG.selectAll("path").data(f).join("path").attr("d", path);
      paint();
      document.dispatchEvent(new CustomEvent("atlas:zones"));
    } catch { /* offline on the first visit: the map works without the split countries */ }
  }
  const countryLayer = g.append("g");
  const hatchLayer = g.append("g").attr("class", "visited-hatch");
  for (const [lv, col] of [[4, "#a8261c"], [3, "#d0661c"]]) {
    const pt = defs.append("pattern").attr("id", `hatch-r${lv}`).attr("patternUnits", "userSpaceOnUse")
      .attr("width", 5).attr("height", 5).attr("patternTransform", "rotate(45)");
    pt.append("rect").attr("width", 5).attr("height", 5).attr("fill", col).attr("fill-opacity", .35);
    pt.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 5).attr("stroke", col).attr("stroke-width", 2.2);
  }
  const regionLayer = g.append("g").attr("class", "risk-regions").style("pointer-events", "none");
  const regionPaths = regionLayer.selectAll("path").data(regionShapes).join("path")
    .attr("fill", d => `url(#hatch-r${d.properties.lv})`).attr("stroke", d => d.properties.lv === 4 ? "#a8261c" : "#d0661c").attr("stroke-width", .6)
    .attr("vector-effect", "non-scaling-stroke");
  // v0.10: layers added by other scripts (APP.addLayer), e.g. rivers and mountains on the Physical map
  const extraAnchor = g.append("g").attr("class", "extra-layers").style("pointer-events", "none");
  // v0.14.14: the outline of the country under the pointer, above all countries and regions. Drawn on the country itself, the
  // neighbours that come later covered half of the line, so it was thick on some sides and thin on others.
  const hoverLayer = g.append("g").style("pointer-events", "none");
  let hoverPaths = hoverLayer.selectAll("path"), hoverId = null;
  const extraLayers = [];
  const dotLayer = g.append("g");
  const wonderLayer = g.append("g").attr("class", "wonders").style("display", "none");
  // v0.9.1: Easter Island is too small for the map shapes, so a little dot marks it once you zoom in (click it: moai easter egg)
  const RAPA_NUI = [-109.35, -27.12];
  const islandDot = g.append("circle").attr("class", "rapa-nui").attr("r", 3);
  islandDot.append("title").text("Rapa Nui (Easter Island)");

  const countryPaths = countryLayer.selectAll("path").data(shapes).join("path")
    .attr("class", d => "country" + (d.properties.id ? " clickable" : " inactive") + (d.properties.disputed ? " disputed" : ""))
    .attr("data-id", d => d.properties.id);
  const drawCountries = p => { countryPaths.attr("d", p); hoverPaths.attr("d", p); };

  let hatchPaths;
  function drawHatch() {
    hatchPaths = hatchLayer.selectAll("path")
      .data(shapes.filter(d => d.properties.id && (window.TERR?.separate && partOf(d) ? TERR.been(partOf(d)) : COUNTRIES[d.properties.id].visited))).join("path")
      .attr("fill", "url(#hatch-visited)").attr("d", path);
  }
  drawHatch();

  function fitFlat() {
    const { width, height } = svg.node().getBoundingClientRect();
    const land = { type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") };
    const old = flatProj;
    flatKind = projKind(); flatProj = PROJ[flatKind];
    if (projection === old && old !== flatProj) { projection = flatProj; path.projection(projection); }
    if (flatKind === "mercator" && height > width) {   // as high as the screen, from northern Greenland to Cape Horn
      const y0 = d3.geoMercatorRaw(0, 83.6 * Math.PI / 180)[1], y1 = d3.geoMercatorRaw(0, -56 * Math.PI / 180)[1], s = Math.max(height / (y0 - y1), width / (2 * Math.PI));
      flatProj.rotate([0, 0, 0]).scale(s).translate([width / 2, height / 2 + (y0 + y1) / 2 * s]);
      return;
    }
    const vw = height > width ? Math.min(height * 1.9, width * 2.6) : width;
    flatProj.rotate([0, 0, 0]).fitExtent([[(width - vw) / 2 + 16, 16], [(width + vw) / 2 - 16, height - 16]], land);
  }
  function layout() {
    const { width, height } = svg.node().getBoundingClientRect();
    if (GLOBE) {
      globeBase = Math.min(width, height) / 2 - 18;
      // v0.9.2: also cut shapes at the screen edge, so a zoomed-in globe doesn't draw the hidden rest
      globeProj.scale(globeBase * state.gk).translate(globeMid || [width / 2, height / 2]).clipExtent([[-2, -2], [width + 2, height + 2]]);
    } else fitFlat();
    sphere.attr("d", path);
    if (!GLOBE) {
      const [[x0, y0], [x1, y1]] = path.bounds({ type: "Sphere" });
      worldX0 = x0; worldW = x1 - x0; worldY0 = y0; worldY1 = y1;
      // v0.10.1: up and down the map stops at the land (northern islands to the Southern Ocean), like Google Maps
      const lb = path.bounds({ type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") });
      landY0 = lb[0][1] - 16; landY1 = lb[1][1] + 16;
    }
    copies.attr("x", d => d * worldW).style("display", GLOBE ? "none" : null);
    extraLayers.forEach(l => l.draw(path, false));
    graticule.attr("d", path);
    cacheFlatPaths();
    drawCountries(fullD);
    hatchPaths.attr("d", fullD);
    regionPaths.attr("d", path);
    zonePaths.attr("d", path); zoneBasePaths.attr("d", path);
    buildDots();
    placeWonders();
  }

  // globe: redraw every shape after a rotation or zoom (no SVG transform involved).
  // v0.9.2: while moving, draw the lighter shapes (more detail the further you zoom in), and
  // draw full detail once nothing has moved for a moment. Hidden layers are skipped.
  const litePath = lv => (lv ? d => path(d.lite?.[lv - 1] || d) : path);
  const hatchOn = () => state.showVisited && state.mode.showVisitedToggle !== false;
  let settleTimer = 0;
  // v0.10.1: shapes entirely on the far side of the globe are skipped instead of projected and clipped away.
  // Each shape gets a cap (centre + radius in radians) that holds all its points, worked out once.
  function capOf(d) {
    if (d._cap) return d._cap;
    const c = d3.geoCentroid(d);
    let r = 0;
    const walk = a => { if (typeof a[0] === "number") { const x = d3.geoDistance(c, a); if (x > r) r = x; } else a.forEach(walk); };
    if (d.geometry) walk(d.geometry.coordinates);
    return (d._cap = [c, Number.isFinite(r) && Number.isFinite(c[0]) ? r : Math.PI]);
  }
  function cullPath(p) {
    if (!GLOBE) return p;
    const r = globeProj.rotate(), centre = [-r[0], -r[1]];
    return d => { const [c, rad] = capOf(d); return d3.geoDistance(c, centre) - rad > Math.PI / 2 + 0.01 ? null : p(d); };
  }
  function redraw(moving = true) {
    if (!LITE) moving = false;   // v0.10.1: computers draw full detail on every frame (no switch when it stops)
    const p = cullPath(litePath(moving ? (state.gk < 3 ? 1 : state.gk < 8 ? 2 : 0) : 0));
    sphere.attr("d", path); graticule.attr("d", path); drawCountries(p);
    if (hatchOn()) hatchPaths.attr("d", p);
    if (state.mode.id === "risk") regionPaths.attr("d", path);
    if (state.mode.id === "timezone") { zonePaths.attr("d", p); zoneBasePaths.attr("d", p); }
    extraLayers.forEach(l => l.draw(path, moving && !spin));
    clearTimeout(settleTimer);
    if (moving && !spin) document.body.classList.add("map-moving");
    if (moving) settleTimer = setTimeout(() => { document.body.classList.remove("map-moving"); if (GLOBE && !spin && !morphing) redraw(false); }, 150);
    if (dots) dots.each(d => { d.xy = projection(d.c); }).attr("cx", d => d.xy[0]).attr("cy", d => d.xy[1]);
    WONDERS.forEach(w => { w.xy = projection([w.lon, w.lat]); });
    sizeDots();
  }
  const onFront = lonlat => !GLOBE || d3.geoDistance(lonlat, [-globeProj.rotate()[0], -globeProj.rotate()[1]]) < Math.PI / 2 - 0.05;

  // Tiny countries get a clickable dot (DESIGN.md §5)
  let dots;
  function buildDots() {
    // on the globe, measure on the sphere (shapes on the far side have no screen area)
    const areaOf = GLOBE ? s => d3.geoArea(s) * globeBase * globeBase * state.gk * state.gk : s => path.area(s);
    const areaById = d3.rollup(shapes.filter(d => d.properties.id), v => d3.sum(v, areaOf), d => d.properties.id);
    const mainShape = new Map(shapes.filter(d => d.properties.id && d.properties.part === d.properties.id).map(d => [d.properties.id, d]));
    const tiny = [...areaById].filter(([id, a]) => a < 25 && mainShape.has(id)).map(([id]) => {
      const f = mainShape.get(id);
      // centroid of the largest polygon, so island groups get a sensible spot
      let geom = f.geometry;
      if (geom.type === "MultiPolygon") {
        const best = d3.greatest(geom.coordinates, c => d3.geoArea({ type: "Polygon", coordinates: c }));
        geom = { type: "Polygon", coordinates: best };
      }
      const c = d3.geoCentroid(geom);
      return { id, c, area: areaById.get(id) / (GLOBE ? state.gk * state.gk : 1), xy: projection(c) };
    });
    // v0.14: small territories too (Aruba, Bermuda, Gibraltar ...), once you are close enough for them not to clutter the map
    if (window.TERR) {
      for (const f of shapes) {
        const { id, part } = f.properties;
        if (!id || part === id || !TERR.has(part) || areaOf(f) >= 25) continue;
        const polys = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
        const c = d3.geoCentroid({ type: "Polygon", coordinates: d3.greatest(polys, x => d3.geoArea({ type: "Polygon", coordinates: x })) });
        tiny.push({ id, part, c, area: areaOf(f) / (GLOBE ? state.gk * state.gk : 1), xy: projection(c) });
      }
      for (const p of TERR.points()) if (COUNTRIES[p.id]) tiny.push({ ...p, area: 0, xy: projection(p.c) });
    }
    dots = dotLayer.selectAll("circle").data(tiny, d => d.part || d.id).join("circle")
      .attr("class", d => "dot" + (d.part ? " dot-part" : "")).attr("data-id", d => d.id)
      .attr("cx", d => d.xy[0]).attr("cy", d => d.xy[1]);
    sizeDots();
    bindEvents(dots);
    paint();
  }
  // v0.9: one rule for showing a dot. Before, zooming or turning the globe brought back every dot,
  // including ones outside the highlighted legend row, so they looked highlighted.
  function dotShown(d) {
    const z = GLOBE ? state.gk : state.k;
    if (d.area * z * z > 60 || !onFront(d.c)) return false;
    if (d.part ? d.part === state.part : d.id === state.selected && !state.part) return true;
    const own = ownMark(d);
    if (d.part && z < 3 && own !== "yes" && !(own && own === state.highlight)) return false;   // a territory you ticked or whose row is picked in the legend shows from afar
    if (own) return !dimmedAt(d);
    const c = COUNTRIES[d.id];
    return state.mode.classify(c) != null && !isDimmed(c);
  }
  // dots shrink with zoom and disappear once the real shape is big enough to click
  function sizeDots() {
    const z = GLOBE ? state.gk : state.k, inv = GLOBE ? 1 : 1 / state.k;
    if (dots) dots.attr("r", d => (d.part ? 3 : 3.5) * inv).style("display", d => (dotShown(d) ? null : "none"));
    const ip = projection(RAPA_NUI);
    islandDot.attr("cx", ip ? ip[0] : -99).attr("cy", ip ? ip[1] : -99).attr("r", 3 * inv)
      .style("display", ip && z >= 3 && onFront(RAPA_NUI) ? null : "none");
    if (stars) stars.attr("transform", d => `translate(${d.xy}) scale(${inv})`).style("display", d => onFront([d.lon, d.lat]) ? null : "none");
    window.NULLISLAND?.frame();
  }

  // ---- easter egg: the New Seven Wonders (press 7) ------------------------
  let stars;
  const starPath = d3.symbol(d3.symbolStar, 170)();
  function placeWonders() {
    WONDERS.forEach(w => { w.xy = projection([w.lon, w.lat]); });
    stars = wonderLayer.selectAll("path").data(WONDERS).join("path")
      .attr("class", d => "wonder" + (d.visited ? " seen" : "")).attr("d", starPath)
      .on("mousemove", (ev, d) => {
        ev.stopPropagation();
        tooltip.innerHTML = `<strong>${Card.esc(d.name)}</strong> <span class="tt-value">(${Card.esc(COUNTRIES[d.country].name)})</span><br>` +
          `<span class="tt-value">${d.visited ? "✓ Been there" : "Still to explore"}</span>`;
        tooltip.hidden = false; byMouse(ev);
        setHover(null);
      })
      .on("mouseleave", () => { tooltip.hidden = true; })
      .on("click", (ev, d) => {
        ev.stopPropagation();
        if (window.PROFILE) { PROFILE.toggleWonder(d); placeWonders(); toggleWonders(true); }
        select(d.country);
      });
    sizeDots();
  }
  const wonderNote = document.getElementById("wonder-note");
  function toggleWonders(on = wonderLayer.style("display") === "none") {
    wonderLayer.style("display", on ? null : "none");
    const n = WONDERS.filter(w => w.visited).length;
    wonderNote.innerHTML = `<strong>✦ New Seven Wonders</strong> · ${n} of ${WONDERS.length} visited` +
      `<span>${WONDERS.filter(w => !w.visited).map(w => Card.esc(w.name)).join(" and ")} still to go. Press 7 to hide.</span>`;
    wonderNote.hidden = !on;
  }
  document.getElementById("egg").onclick = () => toggleWonders();

  // ---- zoom -------------------------------------------------------------
  let lastT = d3.zoomIdentity;
  const zoom = d3.zoom().scaleExtent([1, 16]).on("zoom", ev => {
    if (GLOBE) {   // the same gestures rotate (drag) and enlarge (wheel/pinch) the globe
      const t = ev.transform;
      if (ev.sourceEvent) stopSpin();
      if (t.k !== lastT.k) { state.gk = t.k; globeProj.scale(globeBase * t.k); svg.classed("z2", t.k >= 2).classed("z4", t.k >= 4).classed("z8", t.k >= 8); }
      else if (ev.sourceEvent) {
        // v0.10: the globe follows the finger (the spot you grab stays under it), at least as fast as before on big screens
        const r = globeProj.rotate(), f = Math.max(180 / Math.PI / (globeBase * t.k), 0.2 / t.k);
        globeProj.rotate([r[0] + (t.x - lastT.x) * f, Math.max(-80, Math.min(80, r[1] - (t.y - lastT.y) * f))]);
      }
      lastT = t;
      track(ev);
      redraw();
      return;
    }
    const t = ev.transform, kChanged = t.k !== state.k;
    state.k = t.k;
    zg.attr("transform", t);
    window.NAMES?.frame(); window.HISTDRAW?.frame(false, 0, true); window.NIGHT?.frame(); window.LANDSCAPE?.frame(); window.LIVING?.frame();
    track(ev);
    flatMoving();
    if (kChanged) {   // v0.10: only on zoom, not on every pan frame (these restyle or repaint the whole map)
      svg.style("--zk", t.k);   // keeps the selection glow the same size at any zoom
      svg.classed("z2", t.k >= 2).classed("z4", t.k >= 4).classed("z8", t.k >= 8);   // v0.10: more labels as you zoom in
      sizeDots();
      // keep hatch stripes the same on-screen size at any zoom
      defs.selectAll("pattern").attr("patternTransform", `rotate(45) scale(${1 / t.k})`);
    }
  }).on("end", ev => { release(ev); clearTimeout(movedTimer); movedTimer = setTimeout(markMoved, 150); });
  // v0.15: the reset button only shows once the map is somewhere else than at the start
  let movedTimer = 0;
  function markMoved() {
    const t = d3.zoomTransform(svg.node()), h = GLOBE ? null : homeT(), w = worldW * t.k || 1, dx = h && Math.abs(t.x - h.x) % w;
    document.body.classList.toggle("map-moved", GLOBE ? state.gk > 1.02 : Math.abs(t.k / h.k - 1) > .02 || Math.min(dx, w - dx) > 8 || Math.abs(t.y - h.y) > 8);
  }
  // v0.10: endless sideways panning: keep the middle of the screen over the main copy of the world
  // (the copies look identical, so the shift is invisible) and never let the map leave the screen vertically
  // v0.14.9: on phones the open country card hides the lower part of the map, so the map ends at the card's top edge
  let cardTop = null;   // measured when the card rests somewhere, not on every frame
  const mapBottom = H => (cardTop == null || cardEl.hidden || !mobileQuery.matches ? H : Math.max(H * 0.4, Math.min(H, cardTop)));
  const measureCard = () => { cardTop = window.SHEET ? SHEET.top() - svg.node().getBoundingClientRect().top : null; };
  // back inside the limits after the card, the window or the projection changed (never interrupts a flight to a country)
  function settle(ms = 250) {
    if (GLOBE || morphing || svg.node().__transition) return;
    const t = d3.zoomTransform(svg.node()), to = wrapT(t);
    if (to === t) return;
    if (ms && !REDUCED) svg.transition().duration(ms).call(zoom.transform, to); else svg.call(zoom.transform, to);
  }
  document.addEventListener("sheet", () => { measureCard(); settle(); });
  function wrapT(t, H = svg.node().getBoundingClientRect().height, Wd = svg.node().getBoundingClientRect().width) {
    if (GLOBE || !worldW) return t;
    let x = t.x;
    const cx = (Wd / 2 - x) / t.k;
    if (cx > worldX0 + worldW) x += Math.ceil((cx - worldX0 - worldW) / worldW) * worldW * t.k;
    else if (cx < worldX0) x -= Math.ceil((worldX0 - cx) / worldW) * worldW * t.k;
    // v0.14.9: up and down the map stops at the poles, on every screen and in both projections: no empty sea above the
    // north pole or below the south pole. Zoomed out so far that the whole world is shorter than the screen, it stays put.
    const top = -worldY0 * t.k, B = mapBottom(H);
    let low = B - worldY1 * t.k, y;
    if (low >= top) y = Math.max(top, Math.min(low, B / 2 - (landY0 + landY1) / 2 * t.k));
    else {
      // Mercator stretches Antarctica endlessly: stop at the last land north of it (phones: with that in the middle)
      if (flatKind === "mercator") low = Math.min(top, Math.max(low, (PHONE || mobileQuery.matches ? H / 2 : H) - landY1 * t.k));
      y = Math.max(low, Math.min(top, t.y));
    }
    return x === t.x && y === t.y ? t : d3.zoomIdentity.translate(x, y).scale(t.k);
  }
  zoom.constrain((t, ext) => wrapT(t, ext[1][1] - ext[0][1], ext[1][0] - ext[0][0]));
  svg.call(zoom).on("dblclick.zoom", null);

  // ---- v0.10: Google Maps style movement -------------------------------------
  // 1. Momentum: let go while moving and the map glides on and slows down (also on the globe).
  // 2. Mouse-wheel notches zoom in smooth steps towards the pointer instead of jumping.
  // 3. While the flat map moves it draws lighter shapes and the top bar drops its blur; full detail returns when it stops.
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = 325;   // ms: how quickly a glide slows down (iOS scroll / Google Maps feel)
  const samples = [];
  let fling = null, eatClick = false;
  function track(ev) {
    const se = ev.sourceEvent;
    if (!se || se.type === "wheel") { samples.length = 0; return; }
    const now = performance.now(), r = GLOBE ? globeProj.rotate() : [ev.transform.x, ev.transform.y];
    samples.push({ t: now, x: r[0], y: r[1], k: ev.transform.k });
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
  }
  function stopFling() { if (fling) { fling.stop(); fling = null; } }
  function release(ev) {
    const se = ev.sourceEvent;
    const s = samples.splice(0);
    if (!se || !/up|end|cancel/.test(se.type) || REDUCED || s.length < 2) return;
    const now = performance.now(), a = s[0], b = s[s.length - 1];
    if (now - b.t > 60 || Math.abs(b.k / a.k - 1) > 0.01) return;   // finger rested before lifting, or a pinch
    const dt = Math.max(16, b.t - a.t);
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (GLOBE) vx = (((b.x - a.x) % 360 + 540) % 360 - 180) / dt;
    const pxPer = GLOBE ? Math.PI / 180 * globeBase * state.gk : 1;   // degrees -> screen pixels on the globe
    let speed = Math.hypot(vx, vy) * pxPer;   // px per ms
    if (speed < 0.25) return;
    const cap = 5 / speed; if (cap < 1) { vx *= cap; vy *= cap; speed = 5; }
    stopSpin();
    const x0 = GLOBE ? globeProj.rotate()[0] : b.x, y0 = GLOBE ? globeProj.rotate()[1] : b.y, k = b.k;
    fling = d3.timer(el => {
      const f = TAU * (1 - Math.exp(-el / TAU));
      if (GLOBE) { globeProj.rotate([x0 + vx * f, Math.max(-80, Math.min(80, y0 + vy * f))]); redraw(); }
      else svg.call(zoom.transform, wrapT(d3.zoomIdentity.translate(x0 + vx * f, y0 + vy * f).scale(k)));
      if (speed * Math.exp(-el / TAU) * 16 < 0.3) stopFling();
    });
  }
  // a tap that stops a glide only stops it (it doesn't open the country under the finger)
  svg.node().addEventListener("pointerdown", () => { eatClick = !!fling; stopFling(); }, true);
  svg.node().addEventListener("click", ev => {
    if (eatClick) { eatClick = false; ev.stopPropagation(); return; }
    // v0.12: a finger tap waits a moment, because it may be the first half of a double tap
    if (ev.isTrusted && performance.now() - lastTouch < 700) {
      ev.stopPropagation();
      const target = ev.target, at = { bubbles: true, cancelable: true, clientX: ev.clientX, clientY: ev.clientY };
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => { if (target.isConnected) target.dispatchEvent(new MouseEvent("click", at)); }, DOUBLE);
      return;
    }
    // v0.16: the moon on the Night map (js/moon.js) and Null Island (js/nullisland.js) lie above whatever is below them
    if (window.LIVING?.tap(ev) || window.MOON?.tap(ev) || window.NULLISLAND?.tap(ev)) ev.stopPropagation();
  }, true);

  // ---- v0.12: finger gestures, like the Google Maps app ---------------------------
  //  double tap: zoom in there · double tap and hold, then slide down / up: zoom in / out
  //  tap with two fingers: zoom out · press and hold: the same info box as the mouse pointer on a computer,
  //  it follows the finger from country to country and goes away when you lift it
  // The listeners sit on the box around the map, so they run before d3's own touch handling and can keep it out.
  const DOUBLE = 280, HOLD = 380, SLOP = 10;
  let lastTouch = -1e9, tapTimer = 0, holdTimer = 0, lastTap = null, two = null, gesture = null, touch0 = null, hoverEl = null;
  const mapBox = svg.node().parentNode;
  const spot = t => { const b = svg.node().getBoundingClientRect(); return [t.clientX - b.left, t.clientY - b.top]; };
  const far = (a, b, d) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) > d;
  const keep = t => ({ clientX: t.clientX, clientY: t.clientY, at: performance.now() });
  const zoomBy = (f, p) => { stopSpin(); svg.transition().duration(REDUCED ? 0 : 260).call(zoom.scaleBy, f, p); };

  function fingerHover(t) {
    let el = document.elementFromPoint(t.clientX, t.clientY);
    if (el && !svg.node().contains(el)) el = null;
    if (hoverEl && hoverEl !== el) hoverEl.dispatchEvent(new MouseEvent("mouseleave"));
    hoverEl = el;
    if (!el) return;
    el.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: t.clientX, clientY: t.clientY }));
    if (tooltip.hidden) return;
    // above the finger (a finger hides what is under it), and always inside the screen
    overFinger(t);
  }
  function overFinger(t) {
    const [x, y] = spot(t), w = tooltip.offsetWidth, h = tooltip.offsetHeight, W = mapBox.clientWidth;
    const top = y - h - 34;
    tooltip.style.left = Math.max(8, Math.min(W - w - 8, x - w / 2)) + "px";
    tooltip.style.top = (top >= 8 ? top : y + 40) + "px";
  }
  // v0.18.8: right below the mouse, or on its other side where the label would leave the map or go under the country card
  function byMouse(ev) {
    const box = svg.node().getBoundingClientRect(), x = ev.clientX - box.left, y = ev.clientY - box.top;
    const w = tooltip.offsetWidth, h = tooltip.offsetHeight, W = openArea().width;
    tooltip.style.left = (x + 14 + w <= W - 8 ? x + 14 : Math.max(8, x - 14 - w)) + "px";
    tooltip.style.top = (y + 14 + h <= box.height - 8 ? y + 14 : Math.max(8, y - 14 - h)) + "px";
  }
  function endHover() {
    if (hoverEl) hoverEl.dispatchEvent(new MouseEvent("mouseleave"));
    hoverEl = null; tooltip.hidden = true; tooltip.classList.remove("finger"); setHover(null);
  }
  mapBox.addEventListener("touchstart", ev => {
    if (ev.target.closest?.(".ts-shape")) return;   // v0.14: that finger drags a country (js/truesize.js)
    if (!svg.node().contains(ev.target)) return;
    lastTouch = performance.now();
    unpin();
    clearTimeout(holdTimer);
    if (gesture) { ev.stopPropagation(); return; }   // more fingers during a hold or slide change nothing
    if (ev.touches.length === 2) two = { a: [...ev.touches].map(keep), at: lastTouch };
    if (ev.touches.length !== 1) { lastTap = null; if (ev.touches.length > 2) two = null; return; }
    const t = ev.touches[0];
    touch0 = keep(t); two = null;
    if (lastTap && lastTouch - lastTap.at < DOUBLE && !far(t, lastTap, 40)) {
      clearTimeout(tapTimer); lastTap = null;
      stopSpin(); svg.interrupt();
      gesture = { type: "double", p: spot(t), y: t.clientY, k: d3.zoomTransform(svg.node()).k, moved: false };
      ev.stopPropagation();
      return;
    }
    holdTimer = setTimeout(() => {
      stopSpin();
      gesture = { type: "hover" };
      document.dispatchEvent(new Event("atlas:hold"));   // the first-use tip goes once the gesture was tried
      tooltip.classList.add("finger");
      navigator.vibrate?.(8);
      fingerHover(touch0);
    }, HOLD);
  }, { capture: true, passive: true });
  mapBox.addEventListener("touchmove", ev => {
    if (!svg.node().contains(ev.target)) return;
    const t = ev.touches[0];
    if (two && [...ev.touches].some((f, i) => two.a[i] && far(f, two.a[i], SLOP))) two = null;
    if (!gesture) { if (touch0 && far(t, touch0, SLOP)) { clearTimeout(holdTimer); touch0 = null; } return; }
    ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
    if (gesture.type === "hover") { fingerHover(t); return; }
    const dy = t.clientY - gesture.y;
    if (!gesture.moved && Math.abs(dy) < 6) return;
    gesture.moved = true;
    zoom.scaleTo(svg, gesture.k * Math.pow(2, dy / 110), gesture.p);
  }, { capture: true, passive: false });
  function touchDone(ev) {
    if (!svg.node().contains(ev.target)) return;
    clearTimeout(holdTimer);
    lastTouch = performance.now();
    const cancelled = ev.type === "touchcancel";
    if (gesture) {
      if (gesture.type === "double") ev.stopPropagation();   // d3 never saw this touch start
      if (ev.cancelable) ev.preventDefault();                // no click: lifting the finger must not open a country
      if (ev.touches.length) return;
      if (gesture.type === "hover") endHover();
      else if (!gesture.moved && !cancelled) zoomBy(2, gesture.p);
      gesture = null; touch0 = null;
      return;
    }
    if (ev.touches.length) return;
    if (two) {
      const [a, b] = two.a, quick = lastTouch - two.at < 300; two = null; touch0 = null;
      if (quick && !cancelled) { const p = spot({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); setTimeout(() => zoomBy(0.5, p)); }
      return;
    }
    lastTap = touch0 && !cancelled && lastTouch - touch0.at < 250 ? { ...touch0, at: lastTouch } : null;
    touch0 = null;
  }
  mapBox.addEventListener("touchend", touchDone, { capture: true, passive: false });
  mapBox.addEventListener("touchcancel", touchDone, { capture: true, passive: false });
  mapBox.addEventListener("contextmenu", ev => { if (performance.now() - lastTouch < 1500) ev.preventDefault(); });

  // smooth wheel: notches of a mouse wheel animate; trackpads and pinches already send small steps (d3 handles those)
  const isNotch = ev => ev.type === "wheel" && !ev.ctrlKey && (ev.deltaMode > 0 || (ev.deltaX === 0 && Math.abs(ev.deltaY) >= 50));
  zoom.filter(ev => (!ev.ctrlKey || ev.type === "wheel") && !ev.button && !isNotch(ev));
  let wheelAnim = null, wheelK = 1, wheelP = null;
  svg.on("wheel.smooth", ev => {
    if (!isNotch(ev)) return;
    ev.preventDefault();
    stopSpin(); stopFling();
    const cur = d3.zoomTransform(svg.node()).k;
    const steps = Math.max(-3, Math.min(3, -ev.deltaY / (ev.deltaMode ? 3 : 100)));
    wheelK = Math.max(1, Math.min(16, (wheelAnim ? wheelK : cur) * Math.pow(2, steps * 0.6)));
    wheelP = d3.pointer(ev, svg.node());
    if (REDUCED) { zoom.scaleTo(svg, wheelK, wheelP); return; }
    if (!wheelAnim) wheelAnim = d3.timer(() => {
      const k = d3.zoomTransform(svg.node()).k, next = k * Math.pow(wheelK / k, 0.25);
      const done = Math.abs(Math.log(wheelK / next)) < 0.003;
      zoom.scaleTo(svg, done ? wheelK : next, wheelP);
      if (done) { wheelAnim.stop(); wheelAnim = null; }
    });
  });

  // lighter shapes while the flat map moves (precomputed strings: swapping costs no projection maths)
  let flatTimer = 0, flatLite = false;
  const fullD = d => d._full ?? path(d);
  function cacheFlatPaths() {
    if (GLOBE) { shapes.forEach(d => { d._full = d._lite = undefined; }); return; }
    shapes.forEach(d => { d._full = path(d); d._lite = d.lite?.[1] ? path(d.lite[1]) : d._full; d._box = LITE ? path.bounds(d) : null; });
  }
  // v0.16: while a phone's map moves, only what is on the screen is drawn: countries outside it are switched off, and so are
  // the copies of the world left and right. It is less work, and it was countries outside the screen that iPhones suddenly
  // spread over the whole map (see solid()). A null position switches everything on again.
  function onlyOnScreen(t) {
    const { width: W, height: H } = t ? svg.node().getBoundingClientRect() : { width: 0, height: 0 }, M = 16;   // room for borders and the glow
    const inside = (x0, x1) => x1 * t.k + t.x > -M && x0 * t.k + t.x < W + M;
    const shown = [-1, 0, 1].filter(i => !t || inside(worldX0 + i * worldW, worldX0 + (i + 1) * worldW));
    copies.each(function (i) {   // without its link a copy costs nothing when a country changes
      const href = shown.includes(i) ? "#world" : null;
      if (this.getAttribute("href") !== href) d3.select(this).attr("href", href);
    });
    const off = d => !!t && !!d._box && !(d._box[1][1] * t.k + t.y > -M && d._box[0][1] * t.k + t.y < H + M
      && shown.some(i => inside(d._box[0][0] + i * worldW, d._box[1][0] + i * worldW)));
    for (const paths of [countryPaths, hatchPaths]) paths.each(function (d) {
      const v = off(d) ? "none" : "";
      if (this.style.display !== v) this.style.display = v;
    });
  }
  function flatMoving() {
    if (!LITE) return;   // v0.10.1: only phones swap in lighter shapes while the flat map moves
    if (!flatLite) {
      flatLite = true;
      document.body.classList.add("map-moving");
      if (state.k < 2.5) { drawCountries(d => d._lite ?? path(d)); if (hatchOn()) hatchPaths.attr("d", d => d._lite ?? path(d)); }
    }
    onlyOnScreen(d3.zoomTransform(svg.node()));
    clearTimeout(flatTimer);
    flatTimer = setTimeout(() => {
      flatLite = false;
      onlyOnScreen(null);
      document.body.classList.remove("map-moving");
      if (GLOBE) return;
      drawCountries(fullD); if (hatchOn()) hatchPaths.attr("d", fullD);
    }, 160);
  }
  document.getElementById("zoom-in").onclick = () => { stopSpin(); svg.transition().call(zoom.scaleBy, 1.6); };
  document.getElementById("zoom-out").onclick = () => { stopSpin(); svg.transition().call(zoom.scaleBy, 1 / 1.6); };
  document.getElementById("zoom-reset").onclick = () => { svg.transition().call(zoom.transform, homeT()); };
  // v0.12: phones start a little closer and further north (Europe, North Africa and the Middle East in view)
  // instead of on the whole height of the world; the reset button goes back to the same view
  const HOME = { ll: [14, 36], k: 1.8 };
  function homeT() {
    const { width, height } = svg.node().getBoundingClientRect(), p = !GLOBE && isMobile() && height > width && projection(HOME.ll);
    return p ? wrapT(d3.zoomIdentity.translate(width / 2, height / 2).scale(HOME.k).translate(-p[0], -p[1])) : wrapT(d3.zoomIdentity);
  }

  // ---- spinning globe ------------------------------------------------------
  let spin = null;
  function startSpin() {
    if (!GLOBE || spin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    spin = d3.timer((() => { let last = 0; return t => { const r = globeProj.rotate(); globeProj.rotate([r[0] + (t - last) * 0.006, r[1]]); last = t; redraw(); }; })());
  }
  function stopSpin() { if (spin) { spin.stop(); spin = null; } }
  svg.on("pointerdown.spin wheel.spin", stopSpin);
  // smooth globe -> flat: blend the two projections over 0.8 s (v0.10: was 1.2 s)
  let morphing = false;
  function morphToFlat(done) {
    stopSpin();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setGlobe(false, { remember: false }); done?.(); return; }
    morphing = true;
    window.NAMES?.clear(); window.NIGHT?.hide(); window.LANDSCAPE?.pause(); window.LIVING?.pause();
    fitFlat();
    const r0 = globeProj.rotate(), s0 = globeProj.scale(), t0 = globeProj.translate();
    const s1 = flatProj.scale(), t1 = flatProj.translate();
    const lam0 = ((r0[0] + 180) % 360 + 360) % 360 - 180;
    const O = d3.geoOrthographicRaw, E = flatKind === "mercator" ? (x, y) => d3.geoMercatorRaw(x, Math.max(-MERC_MAX, Math.min(MERC_MAX, y))) : d3.geoEqualEarthRaw;
    let k = 0;
    const raw = (x, y) => { const a = O(x, y), b = E(x, y); return [a[0] * s0 * (1 - k) + b[0] * s1 * k, a[1] * s0 * (1 - k) + b[1] * s1 * k]; };
    const mp = d3.geoProjection(raw).scale(1);
    dotLayer.style("display", "none"); extraAnchor.style("display", "none");   // v0.13: names and pins wait until the map is flat
    svg.property("__zoom", d3.zoomIdentity); zg.attr("transform", null);
    const tm = d3.timer(el => {
      const u = Math.min(1, el / 800); k = d3.easeCubicInOut(u);
      mp.rotate([lam0 * (1 - k), r0[1] * (1 - k), 0]).translate([t0[0] + (t1[0] - t0[0]) * k, t0[1] + (t1[1] - t0[1]) * k])
        .clipAngle(k > 0.98 ? null : 90 + 90 * k).precision(0.7);
      path.projection(mp);
      sphere.attr("d", k < 0.6 ? path : null).style("opacity", Math.max(0, 1 - k / 0.6)); graticule.attr("d", path);
      const mpath = litePath(LITE ? 1 : 0);
      drawCountries(mpath); if (hatchOn()) hatchPaths.attr("d", mpath);
      if (u >= 1) {
        tm.stop(); morphing = false;
        dotLayer.style("display", null); extraAnchor.style("display", null);
        sphere.style("opacity", null);
        setGlobe(false, { remember: false });
        done?.();
      }
    });
  }
  function setGlobe(on, { remember = true } = {}) {
    if (on && !GLOBE_OK) return;   // v0.10.1: phones show the flat map unless the hidden globe option is on
    stopSpin();
    GLOBE = on;
    introPending = false;
    if (remember) try { localStorage.setItem("atlas.view", on ? "globe" : "flat"); } catch { /* private mode */ }
    projection = on ? globeProj : flatProj;
    path.projection(projection).digits(on ? 1 : 3);   // v0.10.1: the globe redraws in screen pixels, 0.1 px is enough
    state.k = 1; state.gk = 1; lastT = d3.zoomIdentity; svg.style("--zk", 1);
    svg.property("__zoom", d3.zoomIdentity);
    zg.attr("transform", null);
    defs.selectAll("pattern").attr("patternTransform", "rotate(45)");
    svg.classed("globe", on);
    layout();
    viewBtn.textContent = on ? "Flat" : "Globe";
    viewBtn.title = on ? "Show the flat map" : "Show the globe";
    if (state.selected || state.part) zoomTo(state.selected, state.part);
  }
  const viewBtn = document.createElement("button");
  viewBtn.type = "button"; viewBtn.className = "view-toggle";
  viewBtn.onclick = () => setGlobe(!GLOBE);
  document.querySelector(".zoom").prepend(viewBtn);
  viewBtn.hidden = !GLOBE_OK;
  // v0.10.1: the hidden phone option (search "globe"); returns whether the globe is now allowed
  function setPhoneGlobe(on) {
    try { if (on) localStorage.setItem("atlas.phoneglobe", "1"); else localStorage.removeItem("atlas.phoneglobe"); } catch { /* private mode */ }
    GLOBE_OK = !PHONE || on;
    viewBtn.hidden = !GLOBE_OK;
    if (!GLOBE_OK && GLOBE) setGlobe(false, { remember: false });
    return GLOBE_OK;
  }

  const mobileQuery = window.matchMedia("(max-width: 760px)");
  function isMobile() { return mobileQuery.matches; }
  // v0.16: the part of the map you can see: below the top bar, left of the card (computers) or above it (phones)
  function openArea() {
    const m = svg.node().getBoundingClientRect(), card = !cardEl.hidden;
    const top = Math.max(0, document.querySelector(".topbar").getBoundingClientRect().bottom - m.top);
    if (!isMobile()) return { top, bottom: window.SHELF?.isOpen ? Math.max(top + 120, SHELF.top - m.top) : m.height, width: card ? Math.max(200, cardEl.getBoundingClientRect().left - m.left) : m.width };
    const panel = parseFloat(document.documentElement.style.getPropertyValue("--panel-h")) || 0;
    const bottom = !card ? m.height - panel : window.SHEET ? SHEET.top() - m.top : m.height * 0.42;
    return { top, bottom: Math.max(top + 120, bottom), width: m.width };
  }
  // v0.16: the pieces of a country that count for its middle: the biggest one, plus every piece that is large for the room it
  // adds. Sicily and Hokkaido stay in; Svalbard, the Azores or Alaska no longer pull the middle away from the mainland.
  const heartOf = new Map(), plainPath = d3.geoPath(d3.geoEquirectangular());
  function heart(fs, key) {
    if (heartOf.has(key)) return heartOf.get(key);
    const list = fs.flatMap(f => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]))
      .map(c => ({ type: "Polygon", coordinates: c })).map(p => ({ p, a: d3.geoArea(p), b: plainPath.bounds(p) })).sort((x, y) => y.a - x.a);
    const size = ([[x0, y0], [x1, y1]]) => (x1 - x0) * (y1 - y0);
    let box = list[0].b, area = list[0].a;
    const keep = [list[0].p];
    for (const { p, a, b } of list.slice(1)) {
      const both = [[Math.min(box[0][0], b[0][0]), Math.min(box[0][1], b[0][1])], [Math.max(box[1][0], b[1][0]), Math.max(box[1][1], b[1][1])]];
      if (size(both) / size(box) > 1 + 5 * a / area) continue;
      keep.push(p); box = both; area += a;
    }
    const out = { type: "GeometryCollection", geometries: keep };
    heartOf.set(key, out);
    return out;
  }
  // moves the globe itself, so that its middle is the middle of the visible part of the map
  function turnGlobe(rot, k1, mid) {
    const iR = d3.interpolate(globeProj.rotate(), rot), iM = d3.interpolate(globeProj.translate(), mid || [svg.node().clientWidth / 2, svg.node().clientHeight / 2]), k0 = state.gk;
    d3.transition().duration(REDUCED ? 0 : mid ? 900 : 400).tween("turn", () => tt => {
      if (!GLOBE) return;
      globeMid = tt < 1 ? iM(tt).slice() : mid;
      globeProj.rotate(iR(tt)).translate(iM(tt).slice());
      state.gk = k0 + (k1 - k0) * tt; globeProj.scale(globeBase * state.gk);
      redraw();
    }).on("end", () => { if (!GLOBE) return; lastT = d3.zoomIdentity.scale(state.gk); svg.property("__zoom", lastT); });
  }
  function zoomTo(id, part = null) {
    const fs = shapes.filter(d => (part ? d.properties.part === part : d.properties.id === id && d.properties.part === id));
    // places without a shape of their own are a point
    const point = fs.length ? null : part === NULLISLAND.PART ? { c: NULLISLAND.AT } : part && window.TERR?.points().find(x => x.part === part);
    if (!fs.length && !point) return;
    const shape = point ? { type: "Point", coordinates: point.c } : heart(fs, part || id);
    const { top, bottom, width: vw } = openArea(), height = bottom - top;
    if (GLOBE) {   // turn the globe until the country faces us, then enlarge a little
      stopSpin();
      const area = d3.geoArea(shape), k1 = point ? 3 : Math.max(1, Math.min(4, 0.35 / Math.sqrt(area / (4 * Math.PI)) / 3.5));
      // the middle of its outline, as it looks from there
      const probe = d3.geoOrthographic().scale(1000).translate([0, 0]).clipAngle(90), look = d3.geoPath(probe);
      let c = d3.geoCentroid(shape);
      if (!point) for (let i = 0; i < 3; i++) {
        probe.rotate([-c[0], -c[1]]);
        const [[x0, y0], [x1, y1]] = look.bounds(shape), m = probe.invert([(x0 + x1) / 2, (y0 + y1) / 2]);
        if (m && m.every(Number.isFinite)) c = m;
      }
      turnGlobe([-c[0], -c[1]], k1, [vw / 2, top + height / 2]);
      return;
    }
    if (isMobile()) measureCard();
    const [[x0, y0], [x1, y1]] = path.bounds(shape), fit = Math.max((x1 - x0) / vw, (y1 - y0) / height);
    let k = point ? 8 : Math.max(1, Math.min(8, 0.5 / fit));
    // the map stops at the poles, which held northern countries (Iceland, Finland) above the middle: go a little closer if that helps
    const need = (top + height / 2) / ((y0 + y1) / 2 - worldY0);
    if (need > k && need <= Math.min(12, 0.8 / fit)) k = need;
    svg.transition().duration(600).call(zoom.transform,
      wrapT(d3.zoomIdentity.translate(vw / 2, top + height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2)));
  }

  // ---- colouring --------------------------------------------------------
  // v0.16: with "Territories separately" on (Settings), a territory has a colour of its own on Your map: "yes" or "no", else null
  // v0.22.1: a map can also give a territory a value of its own (mode.parts: { HKG: [legend key, text] }), where it differs from its country
  const ownValue = d => (state.mode.parts && idOf(d) && state.mode.parts[partOf(d)]) || null;
  function ownMark(d) {
    const v = ownValue(d); if (v) return v[0];
    const part = state.mode.id === "visited" && window.TERR?.separate ? partOf(d) : null;
    return part && idOf(d) ? (TERR.been(part) ? "yes" : "no") : null;
  }
  const fillOf = d => { const k = ownMark(d); return k ? state.mode.legend.find(l => l.key === k).color : colorFor(idOf(d)); };
  const dimmedAt = d => { const k = ownMark(d); return k ? state.highlight != null && state.highlight !== k : isDimmed(COUNTRIES[idOf(d)]); };
  function colorFor(id) {
    if (!id) return null;
    const key = state.mode.classify(COUNTRIES[id]);
    if (state.mode.id === "timezone" && ZONED.has(id)) return "transparent";   // the zone layer below shows through
    if (state.mode.shade && key != null) return state.mode.shade(COUNTRIES[id]) || "var(--cat-other)";
    if (key == null) return state.mode.noDataFill || (state.mode.greyNoData ? "var(--nodata-grey)" : "url(#hatch-nodata)");
    const item = state.mode.legend.find(l => l.key === key);
    return item ? item.color : "var(--cat-other)";
  }
  function matches(c) {
    return state.mode.matches ? state.mode.matches(c, state.highlight) : state.mode.classify(c) === state.highlight;
  }
  function isDimmed(c) {
    return state.highlight != null && !matches(c);
  }
  const expanded = new Set();  // legend rows opened into sub-rows (religion branches)
  function paint() {
    svg.attr("data-mode", state.mode.id);   // v0.10: lets CSS hide borders on the start maps
    g.attr("data-mode", state.mode.id);     // v0.15.6: also on the world itself: its copies left and right only see styles that start here
    // v0.11.1: the Visited map always shows borders again (Malte undid the v0.10.1 "no borders until you mark a country")
    extraLayers.forEach(l => l.draw(path, false));
    countryPaths.filter(d => d.properties.id).style("fill", state.mode.below ? "transparent" : fillOf)   // below: the map draws its own colours under the borders (js/sunclock.js)
     
      .classed("dimmed", dimmedAt);
    // v0.7: tiny-country dots only where they say something (a value on this map, matching the highlight, or selected)
    if (dots) dots.style("fill", fillOf)
      .classed("dimmed", dimmedAt)
      .style("display", d => (dotShown(d) ? null : "none"));
    hatchLayer.style("display", hatchOn() ? null : "none");
    if (hatchOn() && GLOBE) hatchPaths.attr("d", path);   // the globe skips hidden hatching while it turns
    regionLayer.style("display", state.mode.id === "risk" && !window.X2_HIDE_REGIONS ? null : "none");
    const tzOn = state.mode.id === "timezone";
    zoneLayer.style("display", tzOn ? null : "none");
    if (tzOn) {
      zonePaths.attr("d", path).style("fill", d => state.mode.shade?.({ utc_jan: d.properties.jan }) || "var(--cat-other)")
        .style("opacity", d => (state.highlight != null && state.mode.classify({ utc_jan: d.properties.jan }) !== state.highlight ? 0.25 : null));
      zoneBasePaths.attr("d", path).style("fill", d => state.mode.shade?.(COUNTRIES[d.properties.id]) || "var(--cat-other)")
        .style("opacity", d => (isDimmed(COUNTRIES[d.properties.id]) ? 0.25 : null));
    }
    if (state.mode.id === "risk") regionPaths.attr("d", path);
    countryPaths.classed("selected", isSelected);
    drawHover();
    if (dots) dots.classed("selected", d => (d.part ? d.part === state.part : d.id === state.selected && !state.part));
    // draw the selected country on top so its outline is not hidden by neighbours
    countryPaths.filter(".selected").raise();
    renderLegend();
    window.LIST?.rows();
  }

  // v0.7: what the map shows, the source with a link, edition and the date we took the data
  function aboutMap(m) {
    const i = window.MAP_INFO?.[m.id] || (m.id.startsWith("visa-") ? window.MAP_INFO?.["visa-p0"] : null);
    if (!i && !m.note) return "";
    const e = Card.esc, d = i?.taken ? (window.X2?.fmtShort ? X2.fmtShort(new Date(i.taken + "T12:00:00")) : i.taken) : "";
    const meta = i ? [i.src && (i.url ? `<a href="${e(i.url)}" target="_blank" rel="noopener">${e(i.src)} ↗</a>` : e(i.src)), i.ed && e(i.ed), d && `data taken ${d}`].filter(Boolean).join(" · ") : "";
    return `<details class="note src about-map"><summary>${PANEL.ICON.info}About this map</summary>${i?.what ? `<p><strong>${e(i.what)}</strong></p>` : ""}` +
      `${i?.estimate ? `<p><span class="estimate">Estimate</span> Our own researched values, not an official statistic.</p>` : ""}` +
      `${m.note ? `<p>${m.note}</p>` : ""}${meta ? `<p class="small">${meta}</p>` : ""}</details>`;
  }
  function renderLegend() {
    const m = state.mode;
    const counts = d3.rollup(Object.values(COUNTRIES), v => v.length, c => m.classify(c));
    // v0.10: rows with no country are left out ("Far right: 0"), and start maps show no rows at all
    const items = m.noRows ? "" : m.legend.filter(l => m.keepEmpty || l.keep || counts.get(l.key) || state.highlight === l.key).map(l => {
      const kids = m.children ? m.children(l.key) : [];
      const open = expanded.has(l.key);
      const toggle = kids.length ? `<button class="expand" data-parent="${Card.esc(l.key)}" aria-expanded="${open}" title="Show branches">${open ? "▾" : "▸"}</button>` : "";
      const row = `
      <li class="${m.filterable ? "clickable" : ""} ${state.highlight === l.key ? "active" : ""}" data-key="${Card.esc(l.key)}">
        <span class="sw" style="background:${l.color}"></span>${Card.esc(l.label)}${toggle}
        <span class="count">${l.keep ? "" : counts.get(l.key) || 0}</span></li>`;
      const sub = open ? kids.map(k => `
      <li class="sub clickable ${state.highlight === k.key ? "active" : ""}" data-key="${Card.esc(k.key)}">${k.color ? `<span class="sw" style="background:${k.color}"></span>` : ""}${Card.esc(k.label)}<span class="count">${k.count}</span></li>`).join("") : "";
      return row + sub;
    }).join("");
    const nodata = m.noRows ? 0 : counts.get(null) || counts.get(undefined) || 0;
    // v0.15: a fixed frame (js/panel.js), so the month picker and the open panel survive a redraw
    const F = window.FAMILIES, list = `${items}
      ${nodata ? `<li><span class="sw" style="background:${m.noDataFill || (m.greyNoData ? "var(--nodata-grey)" : null) || "repeating-linear-gradient(45deg,var(--hatch) 0 1.1px,var(--panel) 1.1px 4px)"}"></span>${Card.esc(m.noDataLabel || "No data")}<span class="count">${m.within ? "" : nodata}</span></li>` : ""}`.trim();
    const only = state.highlight == null ? null : m.legend.find(l => l.key === state.highlight)?.label || (m.children && m.legend.flatMap(l => m.children(l.key)).find(k => k.key === state.highlight)?.label) || state.highlight;
    PANEL.head(m, F && !m.hidden ? F.starHtml(m.id) : "", only);
    PANEL.key(m, m.noRows ? m.keyRows || [] : m.legend.filter(l => m.keepEmpty || l.keep || counts.get(l.key)).map(l => ({ ...l, n: counts.get(l.key) || 0 })));
    PANEL.body.innerHTML = `${F ? F.tabsHtml(m.id) : ""}${m.header || ""}${list ? `<ul>${list}</ul>` : ""}${m.footer || ""}
      <div class="lg-foot">${m.noRows || m.hidden || m.within ? "" : `<button type="button" class="see-list" data-list>${PANEL.ICON.list}See the list</button>`}${window.REGIONS?.linkHtml(m) || ""}${m.hidden ? "" : `<button type="button" class="see-list" data-share-view>${SHARE.ICON}Share</button>`}${aboutMap(m)}</div>`;
    legendEl.querySelectorAll("button.expand").forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const k = b.dataset.parent;
      expanded.has(k) ? expanded.delete(k) : expanded.add(k);
      renderLegend();
    });
    if (m.filterable) legendEl.querySelectorAll("li.clickable").forEach(li => li.onclick = () => {
      state.highlight = state.highlight === li.dataset.key ? null : li.dataset.key;
      paint();
      writeHash();
    });
  }

  // v0.19.2: one colour picked in the legend: a button under the map's name says so and brings the others back
  function showAll() { state.highlight = null; paint(); writeHash(); }
  legendEl.addEventListener("click", ev => { if (ev.target.closest(".lg-only")) { ev.stopPropagation(); showAll(); } }, true);

  // ---- interaction ------------------------------------------------------
  function idOf(d) { return d.properties ? d.properties.id : d.id; }
  function isSelected(d) { return state.part ? d.properties.part === state.part : !!d.properties.id && d.properties.id === state.selected; }
  // same classes as the country, so every map's own border style applies; the selected country has its glow instead
  function drawHover() {
    hoverPaths = hoverLayer.selectAll("path").data(hoverId ? shapes.filter(d => d.properties.id === hoverId && !isSelected(d)) : []).join("path")
      .attr("class", "country hover hover-line").attr("d", fullD);
    hoverPaths.each(function () { this.style.setProperty("fill", "none", "important"); });
  }
  function setHover(id) {
    if ((id || null) !== hoverId) { hoverId = id || null; drawHover(); }
    countryPaths.classed("hover", d => id && d.properties.id === id);
    if (dots) dots.classed("hover", d => d.id === id);
  }
  // v0.9: on the time-zone map, name the zone under the pointer inside countries with several zones
  function zoneHere(id, ev) {
    if (state.mode.id !== "timezone" || !ZONED.has(id)) return "";
    const box = svg.node().getBoundingClientRect();
    const ll = window.APP.invert(ev.clientX - box.left, ev.clientY - box.top);
    const z = ll && zoneShapes.find(d => d.properties.id === id && d3.geoContains(d, ll));
    if (!z) return "";
    const [h, n] = (window.TZ_REFS || [[1, "Germany"]])[0];
    return `<br><span class="tt-value">Here: <strong>${TZ.utc(z.properties.jan)}</strong> · ${Card.esc(TZ.diff(z.properties.jan, h, n))}</span>`;
  }
  function bindEvents(sel) {
    sel.on("mousemove", hoverAt).on("mouseleave", () => { tooltip.hidden = true; setHover(null); })
      .on("click", (ev, d) => clickOn(d, ev));
  }
  // v0.14: a territory opens its own small card, everything else the country's
  function partOf(d) { const p = d.part || d.properties?.part; return p && p !== idOf(d) && window.TERR?.has(p) ? p : null; }
  const touched = () => performance.now() - lastTouch < 1200;
  function clickOn(d, ev) {
    const id = idOf(d), part = partOf(d);
    if (window.MAP_CLICK) { if (id) MAP_CLICK(id); return; }
    if (ev && state.mode.click && state.mode.click(evLonLat(ev), ev) !== false) return;   // v0.14.5: maps with a card of their own (old borders)
    if (ev && touched() && state.mode.tapInfo && pinInfo(ev, d)) return;
    if (id || part) select(id || null, { part, zoomIn: GLOBE || (isMobile() && state.k < 2) });
  }
  // v0.14: maps whose answer isn't on the country card (old borders, journeys, climate zones): a tap shows the info box and
  // keeps it open, with a button to the country's card
  function pinInfo(ev, d) {
    hoverAt(ev, d);
    if (tooltip.hidden) return false;
    const id = d && idOf(d), part = d && partOf(d);
    setHover(null);
    if (id || part) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "tt-open"; b.textContent = `Open ${part ? TERR.nameOf(part) : COUNTRIES[id].name} ›`;
      b.onclick = () => { unpin(); select(id || null, { part, zoomIn: isMobile() && state.k < 2 }); };
      tooltip.append(b);
    }
    tooltip.classList.add("finger", "pinned");
    overFinger(ev);
    return true;
  }
  function unpin() { if (tooltip.classList.contains("pinned")) { tooltip.classList.remove("finger", "pinned"); tooltip.hidden = true; } }
  document.addEventListener("atlas:mode", unpin);
  function hoverAt(ev, d) {
      if (document.body.classList.contains("map-moving")) return;
      const id = d && idOf(d);
      if (window.MAP_CLICK) { tooltip.hidden = true; setHover(id); return; }   // v0.13 quiz: the name would be the answer
      if (!id) {
        const free = state.mode.hover?.(evLonLat(ev), null), name = d?.properties?.disputed || (d && partOf(d) && `${TERR.nameOf(partOf(d))} · Belongs to no country`);
        if (free || name) {
          tooltip.innerHTML = free || `<strong>${Card.esc(name.split(" · ")[0])}</strong><br><span class="tt-value">${Card.esc(name.split(" · ")[1])}</span>`;
          tooltip.hidden = false; byMouse(ev);
        } else tooltip.hidden = true;
        setHover(null); return;
      }
      const c = COUNTRIES[id];
      const pn = partOf(d) ? TERR.nameOf(partOf(d)) : d.properties && d.properties.part !== id ? d.properties.partName : "";
      const part = pn ? ` <span class="tt-value">(${Card.esc(pn)})</span>` : "";
      // v0.10: a map can write its own tooltip (Borders in history), and overlays add a line (climate zones)
      const ll = (state.mode.hover || window.TT_EXTRA) ? evLonLat(ev) : null;
      const mark = ownMark(d), own = state.mode.hover && !mark ? state.mode.hover(ll, c, partOf(d)) : null;
      const src = pn && !mark && !own && window.TERR ? TERR.borrowed(state.mode, c, pn) : "";   // v0.22.3: a territory with its country's figure says so
      tooltip.innerHTML = (own ?? (`<strong>${Card.esc(c.name)}</strong>${part}<br><span class="tt-value">${Card.esc((mark ? ownValue(d)?.[1] ?? (mark === "yes" ? "Visited" : "Still to explore") : state.mode.value(c)) ?? "No data")}</span>${src ? `<span class="tt-src">${Card.esc(src)}</span>` : ""}` +
        Card.trendTooltip(state.mode.trend, c) + zoneHere(id, ev) + (state.mode.tip?.(c) || ""))) + (window.TT_EXTRA ? TT_EXTRA(ll) : "");
      tooltip.hidden = false; byMouse(ev);
      setHover(id);
  }
  function evLonLat(ev) { const box = svg.node().getBoundingClientRect(); return window.APP ? APP.invert(ev.clientX - box.left, ev.clientY - box.top) : null; }
  bindEvents(countryPaths);
  // v0.14: maps with something to say at sea as well (the routes of the explorers)
  const atSea = ev => state.mode.anywhere && !ev.target.closest?.(".country, .dot, .wonder, use");
  svg.on("mousemove.sea", ev => { if (atSea(ev)) hoverAt(ev, null); });
  svg.on("mouseleave.sea", () => { if (state.mode.anywhere && !tooltip.classList.contains("pinned")) tooltip.hidden = true; });
  // v0.10: the copies of the world left and right are pictures (<use>), so find the country under the pointer by its position
  const boxes = new Map(shapes.map(d => [d, d3.geoBounds(d)]));
  function shapeAt(ev, side) {
    const p = d3.pointer(ev, zg.node());
    const ll = flatProj.invert([p[0] - side * worldW, p[1]]);
    if (!ll) return null;
    const [lon, lat] = ll;
    let best = null;
    for (const d of shapes) {
      const [[w, s0], [e, n]] = boxes.get(d);
      if (lat < s0 || lat > n || (w <= e ? lon < w || lon > e : lon < w && lon > e)) continue;
      if (d3.geoContains(d, ll)) { best = d; if (d.properties.id) break; }
    }
    return best;
  }
  copies.on("mousemove", (ev, side) => { const d = shapeAt(ev, side); if (d || state.mode.anywhere) hoverAt(ev, d); else { tooltip.hidden = true; setHover(null); } })
    .on("mouseleave", () => { tooltip.hidden = true; setHover(null); })
    .on("click", (ev, side) => { const d = shapeAt(ev, side); if (d) clickOn(d, ev); });

  // v0.9: opening or closing the card changes the map's width and refits the projection. Keep the
  // place in the middle of the screen and the zoom level, instead of jumping somewhere far away.
  function keepView(change) {
    if (GLOBE || state.k <= 1.01) { change(); return; }
    const b0 = svg.node().getBoundingClientRect(), t0 = d3.zoomTransform(svg.node());
    const ll = projection.invert(t0.invert([b0.width / 2, b0.height / 2]));
    change();
    const b1 = svg.node().getBoundingClientRect(), p = projection(ll);
    if (!p) return;
    const t1 = d3.zoomIdentity.translate(b1.width / 2 - p[0] * t0.k, b1.height / 2 - p[1] * t0.k).scale(t0.k);
    svg.call(zoom.transform, t1);
  }
  function select(id, { zoomIn = false, part = null } = {}) {
    state.selected = id; state.part = part;
    const open = !!(id || part);
    if (open) { stopSpin(); unpin(); }
    if (open && GLOBE && introPending) {   // first country of the visit: globe turns into the flat map
      introPending = false;
      if (cardEl.hidden) { cardEl.hidden = false; }
      renderCard(); cardEl.scrollTop = 0; paint(); writeHash();
      morphToFlat(() => { layout(); paint(); zoomTo(id, part); });
      return;
    }
    // the sidebar only shows while a country is selected; the map takes the full width otherwise
    if (cardEl.hidden !== !open) keepView(() => { cardEl.hidden = !open; layout(); });
    if (open) { renderCard(); cardEl.scrollTop = 0; }
    paint();
    if (zoomIn && open) {
      // v0.16: phones: the card gets its final height just after this, so measure it then
      if (isMobile()) queueMicrotask(() => { if (state.selected === id && state.part === part) zoomTo(id, part); });
      else zoomTo(id, part);
    }
    if (!open) { if (GLOBE && globeMid) turnGlobe(globeProj.rotate(), state.gk, null); else globeMid = null; settle(); }
    writeHash();
  }
  cardEl.addEventListener("click", ev => { if (ev.target.closest(".card-close")) select(null); });
  // v0.15: phones open the map list from the bottom panel ("All maps")
  legendEl.addEventListener("click", ev => { if (ev.target.closest(".lg-all")) { ev.stopPropagation(); openMaps(true); } });
  svg.on("click", ev => { if (state.mode.click && !ev.target.closest?.(".country, .dot, .wonder, use")) { state.mode.click(evLonLat(ev), ev); return; } if (atSea(ev) && touched() && pinInfo(ev, null)) return; if (ev.target === svg.node() || ev.target.classList.contains("sphere")) select(null); });

  // Mode picker
  const GROUPS = (window.PROFILE ? PROFILE.groups : g => g)([
    ["My travels", ["visited"]],
    ["Entry", ["visa-de", "visa-pl"]],
    ["Safety", ["risk", "peace", "lgbt"]],
    ["Health", ["vaccines", "malaria", "air"]],
    ["Weather", ["weather", "sun"]],
    ["Money", ["budget", "fx", "tipping", "inflation"]],
    ["On the ground", ["plugs", "drive", "english", "timezone", "moto"]],
    ["People & culture", ["religion", "langfamily", "friendly"]],
    ["Politics", ["democracy", "corruption", "gini"]],
    ["Economy", ["hdi", "gdp"]],
    ["Population", ["population", "age", "life", "urban"]],
  ]);
  // modes with a yearly series get a small trend chart in the tooltip
  const TREND_OF = { democracy: "democracy", corruption: "cpi", gdp: "gdp_pc", population: "population", age: "median_age", life: "life_expectancy", fert: "fertility", sex: "sex_ratio" };
  MODES.forEach(m => { if (TREND_OF[m.id]) m.trend = TREND_OF[m.id]; });
  const byId = new Map(MODES.map(m => [m.id, m]));
  const grouped = new Set(GROUPS.flatMap(g => g[1]));
  modeSelect.innerHTML = GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.filter(i => byId.has(i))
    .map(i => `<option value="${i}">${Card.esc(byId.get(i).label)}</option>`).join("")}</optgroup>`).join("") +
    MODES.filter(m => !grouped.has(m.id) && !m.hidden).map(m => `<option value="${m.id}">${Card.esc(m.label)}</option>`).join("");
  modeSelect.onchange = () => setMode(modeSelect.value);

  // Mode picker: a button + panel listing every group, replacing the long dropdown
  const pickBtn = document.createElement("button");
  pickBtn.type = "button"; pickBtn.className = "mode-btn"; pickBtn.setAttribute("aria-haspopup", "true");
  const panel = document.createElement("div");
  panel.className = "mode-panel"; panel.hidden = true;
  // v0.14: maps that belong together share one entry, your own maps come first (js/families.js)
  const fillPanel = () => { panel.innerHTML = FAMILIES.menuHtml(); };
  modeSelect.classList.add("visually-hidden");
  modeSelect.after(pickBtn);
  document.body.appendChild(panel);
  // v0.17.2: on phones "All maps" is written out until someone has opened the list once, then the symbol alone is enough
  const KNOWN = "atlas.allmaps", known = () => document.documentElement.classList.add("maps-known");
  try { if (localStorage.getItem(KNOWN)) known(); } catch { /* private mode */ }
  const seen = () => { known(); try { localStorage.setItem(KNOWN, "1"); } catch { /* private mode */ } };
  // v0.18.6: "All maps" opens the shelf with pictures (js/shelf.js) or the full list, whichever was used last
  function openMaps(open, focus) {
    if (open && SHELF.wanted) { if (cardEl.hidden || !isMobile()) SHELF.open(true, focus); else { select(null); SHELF.open(true, focus); } }
    else { SHELF.open(false); openPanel(open); }
  }
  document.addEventListener("atlas:shelf", ev => { pickBtn.setAttribute("aria-expanded", ev.detail); if (!ev.detail) seen(); });
  function openPanel(open) {
    if (!open && !panel.hidden) seen();
    if (open) { fillPanel(); updatePicker(); panel.scrollTop = 0; }
    panel.hidden = !open;
    pickBtn.setAttribute("aria-expanded", open);
    if (open) {
      const r = pickBtn.getBoundingClientRect();
      panel.style.setProperty("--top", r.bottom + 6 + "px");
      panel.style.setProperty("--left", Math.max(8, Math.min(r.left, innerWidth - panel.offsetWidth - 8)) + "px");
      panel.querySelector("button.on")?.focus();
    }
  }
  pickBtn.onclick = ev => {
    ev.stopPropagation();
    // v0.10: only one menu at a time: opening the map list closes the ⋯ menu
    const mm = document.querySelector(".more-menu"); if (mm && !mm.hidden) { mm.hidden = true; document.querySelector(".more-btn")?.setAttribute("aria-expanded", false); }
    openMaps(panel.hidden && !SHELF.isOpen, ev.detail === 0);
  };
  panel.onclick = ev => {
    if (ev.target.closest(".mp-close")) return openPanel(false);
    if (ev.target.closest(".mp-shelf")) { ev.stopPropagation(); SHELF.want(); openPanel(false); openMaps(true); return; }
    const b = ev.target.closest("button[data-id]");
    if (b) { setMode(b.dataset.id); openPanel(false); }
  };
  document.addEventListener("click", ev => { if (!panel.hidden && !panel.contains(ev.target)) openPanel(false); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !panel.hidden) { openPanel(false); pickBtn.focus(); } });
  document.addEventListener("click", ev => { if (ev.target.closest?.("[data-settings]")) openPanel(false); });
  function updatePicker() {
    const fam = FAMILIES.familyOf(state.mode.id)?.key;
    if (!pickBtn.firstChild) pickBtn.innerHTML = `${PANEL.ICON.maps}<span>All maps</span>`;
    panel.querySelectorAll("button[data-id]").forEach(b => b.classList.toggle("on", b.dataset.id === state.mode.id || (!!fam && b.dataset.fam === fam)));
  }
  function setMode(id) {
    if (id === "political") id = "plain";   // v0.14.10: Malte removed the Countries map; old links open the plain one
    state.mode = MODES.find(m => m.id === id) || MODES[0];
    window.ACTIVE_MODE = state.mode;
    renderCard();
    state.highlight = null;
    modeSelect.value = state.mode.id;
    document.getElementById("visited-toggle-wrap").classList.toggle("disabled", state.mode.showVisitedToggle === false);
    monthWrap.hidden = !state.mode.monthly;
    updatePicker();
    paint();
    writeHash();
    document.dispatchEvent(new CustomEvent("atlas:mode", { detail: state.mode.id }));
    if (!state.mode.hidden) try { localStorage.setItem("atlas.mode", state.mode.id); } catch { /* private mode */ }
  }
  // Month picker for the weather modes
  const monthWrap = document.getElementById("month-wrap");
  const monthSelect = document.getElementById("month");
  monthSelect.innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
  monthSelect.value = MONTH;
  monthSelect.onchange = () => {
    window.MONTH = Number(monthSelect.value);
    paint();
    renderCard();
    writeHash();
  };
  visitedToggle.onchange = () => { state.showVisited = visitedToggle.checked; paint(); };

  // Search lives in js/search.js (v0.13)
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape") { if (cardEl.hidden && state.highlight != null && !document.querySelector("dialog[open]")) showAll(); else select(null); }
    if (ev.key === "7" && document.activeElement !== search) toggleWonders();
    if (ev.key === "/" && document.activeElement !== search) { ev.preventDefault(); search.focus(); }
  });

  // URL hash keeps mode + country, so a view can be bookmarked
  function writeHash() {
    if (state.mode.hidden) return;   // v0.13: the quiz map isn't a view to share or come back to
    const p = new URLSearchParams();
    p.set("mode", state.mode.id);
    if (state.mode.monthly) p.set("m", MONTH + 1);
    if (state.selected) p.set("c", state.selected);
    if (state.part) p.set("p", state.part);
    if (state.highlight != null) p.set("hl", state.highlight);
    state.mode.hash?.(p);   // v0.14.5: the year on the old borders map
    if (SURPRISE.current) p.set("fact", SHARE.slug(SURPRISE.current.t));   // v0.20: the story that is open
    BACK.write("#" + p.toString());
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const fact = SURPRISE.find(p.get("fact"));
    const m = Number(p.get("m"));
    if (m >= 1 && m <= 12) { window.MONTH = m - 1; monthSelect.value = MONTH; }
    // v0.10: no map in the link: the map you used last, or a start map on your first visit
    let last = null; try { last = localStorage.getItem("atlas.mode"); } catch { /* private mode */ }
    setMode(fact?.m || p.get("mode") || (last && byId.has(last) ? last : window.START_MODE || MODES[0].id));
    if (QUIZ.asks(p)) { select(null); QUIZ.invite(p); return; }   // v0.21: a game somebody sent
    if (fact) { select(null); SURPRISE.open(fact); return; }
    if (p.has("hl")) { state.highlight = p.get("hl"); paint(); }
    if (p.get("p") === NULLISLAND.PART) { select(null, { part: NULLISLAND.PART, zoomIn: true }); return; }
    const c = p.get("c"), part = window.TERR?.has(p.get("p")) && TERR.ownerOf(p.get("p")) !== p.get("p") ? p.get("p") : null;
    const own = part ? TERR.ownerOf(part) : COUNTRIES[c] ? c : null;
    select(own || null, { part, zoomIn: !!(own || part) });
  }

  // the public version changes visited countries from the card
  window.APP = { openMaps,
    refresh() {
      drawHatch();
      paint();
      if (state.selected || state.part) renderCard();
      else if (!cardEl.hidden) Card.render(cardEl, null);
    },
    select,
    setMode,
    share: () => SHARE.view(),
    legend: renderLegend,
    get state() { return state; },
    groups: () => GROUPS,
    modeById: id => byId.get(id),
    setGlobe, startSpin, stopSpin, setPhoneGlobe,
    get globe() { return GLOBE; },
    get phone() { return PHONE; },
    get phoneGlobe() { return PHONE && GLOBE_OK; },
    // v0.10: a layer inside the map that moves with it; draw(path, moving) is called whenever the map is redrawn
    // below = under the countries, so their borders and the pointer still work (js/sunclock.js)
    addLayer(draw, below) { const lg = below ? g.insert("g", () => countryLayer.node()).style("pointer-events", "none") : extraAnchor.append("g"); const l = { g: lg, draw: (p, m) => draw(lg, p, m) }; extraLayers.push(l); l.draw(path, false); return lg; },
    zoomTo: (id, part) => zoomTo(id, part),
    zoomBy: f => zoomBy(f),
    panBy(dx, dy) {
      stopSpin(); stopFling();
      if (GLOBE) { const r = globeProj.rotate(), s = 57 / globeProj.scale(); turnGlobe([r[0] + dx * s, Math.max(-80, Math.min(80, r[1] - dy * s))], state.gk, globeMid); return; }
      const t = d3.zoomTransform(svg.node());
      svg.transition().duration(REDUCED ? 0 : 160).call(zoom.transform, wrapT(d3.zoomIdentity.translate(t.x + dx, t.y + dy).scale(t.k)));
    },
    renderCard,
    // v0.14: "auto", "mercator" or "equal"; keeps the middle of the screen where it is
    get projectionKind() { return projKind(); },
    get projectionDefault() { return PHONE || matchMedia("(max-width: 760px)").matches ? "mercator" : "equal"; },
    useProjection(v) { forceProj = v; this.setProjection(null); },
    setProjection(v) {
      if (v) try { if (v === "auto") localStorage.removeItem("atlas.proj"); else localStorage.setItem("atlas.proj", v); } catch { /* private mode */ }
      if (GLOBE) return;
      const { width, height } = svg.node().getBoundingClientRect(), k = state.k, mid = window.APP.invert(width / 2, height / 2);
      layout(); paint();
      const p = mid && projection(mid);
      if (p) svg.call(zoom.transform, wrapT(d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-p[0], -p[1])));
      window.NAMES?.frame();
    },
    get projection() { return projection; },
    writeHash,
    redrawLayers: () => extraLayers.forEach(l => l.draw(path, false)),
    paint, isDimmed,
    // where the flat map sits on the screen right now (the names are drawn on their own canvas)
    get view() { const t = GLOBE ? d3.zoomIdentity : d3.zoomTransform(svg.node()); return { x: t.x, y: t.y, k: t.k, worldW: GLOBE ? 0 : worldW }; },
    get shapes() { return shapes; },
    get zones() { return zoneShapes; },   // empty until they are loaded ("atlas:zones")
    colorOf: (m, c) => { const k = m.classify(c); return k == null ? null : m.shade?.(c) || m.legend.find(l => l.key === k)?.color || "var(--cat-other)"; },
    featuresOf: id => shapes.filter(d => d.properties.id === id),
    // v0.11.1: which country (and which of its time zones) a [lon, lat] point is in
    placeAt(ll) {
      // on a coast the simplified borders can miss the point: also look a little way around it
      const near = [[0, 0], ...[0.15, 0.4].flatMap(r => d3.range(8).map(i => [r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4)]))];
      let d = null;
      for (const [dx, dy] of near) {
        const q = [ll[0] + dx, ll[1] + dy];
        d = shapes.find(x => x.properties.id && d3.geoContains(x, q));
        if (d) { ll = q; break; }
      }
      if (!d) return null;
      const id = d.properties.id, z = ZONED.has(id) ? zoneShapes.find(x => x.properties.id === id && d3.geoContains(x, ll)) : null;
      return { id, zoned: !!z, jan: z ? z.properties.jan : COUNTRIES[id]?.utc_jan, jul: z ? z.properties.jul : COUNTRIES[id]?.utc_jul };
    },
    // glide to a place (Google Maps style: out, across, in)
    flyTo(ll, k = 4, { jump = false, max = 3 } = {}) {   // max: how close the globe may come; v0.12: jump = be there at once (used when the site opens)
      const up = ll[1] * (Math.min(k, max) > 3 ? 1 : 0.8);   // far away the globe shows a place a little above the middle; close up it would be off the screen
      stopSpin(); stopFling();
      if (jump && GLOBE) {
        globeProj.rotate([-ll[0], -up]); state.gk = Math.min(k, max); globeProj.scale(globeBase * state.gk);
        lastT = d3.zoomIdentity.scale(state.gk); svg.property("__zoom", lastT); svg.classed("z2", state.gk >= 2);
        redraw(false); return;
      }
      if (GLOBE) {
        const r0 = globeProj.rotate(), r1 = [-ll[0], -up], iR = d3.interpolate(r0, r1), k0 = state.gk, k1 = Math.min(k, max);
        d3.transition().duration(900).tween("turn", () => tt => { globeProj.rotate(iR(tt)); state.gk = k0 + (k1 - k0) * tt; globeProj.scale(globeBase * state.gk); redraw(); })
          .on("end", () => { lastT = d3.zoomIdentity.scale(state.gk); svg.property("__zoom", lastT); redraw(false); });
        return;
      }
      const { width, height } = svg.node().getBoundingClientRect(), p = projection(ll);
      if (!p) return;
      const to = wrapT(d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-p[0], -p[1]));
      if (jump) svg.call(zoom.transform, to); else svg.transition().duration(900).call(zoom.transform, to);
    },
    // v0.16.13: like flyTo, but the place lands on the point [x, y] of the map and "wide" degrees fit into "size" pixels there.
    // Without a place the globe goes back to the middle of the map.
    flyInto(ll, wide, mid, size) {
      if (!ll) { if (GLOBE && globeMid && cardEl.hidden) turnGlobe(globeProj.rotate(), state.gk, null); return; }
      stopSpin(); stopFling();
      const perRad = size / (wide * Math.PI / 180), fit = k => Math.max(1, Math.min(16, k));
      if (GLOBE) { turnGlobe([-ll[0], -ll[1]], fit(perRad / globeBase), mid); return; }
      const p = projection(ll), k = fit(perRad / projection.scale() * (window.APP.projectionKind === "mercator" ? Math.cos(ll[1] * Math.PI / 180) : 1));
      svg.transition().duration(REDUCED ? 0 : 900).call(zoom.transform, wrapT(d3.zoomIdentity.translate(...mid).scale(k).translate(-p[0], -p[1])));
    },
    get k() { return GLOBE ? state.gk : state.k; },
    // screen point (inside the map svg) -> [lon, lat]
    invert(x, y) {
      if (GLOBE) return projection.invert([x, y]);
      const t = d3.zoomTransform(svg.node()), p = t.invert([x, y]);
      if (worldW) p[0] = ((p[0] - worldX0) % worldW + worldW) % worldW + worldX0;   // v0.10: a point on a copy of the world
      return projection.invert(p);
    },
    project: ll => { const p = projection(ll); if (!p || !onFront(ll)) return null; return GLOBE ? p : d3.zoomTransform(svg.node()).apply(p); },
  };

  window.addEventListener("hashchange", readHash);
  window.addEventListener("resize", () => { if (globeMid) { const a = openArea(); globeMid = cardEl.hidden ? null : [a.width / 2, (a.top + a.bottom) / 2]; } layout(); if (!cardEl.hidden) measureCard(); settle(0); });
  svg.classed("globe", GLOBE);
  viewBtn.textContent = GLOBE ? "Flat" : "Globe";
  layout();
  svg.call(zoom.transform, homeT());   // v0.12: closer and further north on phones
  readHash();
  if (!state.selected) startSpin();
  if (window.PROFILE) PROFILE.ready();
  window.X2?.start();
  document.documentElement.classList.add("atlas-ready");   // v0.13: hides the loading globe (index.html)
  // v0.13: straight away when the Time difference map is showing, otherwise once the browser has a moment
  if (["timezone", "sunclock"].includes(state.mode.id)) loadZones(); else (window.requestIdleCallback || (f => setTimeout(f, 600)))(loadZones, { timeout: 2500 });
})();
