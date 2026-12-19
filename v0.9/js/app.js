/* World map: drawing, zoom, hover, selection, legend. Data-agnostic:
   everything country-specific comes from data/*.json and js/modes.js. */
(async function () {
  const BASE = window.MAP_BASE || "";  // map2 lives elsewhere and loads data from /map/
  const [topo, entities, visited, countryData, WONDERS] = await Promise.all([
    d3.json("data/world.topo.json"),   // Explore 2: own borders (Crimea in Ukraine, disputed areas marked)
    d3.json(BASE + "data/entities.json"),
    window.PROFILE ? PROFILE.visited() : d3.json(BASE + "data/visited.json"),
    d3.json(BASE + "data/countries.json").catch(() => ({})),
    d3.json(BASE + "data/wonders.json").catch(() => []),
  ]);
  // Explore 2: regions where the UK FCDO advises against travel (shown on the travel-warnings map)
  // v0.7: real time zones inside countries that span several (timezone-boundary-builder, ODbL)
  const zoneShapesP = d3.json("data/tz.topo.json").then(t => {
    const f = topojson.feature(t, t.objects.zones).features; attachLite(t, f); return f;
  }).catch(() => []);
  const regionShapes = await d3.json("data/regions.topo.json").then(t => topojson.feature(t, t.objects[Object.keys(t.objects)[0]]).features).catch(() => []);

  // ---- data model -------------------------------------------------------
  const visitedSet = new Set(visited);
  const COUNTRIES = {};
  for (const e of entities) {
    COUNTRIES[e.id] = { ...e, ...(countryData.countries?.[e.id] || {}), visited: visitedSet.has(e.id) };
  }
  window.COUNTRIES = COUNTRIES;
  // public version (/explore): the visitor's passports, home country and wonders
  if (window.PROFILE) await PROFILE.apply(COUNTRIES, WONDERS, BASE);
  window.DATA_META = countryData.meta || null;
  // yearly series for trend charts; loaded in the background so the map shows at once
  d3.json(BASE + "data/history.json").then(h => {
    window.HISTORY = h;
    if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
  }).catch(() => {});

  const shapes = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]).features;
  attachLite(topo, shapes);

  // v0.9.2: the globe was slow because every frame of spinning, dragging or zooming re-drew every border
  // in full detail (about 275 kB of SVG per frame). Each shape now also gets two lighter copies with fewer
  // points (shape.lite[0] ~6% of the points, shape.lite[1] ~25%); the globe uses them while it moves
  // and swaps back to full detail as soon as it stops (see redraw()).
  function attachLite(t, features) {
    if (!topojson.presimplify) return;   // simplify library missing: always full detail
    const key = Object.keys(t.objects)[0];
    const pre = topojson.presimplify(t);
    for (const q of [0.06, 0.25]) {
      const lite = topojson.feature(topojson.simplify(pre, topojson.quantile(pre, q)), pre.objects[key]).features;
      features.forEach((f, i) => { (f.lite ||= []).push(lite[i]); });
    }
  }

  // ---- elements ---------------------------------------------------------
  const svg = d3.select("#map");
  const tooltip = document.getElementById("tooltip");
  const cardEl = document.getElementById("card");
  const legendEl = document.getElementById("legend");
  const modeSelect = document.getElementById("mode");
  const visitedToggle = document.getElementById("visited-toggle");
  const search = document.getElementById("search");

  const state = { mode: MODES[0], selected: null, highlight: null, showVisited: false, k: 1, gk: 1 };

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

  const g = svg.append("g");
  // Explore 2: flat map (Equal Earth) or a spinning globe (orthographic); see setGlobe()
  const flatProj = d3.geoEqualEarth();
  const globeProj = d3.geoOrthographic().clipAngle(90).rotate([-20, -15]);
  // v0.7: every visit opens on the spinning globe; the first country click morphs it into the flat map.
  // Only someone who picks the globe with the button keeps it (stored as "globe").
  const VIEW_PREF = (() => { try { return localStorage.getItem("atlas.view"); } catch { return null; } })();
  let GLOBE = true;
  let introPending = VIEW_PREF !== "globe";
  let projection = GLOBE ? globeProj : flatProj;
  const path = d3.geoPath(projection);
  let globeBase = 1;   // orthographic scale that fits the screen
  const sphere = g.append("path").datum({ type: "Sphere" }).attr("class", "sphere");
  const graticule = g.append("path").datum(d3.geoGraticule10()).attr("class", "graticule");
  const zoneLayer = g.append("g").attr("class", "tz-zones").style("pointer-events", "none").style("display", "none");
  const zoneShapes = await zoneShapesP;
  const ZONED = new Set(zoneShapes.map(d => d.properties.id));
  // v0.9: under the zone pieces, the whole country in its capital's colour, so no gap shows where a piece was dropped
  const zoneBasePaths = zoneLayer.append("g").selectAll("path").data(shapes.filter(d => d.properties.id && ZONED.has(d.properties.id))).join("path");
  const zonePaths = zoneLayer.append("g").selectAll("path").data(zoneShapes).join("path");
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
  const dotLayer = g.append("g");
  const wonderLayer = g.append("g").attr("class", "wonders").style("display", "none");
  // v0.9.1: Easter Island is too small for the map shapes, so a little dot marks it once you zoom in (click it: moai easter egg)
  const RAPA_NUI = [-109.35, -27.12];
  const islandDot = g.append("circle").attr("class", "rapa-nui").attr("r", 3);
  islandDot.append("title").text("Rapa Nui (Easter Island)");

  const countryPaths = countryLayer.selectAll("path").data(shapes).join("path")
    .attr("class", d => "country" + (d.properties.id ? " clickable" : " inactive") + (d.properties.disputed ? " disputed" : ""))
    .attr("data-id", d => d.properties.id);

  let hatchPaths;
  function drawHatch() {
    hatchPaths = hatchLayer.selectAll("path")
      .data(shapes.filter(d => d.properties.id && COUNTRIES[d.properties.id].visited)).join("path")
      .attr("fill", "url(#hatch-visited)").attr("d", path);
  }
  drawHatch();

  function fitFlat() {
    const { width, height } = svg.node().getBoundingClientRect();
    const land = { type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") };
    const vw = height > width ? Math.min(height * 1.9, width * 2.6) : width;
    flatProj.rotate([0, 0, 0]).fitExtent([[(width - vw) / 2 + 16, 16], [(width + vw) / 2 - 16, height - 16]], land);
  }
  function layout() {
    const { width, height } = svg.node().getBoundingClientRect();
    // fit to the inhabited world (Antarctica would waste a third of the height)
    const land = { type: "FeatureCollection", features: shapes.filter(d => d.properties.part !== "ATA") };
    // portrait phones: let the world fill the height and pan sideways instead of a tiny strip
    const vw = height > width ? Math.min(height * 1.9, width * 2.6) : width;
    if (GLOBE) {
      globeBase = Math.min(width, height) / 2 - 18;
      // v0.9.2: also cut shapes at the screen edge, so a zoomed-in globe doesn't draw the hidden rest
      globeProj.scale(globeBase * state.gk).translate([width / 2, height / 2]).clipExtent([[-2, -2], [width + 2, height + 2]]);
    } else fitFlat();
    sphere.attr("d", path);
    graticule.attr("d", path);
    countryPaths.attr("d", path);
    hatchPaths.attr("d", path);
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
  function redraw(moving = true) {
    const p = litePath(moving ? (state.gk < 3 ? 1 : state.gk < 8 ? 2 : 0) : 0);
    sphere.attr("d", path); graticule.attr("d", path); countryPaths.attr("d", p);
    if (hatchOn()) hatchPaths.attr("d", p);
    if (state.mode.id === "risk") regionPaths.attr("d", path);
    if (state.mode.id === "timezone") { zonePaths.attr("d", p); zoneBasePaths.attr("d", p); }
    clearTimeout(settleTimer);
    if (moving) settleTimer = setTimeout(() => { if (GLOBE && !spin && !morphing) redraw(false); }, 150);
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
    dots = dotLayer.selectAll("circle").data(tiny, d => d.id).join("circle")
      .attr("class", "dot").attr("data-id", d => d.id)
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
    if (d.id === state.selected) return true;
    const c = COUNTRIES[d.id];
    return state.mode.classify(c) != null && !isDimmed(c);
  }
  // dots shrink with zoom and disappear once the real shape is big enough to click
  function sizeDots() {
    const z = GLOBE ? state.gk : state.k, inv = GLOBE ? 1 : 1 / state.k;
    if (dots) dots.attr("r", 3.5 * inv).style("display", d => (dotShown(d) ? null : "none"));
    const ip = projection(RAPA_NUI);
    islandDot.attr("cx", ip ? ip[0] : -99).attr("cy", ip ? ip[1] : -99).attr("r", 3 * inv)
      .style("display", ip && z >= 3 && onFront(RAPA_NUI) ? null : "none");
    if (stars) stars.attr("transform", d => `translate(${d.xy}) scale(${inv})`).style("display", d => onFront([d.lon, d.lat]) ? null : "none");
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
        const box = svg.node().getBoundingClientRect();
        tooltip.style.left = (ev.clientX - box.left + 14) + "px";
        tooltip.style.top = (ev.clientY - box.top + 14) + "px";
        tooltip.hidden = false;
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
      if (t.k !== lastT.k) { state.gk = t.k; globeProj.scale(globeBase * t.k); }
      else if (ev.sourceEvent) {
        const r = globeProj.rotate(), f = 0.25 / t.k;
        globeProj.rotate([r[0] + (t.x - lastT.x) * f, Math.max(-80, Math.min(80, r[1] - (t.y - lastT.y) * f))]);
      }
      lastT = t;
      redraw();
      return;
    }
    state.k = ev.transform.k;
    g.attr("transform", ev.transform);
    svg.style("--zk", ev.transform.k);   // keeps the selection glow the same size at any zoom
    sizeDots();
    // keep hatch stripes the same on-screen size at any zoom
    const inv = 1 / ev.transform.k;
    defs.selectAll("pattern").attr("patternTransform", `rotate(45) scale(${inv})`);
  });
  svg.call(zoom).on("dblclick.zoom", null);
  document.getElementById("zoom-in").onclick = () => { stopSpin(); svg.transition().call(zoom.scaleBy, 1.6); };
  document.getElementById("zoom-out").onclick = () => { stopSpin(); svg.transition().call(zoom.scaleBy, 1 / 1.6); };
  document.getElementById("zoom-reset").onclick = () => { svg.transition().call(zoom.transform, d3.zoomIdentity); };

  // ---- spinning globe ------------------------------------------------------
  let spin = null;
  function startSpin() {
    if (!GLOBE || spin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    spin = d3.timer((() => { let last = 0; return t => { const r = globeProj.rotate(); globeProj.rotate([r[0] + (t - last) * 0.006, r[1]]); last = t; redraw(); }; })());
  }
  function stopSpin() { if (spin) { spin.stop(); spin = null; } }
  svg.on("pointerdown.spin wheel.spin", stopSpin);
  // smooth globe -> flat: blend the two projections over ~1.2 s
  let morphing = false;
  function morphToFlat(done) {
    stopSpin();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setGlobe(false, { remember: false }); done?.(); return; }
    morphing = true;
    fitFlat();
    const r0 = globeProj.rotate(), s0 = globeProj.scale(), t0 = globeProj.translate();
    const s1 = flatProj.scale(), t1 = flatProj.translate();
    const lam0 = ((r0[0] + 180) % 360 + 360) % 360 - 180;
    const O = d3.geoOrthographicRaw, E = d3.geoEqualEarthRaw;
    let k = 0;
    const raw = (x, y) => { const a = O(x, y), b = E(x, y); return [a[0] * s0 * (1 - k) + b[0] * s1 * k, a[1] * s0 * (1 - k) + b[1] * s1 * k]; };
    const mp = d3.geoProjection(raw).scale(1);
    dotLayer.style("display", "none");
    svg.property("__zoom", d3.zoomIdentity); g.attr("transform", null);
    const tm = d3.timer(el => {
      const u = Math.min(1, el / 1200); k = d3.easeCubicInOut(u);
      mp.rotate([lam0 * (1 - k), r0[1] * (1 - k), 0]).translate([t0[0] + (t1[0] - t0[0]) * k, t0[1] + (t1[1] - t0[1]) * k])
        .clipAngle(k > 0.98 ? null : 90 + 90 * k).precision(0.7);
      path.projection(mp);
      sphere.attr("d", k < 0.6 ? path : null).style("opacity", Math.max(0, 1 - k / 0.6)); graticule.attr("d", path);
      countryPaths.attr("d", litePath(1)); if (hatchOn()) hatchPaths.attr("d", litePath(1));
      if (u >= 1) {
        tm.stop(); morphing = false;
        dotLayer.style("display", null);
        sphere.style("opacity", null);
        setGlobe(false, { remember: false });
        done?.();
      }
    });
  }
  function setGlobe(on, { remember = true } = {}) {
    stopSpin();
    GLOBE = on;
    introPending = false;
    if (remember) try { localStorage.setItem("atlas.view", on ? "globe" : "flat"); } catch { /* private mode */ }
    projection = on ? globeProj : flatProj;
    path.projection(projection);
    state.k = 1; state.gk = 1; lastT = d3.zoomIdentity; svg.style("--zk", 1);
    svg.property("__zoom", d3.zoomIdentity);
    g.attr("transform", null);
    defs.selectAll("pattern").attr("patternTransform", "rotate(45)");
    svg.classed("globe", on);
    layout();
    viewBtn.textContent = on ? "Flat" : "Globe";
    viewBtn.title = on ? "Show the flat map" : "Show the globe";
    if (state.selected) zoomTo(state.selected);
  }
  const viewBtn = document.createElement("button");
  viewBtn.type = "button"; viewBtn.className = "view-toggle";
  viewBtn.onclick = () => setGlobe(!GLOBE);
  document.querySelector(".zoom").prepend(viewBtn);

  const mobileQuery = window.matchMedia("(max-width: 760px)");
  function isMobile() { return mobileQuery.matches; }
  function zoomTo(id) {
    const fs = shapes.filter(d => d.properties.id === id && d.properties.part === id);
    if (!fs.length) return;
    if (GLOBE) {   // turn the globe until the country faces us, then enlarge a little
      stopSpin();
      const [lon, lat] = d3.geoCentroid({ type: "FeatureCollection", features: fs });
      const r0 = globeProj.rotate(), r1 = [-lon, -lat * 0.8];
      const area = d3.geoArea({ type: "FeatureCollection", features: fs });
      const k1 = Math.max(1, Math.min(4, 0.35 / Math.sqrt(area / (4 * Math.PI)) / 3.5));
      const iR = d3.interpolate(r0, r1), k0 = state.gk;
      d3.transition().duration(900).tween("turn", () => tt => {
        globeProj.rotate(iR(tt));
        state.gk = k0 + (k1 - k0) * tt; globeProj.scale(globeBase * state.gk);
        redraw();
      }).on("end", () => { lastT = d3.zoomIdentity.scale(state.gk); svg.property("__zoom", lastT); });
      return;
    }
    const { width, height: fullH } = svg.node().getBoundingClientRect();
    // on phones the card covers the lower part of the map: centre in the visible top part
    // v0.9: the see-through top bar floats over the map, so centre between its bottom edge and the card / screen bottom
    const top = Math.max(0, document.querySelector(".topbar").getBoundingClientRect().bottom - svg.node().getBoundingClientRect().top);
    const bottom = isMobile() && !cardEl.hidden ? fullH * 0.42 : fullH;
    const height = bottom - top;
    const [[x0, y0], [x1, y1]] = path.bounds({ type: "FeatureCollection", features: fs });
    const k = Math.min(8, 0.5 / Math.max((x1 - x0) / width, (y1 - y0) / height));
    // v0.9: countries as wide as the map (Russia, across the date line) can't be zoomed into: show the whole map
    if (k <= 1.05) { svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity); return; }
    svg.transition().duration(600).call(zoom.transform,
      d3.zoomIdentity.translate(width / 2, top + height / 2).scale(Math.max(1, k)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
  }

  // ---- colouring --------------------------------------------------------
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
    countryPaths.filter(d => d.properties.id).style("fill", d => colorFor(d.properties.id))
      .classed("dimmed", d => isDimmed(COUNTRIES[d.properties.id]));
    // v0.7: tiny-country dots only where they say something (a value on this map, matching the highlight, or selected)
    if (dots) dots.style("fill", d => colorFor(d.id))
      .classed("dimmed", d => isDimmed(COUNTRIES[d.id]))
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
    countryPaths.classed("selected", d => d.properties.id && d.properties.id === state.selected);
    if (dots) dots.classed("selected", d => d.id === state.selected);
    // draw the selected country on top so its outline is not hidden by neighbours
    countryPaths.filter(".selected").raise();
    renderLegend();
  }

  // v0.7: what the map shows, the source with a link, edition and the date we took the data
  function aboutMap(m) {
    const i = window.MAP_INFO?.[m.id] || (m.id.startsWith("visa-") ? window.MAP_INFO?.["visa-p0"] : null);
    if (!i && !m.note) return "";
    const e = Card.esc, d = i?.taken ? (window.X2?.fmtShort ? X2.fmtShort(new Date(i.taken + "T12:00:00")) : i.taken) : "";
    const meta = i ? [i.src && (i.url ? `<a href="${e(i.url)}" target="_blank" rel="noopener">${e(i.src)} ↗</a>` : e(i.src)), i.ed && e(i.ed), d && `data taken ${d}`].filter(Boolean).join(" · ") : "";
    return `<details class="note src about-map"><summary>About this map</summary>${i?.what ? `<p><strong>${e(i.what)}</strong></p>` : ""}` +
      `${i?.estimate ? `<p><span class="estimate">Estimate</span> Our own researched values, not an official statistic.</p>` : ""}` +
      `${m.note ? `<p>${m.note}</p>` : ""}${meta ? `<p class="small">${meta}</p>` : ""}</details>`;
  }
  function renderLegend() {
    const m = state.mode;
    const counts = d3.rollup(Object.values(COUNTRIES), v => v.length, c => m.classify(c));
    const items = m.legend.map(l => {
      const kids = m.children ? m.children(l.key) : [];
      const open = expanded.has(l.key);
      const toggle = kids.length ? `<button class="expand" data-parent="${Card.esc(l.key)}" aria-expanded="${open}" title="Show branches">${open ? "▾" : "▸"}</button>` : "";
      const row = `
      <li class="${m.filterable ? "clickable" : ""} ${state.highlight === l.key ? "active" : ""}" data-key="${Card.esc(l.key)}">
        <span class="sw" style="background:${l.color}"></span>${Card.esc(l.label)}${toggle}
        <span class="count">${counts.get(l.key) || 0}</span></li>`;
      const sub = open ? kids.map(k => `
      <li class="sub clickable ${state.highlight === k.key ? "active" : ""}" data-key="${Card.esc(k.key)}">${k.color ? `<span class="sw" style="background:${k.color}"></span>` : ""}${Card.esc(k.label)}<span class="count">${k.count}</span></li>`).join("") : "";
      return row + sub;
    }).join("");
    const nodata = counts.get(null) || counts.get(undefined) || 0;
    legendEl.innerHTML = `<h2>${Card.esc(m.title)}</h2>${m.header || ""}<ul>${items}
      ${nodata ? `<li><span class="sw" style="background:${state.mode.noDataFill || (state.mode.greyNoData ? "var(--nodata-grey)" : null) || "repeating-linear-gradient(45deg,var(--hatch) 0 1.1px,var(--panel) 1.1px 4px)"}"></span>${Card.esc(state.mode.noDataLabel || "No data")}<span class="count">${nodata}</span></li>` : ""}
      </ul>${m.filterable ? `<p class="note">Click a row to highlight it.</p>` : ""}${m.footer || ""}${aboutMap(m)}`;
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

  // ---- interaction ------------------------------------------------------
  function idOf(d) { return d.properties ? d.properties.id : d.id; }
  function setHover(id) {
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
    sel.on("mousemove", (ev, d) => {
      const id = idOf(d);
      if (!id) {
        if (d.properties?.disputed) {
          tooltip.innerHTML = `<strong>${Card.esc(d.properties.disputed.split(" · ")[0])}</strong><br><span class="tt-value">${Card.esc(d.properties.disputed.split(" · ")[1])}</span>`;
          const box = svg.node().getBoundingClientRect();
          tooltip.style.left = (ev.clientX - box.left + 14) + "px"; tooltip.style.top = (ev.clientY - box.top + 14) + "px";
          tooltip.hidden = false;
        } else tooltip.hidden = true;
        setHover(null); return;
      }
      const c = COUNTRIES[id];
      const part = d.properties && d.properties.part !== id ? ` <span class="tt-value">(${Card.esc(d.properties.partName)})</span>` : "";
      tooltip.innerHTML = `<strong>${Card.esc(c.name)}</strong>${part}<br><span class="tt-value">${Card.esc(state.mode.value(c) ?? "No data")}</span>` +
        Card.trendTooltip(state.mode.trend, c) + zoneHere(id, ev);
      const box = svg.node().getBoundingClientRect();
      tooltip.style.left = (ev.clientX - box.left + 14) + "px";
      tooltip.style.top = (ev.clientY - box.top + 14) + "px";
      tooltip.hidden = false;
      setHover(id);
    }).on("mouseleave", () => { tooltip.hidden = true; setHover(null); })
      .on("click", (ev, d) => { const id = idOf(d); if (id) select(id, { zoomIn: GLOBE || (isMobile() && state.k < 2) }); });
  }
  bindEvents(countryPaths);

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
  function select(id, { zoomIn = false } = {}) {
    state.selected = id;
    if (id) stopSpin();
    if (id && GLOBE && introPending) {   // first country of the visit: globe turns into the flat map
      introPending = false;
      if (cardEl.hidden) { cardEl.hidden = false; }
      Card.render(cardEl, COUNTRIES[id]); cardEl.scrollTop = 0; paint(); writeHash();
      morphToFlat(() => { layout(); paint(); zoomTo(id); });
      return;
    }
    // the sidebar only shows while a country is selected; the map takes the full width otherwise
    if (cardEl.hidden !== !id) keepView(() => { cardEl.hidden = !id; layout(); });
    if (id) { Card.render(cardEl, COUNTRIES[id]); cardEl.scrollTop = 0; }
    paint();
    if (zoomIn && id) zoomTo(id);
    writeHash();
  }
  cardEl.addEventListener("click", ev => { if (ev.target.closest(".card-close")) select(null); });
  // phones: the legend folds to its title; tap the title to open it
  legendEl.addEventListener("click", ev => { if (ev.target.closest("h2")) legendEl.classList.toggle("open"); });
  svg.on("click", ev => { if (ev.target === svg.node() || ev.target.classList.contains("sphere")) select(null); });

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
  const TREND_OF = { democracy: "democracy", corruption: "cpi", gdp: "gdp_pc", population: "population" };
  MODES.forEach(m => { if (TREND_OF[m.id]) m.trend = TREND_OF[m.id]; });
  const byId = new Map(MODES.map(m => [m.id, m]));
  const grouped = new Set(GROUPS.flatMap(g => g[1]));
  modeSelect.innerHTML = GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.filter(i => byId.has(i))
    .map(i => `<option value="${i}">${Card.esc(byId.get(i).label)}</option>`).join("")}</optgroup>`).join("") +
    MODES.filter(m => !grouped.has(m.id)).map(m => `<option value="${m.id}">${Card.esc(m.label)}</option>`).join("");
  modeSelect.onchange = () => setMode(modeSelect.value);

  // Mode picker: a button + panel listing every group, replacing the long dropdown
  const groupOf = new Map(GROUPS.flatMap(([g, ids]) => ids.map(i => [i, g])));
  const pickBtn = document.createElement("button");
  pickBtn.type = "button"; pickBtn.className = "mode-btn"; pickBtn.setAttribute("aria-haspopup", "true");
  const panel = document.createElement("div");
  panel.className = "mode-panel"; panel.hidden = true;
  panel.innerHTML = GROUPS.filter(([, ids]) => ids.some(i => byId.has(i))).map(([g, ids]) => `<section><h3>${Card.esc(g)}</h3>` +
    ids.filter(i => byId.has(i)).map(i => `<button type="button" data-id="${i}">${Card.esc(byId.get(i).label)}</button>`).join("") + `</section>`).join("");
  modeSelect.classList.add("visually-hidden");
  modeSelect.after(pickBtn);
  document.body.appendChild(panel);
  function openPanel(open) {
    panel.hidden = !open;
    pickBtn.setAttribute("aria-expanded", open);
    if (open) {
      const r = pickBtn.getBoundingClientRect();
      panel.style.setProperty("--top", r.bottom + 6 + "px");
      panel.style.setProperty("--left", Math.max(8, Math.min(r.left, innerWidth - panel.offsetWidth - 8)) + "px");
      panel.querySelector("button.on")?.focus();
    }
  }
  pickBtn.onclick = ev => { ev.stopPropagation(); openPanel(panel.hidden); };
  panel.onclick = ev => {
    const b = ev.target.closest("button[data-id]");
    if (b) { setMode(b.dataset.id); openPanel(false); }
  };
  document.addEventListener("click", ev => { if (!panel.hidden && !panel.contains(ev.target)) openPanel(false); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !panel.hidden) { openPanel(false); pickBtn.focus(); } });
  function updatePicker() {
    const g = groupOf.get(state.mode.id);
    pickBtn.innerHTML = `${g ? `<span class="mode-group">${Card.esc(g)}</span>` : ""}<span class="mode-name">${Card.esc(state.mode.label)}</span><span class="caret" aria-hidden="true">▾</span>`;
    panel.querySelectorAll("button[data-id]").forEach(b => b.classList.toggle("on", b.dataset.id === state.mode.id));
  }
  function setMode(id) {
    state.mode = MODES.find(m => m.id === id) || MODES[0];
    window.ACTIVE_MODE = state.mode;
    if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
    state.highlight = null;
    modeSelect.value = state.mode.id;
    document.getElementById("visited-toggle-wrap").classList.toggle("disabled", state.mode.showVisitedToggle === false);
    monthWrap.hidden = !state.mode.monthly;
    updatePicker();
    paint();
    writeHash();
    document.dispatchEvent(new CustomEvent("atlas:mode", { detail: state.mode.id }));
  }
  // Month picker for the weather modes
  const monthWrap = document.getElementById("month-wrap");
  const monthSelect = document.getElementById("month");
  monthSelect.innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
  monthSelect.value = MONTH;
  monthSelect.onchange = () => {
    window.MONTH = Number(monthSelect.value);
    paint();
    if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
    writeHash();
  };
  visitedToggle.onchange = () => { state.showVisited = visitedToggle.checked; paint(); };

  // Search
  const byName = new Map(Object.values(COUNTRIES).map(c => [c.name.toLowerCase(), c.id]));
  document.getElementById("country-list").innerHTML = Object.values(COUNTRIES)
    .sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${Card.esc(c.name)}">`).join("");
  search.addEventListener("change", () => {
    const id = byName.get(search.value.trim().toLowerCase());
    if (id) { select(id, { zoomIn: true }); search.value = ""; search.blur(); }
  });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape") select(null);
    if (ev.key === "7" && document.activeElement !== search) toggleWonders();
    if (ev.key === "/" && document.activeElement !== search) { ev.preventDefault(); search.focus(); }
  });

  // URL hash keeps mode + country, so a view can be bookmarked
  function writeHash() {
    const p = new URLSearchParams();
    p.set("mode", state.mode.id);
    if (state.mode.monthly) p.set("m", MONTH + 1);
    if (state.selected) p.set("c", state.selected);
    if (state.highlight != null) p.set("hl", state.highlight);
    history.replaceState(null, "", "#" + p.toString());
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const m = Number(p.get("m"));
    if (m >= 1 && m <= 12) { window.MONTH = m - 1; monthSelect.value = MONTH; }
    setMode(p.get("mode") || MODES[0].id);
    if (p.has("hl")) { state.highlight = p.get("hl"); paint(); }
    const c = p.get("c");
    select(COUNTRIES[c] ? c : null, { zoomIn: !!COUNTRIES[c] });
  }

  // Share: the URL already holds the whole view; copy it
  const shareBtn = document.getElementById("share");
  shareBtn.onclick = async () => {
    writeHash();
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: document.title, url: location.href }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(location.href); shareBtn.classList.add("done"); shareBtn.title = "Link copied ✓"; }
    catch { prompt("Copy this link:", location.href); }
    setTimeout(() => { shareBtn.classList.remove("done"); shareBtn.title = "Share this view"; }, 1800);
  };

  // the public version changes visited countries from the card
  window.APP = {
    refresh() {
      drawHatch();
      paint();
      if (state.selected) Card.render(cardEl, COUNTRIES[state.selected]);
      else if (!cardEl.hidden) Card.render(cardEl, null);
    },
    select,
    setMode,
    get state() { return state; },
    groups: () => GROUPS,
    modeById: id => byId.get(id),
    setGlobe, startSpin, stopSpin,
    // screen point (inside the map svg) -> [lon, lat]
    invert(x, y) {
      if (GLOBE) return projection.invert([x, y]);
      const t = d3.zoomTransform(svg.node());
      return projection.invert(t.invert([x, y]));
    },
    project: ll => { const p = projection(ll); if (!p || !onFront(ll)) return null; return GLOBE ? p : d3.zoomTransform(svg.node()).apply(p); },
  };

  window.addEventListener("hashchange", readHash);
  window.addEventListener("resize", layout);
  svg.classed("globe", GLOBE);
  viewBtn.textContent = GLOBE ? "Flat" : "Globe";
  layout();
  readHash();
  if (!state.selected) startSpin();
  if (window.PROFILE) PROFILE.ready();
  window.X2?.start();
})();
