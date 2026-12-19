/* v0.10: "Borders in history" map (year slider, 1700 to today) and a climate zones overlay that works on every map.
   Both only download their data when you use them:
   - borders: data/history/h<year>.json, one small file per year (13-36 KB zipped), from historical-basemaps (GPL-3.0)
   - climate: data/climate.topo.json (77 KB zipped), Köppen-Geiger main climate groups (Beck et al. 2018, CC BY 4.0)
   Loaded after v10.js, before app.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const whenApp = fn => (window.APP ? fn() : setTimeout(() => whenApp(fn), 120));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

  // ---- Borders in history ---------------------------------------------------------------------------
  const YEARS = [1700, 1715, 1783, 1800, 1815, 1880, 1900, 1914, 1920, 1930, 1938, 1960, 1994, "Today"];
  let yi = YEARS.indexOf(Number(ls("atlas.histyear")));
  if (yi < 0) yi = YEARS.indexOf(1914);
  const cache = window.V10_HIST_CACHE = {};       // year -> { feats } once loaded
  const loading = {};
  const year = () => YEARS[yi];
  const isToday = () => year() === "Today";

  function load(y) {
    if (cache[y] || loading[y] || y === "Today") return;
    loading[y] = fetch(`data/history/h${y}.json`).then(r => r.json()).then(t => {
      t.objects.b.geometries = t.objects.b.geometries.filter(g => g.type);
      const feats = topojson.feature(t, t.objects.b).features;
      colourYear(t, feats);
      feats.forEach(f => {
        f.box = d3.geoBounds(f);
        f.area = d3.geoArea(f);
        // label at the middle of the biggest piece
        const g = f.geometry;
        const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates];
        let best = null, ba = -1;
        polys.forEach(p => { const a = d3.geoArea({ type: "Polygon", coordinates: p }); if (a > ba) { ba = a; best = p; } });
        f.lab = best ? d3.geoCentroid({ type: "Polygon", coordinates: best }) : null;
      });
      const named = feats.filter(f => f.properties.n).sort((a, b) => b.area - a.area);
      named.forEach((f, i) => { f.rankAll = i; });
      feats.sort((a, b) => b.area - a.area);
      cache[y] = { feats };
      delete loading[y];
      if (year() === y && APP.state.mode.id === "history") APP.redrawLayers();
    }).catch(e => { console.warn("history load failed", e); delete loading[y]; });
  }

  // six soft atlas colours (the same as the Countries map); neighbours never share one, and a name keeps
  // its colour from year to year where it can
  const COLOURS = 6;
  function colourYear(t, feats) {
    const nb = topojson.neighbors(t.objects.b.geometries);
    const order = feats.map((f, i) => i).sort((a, b) => nb[b].length - nb[a].length);
    for (const i of order) {
      const f = feats[i];
      if (!f.properties.n) { f.c = 0; continue; }
      const used = new Set(nb[i].map(j => feats[j].c).filter(Boolean));
      const start = [...f.properties.n].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7) % COLOURS;
      f.c = 1;
      for (let k = 0; k < COLOURS; k++) { const c = ((start + k) % COLOURS) + 1; if (!used.has(c)) { f.c = c; break; } }
    }
  }

  function drawHistory(lg, path, moving) {
    const on = APP.state.mode.id === "history" && !isToday();
    const data = on ? cache[year()] : null;
    lg.style("display", data ? null : "none");
    if (!on) return;
    if (!data) { load(year()); return; }
    lg.selectAll("path.hist").data(data.feats, d => d.properties.n + "|" + year()).join("path")
      .attr("class", d => `hist${d.c ? "" : " hist-none"}`)
      .style("fill", d => (d.c ? `var(--hist-${d.c})` : null))
      .attr("d", path);
    if (moving) { lg.selectAll("g.hist-lab").style("display", "none"); return; }
    const proj = path.projection();
    const front = ll => { if (!APP.globe) return true; const r = proj.rotate(); return d3.geoDistance(ll, [-r[0], -r[1]]) < Math.PI / 2 - 0.1; };
    // labels that don't overlap: the biggest countries first, more as you zoom in. The flat map zooms by
    // scaling the drawing, so it works out which labels fit at 1x, 2x and 4x once; the globe redraws anyway.
    const labs = [];
    data.feats.forEach(f => {
      if (!f.properties.n || !f.lab || f.lab[1] < -60 || !front(f.lab)) return;
      const p = proj(f.lab); if (p) labs.push({ f, p, cls: "" });
    });
    const tiers = APP.globe ? [[1, APP.k >= 4 ? 1e9 : APP.k >= 2 ? 120 : 40]] : [[1, 40], [2, 120], [4, 1e9]];
    for (const [k, limit] of tiers) {
      const placed = [];
      for (const l of labs) {
        if (l.f.rankAll >= limit) continue;
        const w = (l.f.properties.n.length * 6.3 + 8) / k / 2, h = 8 / k;
        const box = [l.p[0] - w, l.p[1] - h, l.p[0] + w, l.p[1] + h];
        if (placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
        placed.push(box);
        l.cls += APP.globe ? " s1 s2 s4" : ` s${k}`;
      }
    }
    lg.selectAll("g.hist-lab").data(labs.filter(l => l.cls), d => d.f.properties.n).join(en => { const g = en.append("g"); g.append("text"); return g; })
      .attr("class", d => `hist-lab${d.cls}`).style("display", null)
      .attr("transform", d => `translate(${d.p[0]},${d.p[1]})`)
      .select("text").text(d => d.f.properties.n);
    lg.selectAll("g.hist-lab").raise();
  }
  function historyAt(ll) {
    const data = cache[year()];
    if (!data || !ll) return null;
    const [lon, lat] = ll;
    for (const f of data.feats) {
      const [[w, s], [e, n]] = f.box;
      if (lat < s || lat > n || (w <= e ? lon < w || lon > e : lon < w && lon > e)) continue;
      if (d3.geoContains(f, ll)) return f;
    }
    return null;
  }

  const histMode = {
    id: "history", noRows: true, label: "Borders in history", start: true,
    get title() { return isToday() ? "Borders today" : `Borders in ${year()}`; },
    legend: [{ key: "c", label: "Countries", color: "var(--pol-1)" }],
    get header() {
      return `<p class="pol-swatches">${[1, 2, 3, 4, 5, 6].map(i => `<span style="background:var(--${isToday() ? "pol" : "hist"}-${i})"></span>`).join("")}</p>`;
    },
    classify: c => (c ? "c" : null),
    shade: c => (isToday() ? `var(--pol-${window.V10_POL?.[c.id] || 1})` : "var(--plain-land)"),
    value: c => (isToday() ? c.capital && "Capital: " + c.capital : null),
    // the tooltip names the country of that year, and today's country under the pointer
    hover(ll, c) {
      if (isToday()) return null;
      const f = historyAt(ll);
      const then = f?.properties.n || "No state borders on the map";
      const r = f?.properties.r && !then.startsWith(f.properties.r) ? f.properties.r : "";
      return `<strong>${esc(then)}</strong> <span class="tt-value">in ${year()}</span>` +
        (r ? `<br><span class="tt-value">Part of: ${esc(r)}</span>` : "") +
        (c ? `<br><span class="tt-value">Today: ${esc(c.name)}</span>` : "");
    },
    note: "The world's borders as they were in that year. Drag the slider at the bottom to travel through time. Borders before 1900 are often approximate, areas without a state show in grey, and some names are given as they are known today. Tap anywhere for today's country card. Borders: historical-basemaps by André Ourednik (GPL-3.0).",
  };
  MODES.push(histMode);
  if (window.MAP_INFO) MAP_INFO.history = { what: "Country borders in 14 years between 1700 and today.", src: "historical-basemaps, André Ourednik and contributors (GPL-3.0)", url: "https://github.com/aourednik/historical-basemaps", ed: "2025", taken: "2026-12-19" };

  // year bar at the bottom of the map
  function yearBar() {
    const host = document.querySelector(".zoom")?.parentElement;
    if (!host) return;
    const bar = document.createElement("div");
    bar.className = "year-bar"; bar.hidden = true;
    bar.innerHTML = `<button type="button" class="yb-prev" aria-label="Earlier">‹</button>
      <div class="yb-mid"><output class="yb-year" aria-live="polite"></output>
      <input type="range" min="0" max="${YEARS.length - 1}" step="1" aria-label="Year" list="yb-ticks">
      <div class="yb-ends"><span>${YEARS[0]}</span><span>Today</span></div></div>
      <button type="button" class="yb-next" aria-label="Later">›</button>`;
    host.appendChild(bar);
    const input = bar.querySelector("input"), out = bar.querySelector(".yb-year");
    const set = i => {
      yi = Math.max(0, Math.min(YEARS.length - 1, i));
      input.value = yi; out.textContent = year();
      input.setAttribute("aria-valuetext", String(year()));
      ls("atlas.histyear", String(year()));
      load(year());
      // fetch the neighbouring years in the background so the slider feels instant
      [yi - 1, yi + 1].forEach(j => YEARS[j] && setTimeout(() => load(YEARS[j]), 400));
      document.body.classList.toggle("hist-today", isToday());
      APP.refresh();
    };
    input.addEventListener("input", () => set(Number(input.value)));
    bar.querySelector(".yb-prev").onclick = () => set(yi - 1);
    bar.querySelector(".yb-next").onclick = () => set(yi + 1);
    document.addEventListener("keydown", ev => {
      if (bar.hidden || ev.target.closest?.("input, select, textarea, [contenteditable]")) return;
      if (ev.key === "ArrowLeft") set(yi - 1);
      if (ev.key === "ArrowRight") set(yi + 1);
    });
    const show = () => {
      const on = APP.state.mode.id === "history";
      bar.hidden = !on;
      document.body.classList.toggle("has-year-bar", on);
      document.body.classList.toggle("hist-today", isToday());
      if (on) { input.value = yi; out.textContent = year(); load(year()); }
    };
    document.addEventListener("atlas:mode", show);
    show();
  }

  // ---- Climate zones overlay ------------------------------------------------------------------------
  const ZONES = [null,
    { n: "Tropical", d: "Hot all year, wet or with a rainy season", c: "#2f86c9" },
    { n: "Dry", d: "Desert and steppe, little rain", c: "#e0a13a" },
    { n: "Temperate", d: "Mild winters, warm or hot summers", c: "#5aa65a" },
    { n: "Continental", d: "Cold winters with snow, warm summers", c: "#8e6cc6" },
    { n: "Polar and high mountain", d: "Cold all year", c: "#9db5c8" }];
  let CLIM = null, climOn = ls("atlas.climate") === "1", climLoading = false, climSoft = ls("atlas.climstyle") === "soft";
  // the overlay is for today's map: it stays off on "Borders in history"
  const climShown = () => climOn && APP.state.mode.id !== "history";
  function loadClimate() {
    if (CLIM || climLoading) return;
    climLoading = true;
    fetch("data/climate.topo.json").then(r => r.json()).then(t => {
      CLIM = { feats: topojson.feature(t, t.objects.z).features, grid: t.grid };
      APP.redrawLayers();
    }).catch(() => { climLoading = false; });
  }
  function drawClimate(lg, path) {
    // the climate colours go UNDER the countries, so today's borders stay on top as thin lines
    const countries = document.querySelector("#map path.country")?.parentNode;
    if (countries && lg.node().nextSibling !== countries) countries.parentNode.insertBefore(lg.node(), countries);
    lg.style("display", climShown() && CLIM ? null : "none").style("pointer-events", "none");
    document.body.classList.toggle("climate-on", !!(climShown() && CLIM));
    if (!climShown()) return;
    if (!CLIM) { loadClimate(); return; }
    lg.selectAll("path.clim").data(CLIM.feats).join("path")
      .attr("class", "clim").style("fill", d => ZONES[d.properties.z]?.c || "none").attr("d", path);
  }
  function climateAt(ll) {
    if (!climShown() || !CLIM || !ll) return null;
    const { w, h, s } = CLIM.grid;
    const lon = ((ll[0] + 180) % 360 + 360) % 360, lat = Math.max(-89.99, Math.min(89.99, ll[1]));
    const v = Number(s[Math.floor((90 - lat) / 180 * h) * w + Math.floor(lon / 360 * w)]);
    return ZONES[v] || null;
  }
  // a line for every tooltip while the overlay is on
  window.TT_EXTRA = ll => { const z = climateAt(ll); return z ? `<br><span class="tt-value tt-clim"><i style="background:${z.c}"></i>Climate: ${esc(z.n)}</span>` : ""; };

  function climateButton() {
    const zoom = document.querySelector(".zoom");
    if (!zoom) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "clim-btn";
    b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5" opacity=".55"/></svg>`;
    zoom.appendChild(b);
    const key = document.createElement("div");
    key.className = "clim-key"; key.hidden = true;
    key.innerHTML = `<div class="ck-head"><strong>Climate zones</strong><button type="button" aria-label="Hide climate zones">×</button></div><ul>` +
      ZONES.slice(1).map(z => `<li><i style="background:${z.c}"></i><span>${esc(z.n)}<small>${esc(z.d)}</small></span></li>`).join("") +
      `</ul><div class="ck-style seg"><button type="button" data-s="soft">Soft</button><button type="button" data-s="strong">Strong</button></div>` +
      `<p>Köppen-Geiger, Beck et al. 2018 (CC BY 4.0)</p>`;
    zoom.parentElement.appendChild(key);
    key.querySelector(".ck-head button").onclick = () => set(false);
    const style = soft => {
      climSoft = soft; ls("atlas.climstyle", soft ? "soft" : "strong");
      document.body.classList.toggle("climate-soft", soft);
      key.querySelectorAll(".ck-style button").forEach(x => x.classList.toggle("on", (x.dataset.s === "soft") === soft));
    };
    key.querySelectorAll(".ck-style button").forEach(x => { x.onclick = () => style(x.dataset.s === "soft"); });
    style(climSoft);
    const sync = () => {
      const hist = APP.state.mode.id === "history";
      b.disabled = hist;
      b.title = hist ? "Climate zones show on today's maps, not on Borders in history" : climOn ? "Hide climate zones" : "Show climate zones";
      key.hidden = !climShown();
    };
    document.addEventListener("atlas:mode", () => { sync(); APP.redrawLayers(); });
    function set(on) {
      climOn = on; ls("atlas.climate", on ? "1" : "0");
      b.classList.toggle("on", on);
      b.title = on ? "Hide climate zones" : "Show climate zones";
      b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(on));
      if (on) loadClimate();
      sync();
      APP.redrawLayers();
    }
    b.onclick = () => set(!climOn);
    window.CLIMATE_ZONES = { set, get on() { return climOn; } };
    set(climOn);
  }

  whenApp(() => {
    APP.addLayer(drawHistory);
    APP.addLayer(drawClimate);
    yearBar();
    climateButton();
  });
})();
