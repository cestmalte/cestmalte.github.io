/* Climate zones map (v0.11.1), in its own file since v0.14.5 (it used to share js/history.js with the old borders map).
   data/climate.topo.json (77 KB zipped) loads when you open the map. Loaded before app.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const whenApp = fn => (window.APP ? fn() : setTimeout(() => whenApp(fn), 120));

  // ---- Climate zones overlay ------------------------------------------------------------------------
  const ZONES = [null,
    { n: "Tropical", d: "Hot all year, wet or with a rainy season", c: "#2f86c9" },
    { n: "Dry", d: "Desert and steppe, little rain", c: "#e0a13a" },
    { n: "Temperate", d: "Mild winters, warm or hot summers", c: "#5aa65a" },
    { n: "Continental", d: "Cold winters with snow, warm summers", c: "#8e6cc6" },
    { n: "Polar and high mountain", d: "Cold all year", c: "#9db5c8" }];
  // v0.11.1: climate zones are their own map (Weather group) instead of an overlay with a layers button
  let CLIM = null, climLoading = false;
  const climShown = () => APP.state.mode.id === "climate";
  function loadClimate() {
    if (CLIM || climLoading) return;
    climLoading = true;
    fetch("data/climate.topo.json").then(r => r.json()).then(t => {
      CLIM = { feats: topojson.feature(t, t.objects.z).features, grid: t.grid };
      APP.redrawLayers(); dom.clear();
      if (climShown()) APP.refresh();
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

  // the main climate zone of a country: sampled on a grid over its shape (cached)
  const dom = new Map();
  dom.clear = Map.prototype.clear;
  function mainZones(c) {
    if (!CLIM || !c || !APP.featuresOf) return null;
    if (dom.has(c.id)) return dom.get(c.id);
    const fs = APP.featuresOf(c.id), n = {};
    let total = 0;
    // every part (mainland, islands) counts by its area, so Hawaii doesn't outweigh the mainland
    for (const f of fs) {
      const [[w, s0], [e, nn]] = d3.geoBounds(f), span = e >= w ? e - w : e + 360 - w, here = {};
      let k = 0;
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        const ll = [w + span * (i + 0.5) / 14, s0 + (nn - s0) * (j + 0.5) / 14];
        if (!d3.geoContains(f, ll)) continue;
        const z = rawZone(ll); if (z) { here[z] = (here[z] || 0) + 1; k++; }
      }
      if (!k) { const z = rawZone(d3.geoCentroid(f)); if (z) { here[z] = 1; k = 1; } }
      const a = d3.geoArea(f);
      for (const z in here) { n[z] = (n[z] || 0) + a * here[z] / k; total += a * here[z] / k; }
    }
    const list = Object.keys(n).sort((a, b) => n[b] - n[a]).map(k => [ZONES[k], n[k] / total]);
    dom.set(c.id, list.length ? list : null);
    return dom.get(c.id);
  }
  function rawZone(ll) {
    const { w, h, s } = CLIM.grid;
    const lon = ((ll[0] + 180) % 360 + 360) % 360, lat = Math.max(-89.99, Math.min(89.99, ll[1]));
    return Number(s[Math.floor((90 - lat) / 180 * h) * w + Math.floor(lon / 360 * w)]) || 0;
  }
  MODES.push({
    id: "climate", noRows: true, tapInfo: true, label: "Climate zones", title: "Climate zones · Köppen-Geiger",
    legend: [{ key: "z", label: "Climate zones", color: "transparent" }],
    get header() {
      return `<ul class="clim-legend">${ZONES.slice(1).map(z => `<li><i style="background:${z.c}"></i><span>${esc(z.n)}<small>${esc(z.d)}</small></span></li>`).join("")}</ul>`;
    },
    classify: c => (c ? "z" : null),
    shade: () => "transparent",
    value: c => { const z = mainZones(c); if (!z) return null; const [a, b] = z; return `Mostly ${a[0].n.toLowerCase()}` + (b && b[1] >= 0.15 ? `, partly ${b[0].n.toLowerCase()}` : ""); },
    hover(ll, c) { const z = climateAt(ll); return `${c ? `<strong>${esc(c.name)}</strong><br>` : ""}<span class="tt-value tt-clim">${z ? `<i style="background:${z.c}"></i>${esc(z.n)}: ${esc(z.d.toLowerCase())}` : "Climate: no data"}</span>`; },
    note: "The five main climate groups of the Köppen-Geiger system. Hover or tap anywhere to see the zone there; a country's card names its main zone. Map: Beck et al. 2018 (CC BY 4.0).",
  });
  // search "climate zones" still works (v10.js)
  window.CLIMATE_ZONES = { set: on => { if (on) APP.setMode("climate"); }, get on() { return climShown(); } };
  document.addEventListener("atlas:mode", () => APP.redrawLayers());

  whenApp(() => {
    APP.addLayer(drawClimate);
  });
})();
