/* v0.13: two or three countries side by side: size, months, safety, costs, people, politics. Opens from the card, the ⋮ menu
   or search; the address (#compare=DEU.THA) can be shared. Every row comes from the maps, so the numbers and colours match. */
window.COMPARE = (() => {
  const esc = s => Card.esc(s);
  const linked = location.hash.match(/compare=([A-Z.]+)/)?.[1];   // read before app.js rewrites the address
  let ids = [], dlg = null;
  const mode = id => MODES.find(m => m.id === id);
  // [map, label, which end is better: 1 high, -1 low, 0 neither]
  const GROUPS = [
    ["Safety and health", [["safety", "Homicides per 100,000", -1], ["lgbt", "LGBTQ+ laws", 1], ["vaccines", "Vaccines", 0], ["air", "Air pollution (PM2.5)", -1]]],
    ["Everyday life", [["friendly", "Friendly to visitors", 0], ["english", "Speak English", 1], ["religion", "Religion", 0], ["langfamily", "Language family", 0], ["drive", "Driving side", 0], ["tipping", "Tipping", 0], ["pay", "Paying", 0]]],
    ["People", [["population", "Population", 0], ["age", "Median age", 0], ["sex", "Men per 100 women", 0], ["life", "Life expectancy", 1], ["hdi", "Quality of life (HDI)", 1]]],
    ["Politics and economy", [["democracy", "Democracy", 1], ["corruption", "Clean politics (CPI)", 1], ["politics", "Government", 0], ["gdp", "GDP per capita", 0], ["growth", "Growth per year", 0], ["inflation", "Inflation", 0]]],
  ];

  function defaults() {
    const p = PROFILE.data, home = p.home || p.passports?.[0], out = [APP.state.selected, home, ...(p.visited || []), "THA", "DEU", "JPN"].filter(id => COUNTRIES[id]);
    return [...new Set(out)].slice(0, 2);
  }
  // short text and colour of one country on one map
  function cell(id, c) {
    const m = mode(id); if (!m) return null;
    const k = m.classify(c); if (k == null) return null;
    const n = LIST.numOf(m), num = n?.get(c);
    const text = id === "friendly" ? "●".repeat(c.friendly) + "○".repeat(5 - c.friendly) : id === "vaccines" ? (m.legend.find(l => l.key === k)?.label ?? "") : id === "politics" ? `${m.legend.find(l => l.key === k)?.label}`
      : n && num != null ? LIST.short(m, c, num) : m.legend.find(l => l.key === k)?.label || "";
    return { text, col: APP.colorOf(m, c), num };
  }
  const row = (label, cells) => (cells.some(Boolean) ? `<tr><th scope="row">${esc(label)}</th>${cells.map(x => `<td class="${x?.best ? "best" : ""}">${x ? x.html ?? `${x.col ? `<i style="background:${x.col}"></i>` : ""}${esc(x.text)}${x.sub ? `<small>${esc(x.sub)}</small>` : ""}` : `<span class="small">No data</span>`}</td>`).join("")}</tr>` : "");

  // real size: every outline drawn at the same scale, each seen straight from above
  function outlines(cs) {
    const W = 190, H = 130;
    const f = cs.map(c => {
      const fs = APP.featuresOf(c.id).filter(d => d.properties.part === c.id);
      // without far-away or tiny outlying islands, which would shrink everything else
      const polys = fs.flatMap(x => (x.geometry.type === "MultiPolygon" ? x.geometry.coordinates : [x.geometry.coordinates]).map(co => ({ type: "Polygon", coordinates: co })));
      const big = d3.greatest(polys, p => d3.geoArea(p)), mid = d3.geoCentroid(big);
      const near = polys.filter(p => { const d = d3.geoDistance(d3.geoCentroid(p), mid), a = d3.geoArea(p) / d3.geoArea(big); return d < .12 || (a > .01 && d < Math.max(.42, Math.sqrt(d3.geoArea(big)) * 1.1)); });
      return { type: "GeometryCollection", geometries: near };
    });
    const proj = g => d3.geoAzimuthalEqualArea().rotate(d3.geoCentroid(g).map(v => -v)).precision(.3);
    const scale = Math.min(...f.map(g => proj(g).fitExtent([[4, 4], [W - 4, H - 4]], g).scale()));
    return f.map((g, i) => {
      const p = proj(g).scale(scale).translate([0, 0]), path = d3.geoPath(p).digits(1), [[a, b], [c, d]] = path.bounds(g);
      return `<svg class="cmp-shape" viewBox="${((a + c) / 2 - W / 2).toFixed(1)} ${((b + d) / 2 - H / 2).toFixed(1)} ${W} ${H}" role="img" aria-label="Outline of ${esc(cs[i].name)}"><path d="${path(g)}"/>${c - a < 3 ? `<circle cx="${(a + c) / 2}" cy="${(b + d) / 2}" r="3"/>` : ""}</svg>`;
    });
  }
  const times = x => (x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? Math.round(x) : x.toFixed(1).replace(/\.0$/, ""));
  function sizeText(cs) {
    const s = cs.filter(c => c.area_km2).sort((a, b) => b.area_km2 - a.area_km2); if (s.length < 2) return "";
    const r = s[0].area_km2 / s[s.length - 1].area_km2;
    return r < 1.08 ? `${s[0].name} and ${s[s.length - 1].name} are about the same size.` : `${s[0].name} is ${times(r)} times the size of ${s[s.length - 1].name}. Outlines are drawn to the same scale.`;
  }

  function render() {
    const cs = ids.map(id => COUNTRIES[id]);
    const opts = sel => Object.values(COUNTRIES).sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    const shapes = outlines(cs), facts = cs.map(c => Object.fromEntries(GLANCE.facts(c).map(f => [f[0].replace(/^visa-p\d/, "visa"), f])));
    const fact = (k, label) => row(label, cs.map((c, i) => { const f = facts[i][k]; if (!f) return null; const m = mode(f[0]); return { text: f[2], sub: f[3], col: !["timezone", "english"].includes(k) && m ? APP.colorOf(m, c) : null }; }));
    const body = [["Your trip", fact("visa", "Visa") + fact("risk", "Travel advice") + withBest("budget", "Budget per day", -1, cs) +
      row("Best months", cs.map(c => (SEASON.best(c) ? { html: `<b>${esc(SEASON.best(c).text)}</b> <span class="small">in ${esc(c.climate.city)}</span>${SEASON.strip(c)}` } : null))) + fact("weather", `Now, in ${MONTHS[MONTH]}`) +
      fact("timezone", "Time now") + fact("plugs", "Your plug") + fact("water", "Tap water") + fact("english", "Language")],
    ...GROUPS.map(([g, rows]) => [g, rows.map(([id, label, dir]) => withBest(id, label, dir, cs)).join("")])];
    dlg.innerHTML = `<div class="settings cmp" style="--n:${cs.length}">
      <button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2>Compare countries</h2>
      <table><thead><tr><td></td>${cs.map((c, i) => `<th scope="col"><div class="cmp-head">${shapes[i]}<div class="cmp-pick"><span>${c.flag || ""}</span><label class="cmp-sel"><b aria-hidden="true">${esc(c.name)}</b><select data-i="${i}" aria-label="Country ${i + 1}">${opts(c.id)}</select></label>${cs.length > 2 ? `<button type="button" class="cmp-x" data-drop="${i}" aria-label="Remove ${esc(c.name)}">×</button>` : ""}</div></div></th>`).join("")}</tr></thead>
      <tbody><tr class="cmp-size"><td colspan="${cs.length + 1}">${esc(sizeText(cs))}</td></tr></tbody>
      ${body.map(([g, r]) => `<tbody><tr class="cmp-g"><th colspan="${cs.length + 1}" scope="colgroup">${esc(g)}</th></tr>${r}</tbody>`).join("")}</table>
      <div class="cmp-foot">${cs.length < 3 ? `<button type="button" class="btn" data-add>＋ Add a country</button>` : ""}<button type="button" class="btn primary" data-copy>Share this comparison</button><span class="small">✓ marks the better value where one is clearly better.</span></div></div>`;
  }
  function withBest(id, label, dir, cs) {
    const cells = cs.map(c => cell(id, c));
    if (dir && cells.every(x => x?.num != null)) {
      const top = dir > 0 ? Math.max(...cells.map(x => x.num)) : Math.min(...cells.map(x => x.num)), rest = cells.map(x => x.num);
      // only when it really stands out, not for 81 against 82
      if (Math.max(...rest) - Math.min(...rest) > Math.abs(top) * .1) cells.forEach(x => { x.best = x.num === top; });
    }
    return row(label, cells);
  }

  function open(list) {
    ids = [...new Set([...(list || []), ...defaults()])].filter(id => COUNTRIES[id]).slice(0, Math.max(2, Math.min(3, (list || []).length)));
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "compare"; dlg.className = "x2-dialog wide"; dlg.setAttribute("aria-label", "Compare countries");
      document.body.appendChild(dlg);
      dlg.addEventListener("change", ev => { const i = ev.target.dataset.i; if (i == null) return; ids[+i] = ev.target.value; const y = dlg.scrollTop; render(); dlg.scrollTop = y; dlg.querySelector(`select[data-i="${i}"]`).focus(); });
      dlg.addEventListener("click", async ev => {
        const b = ev.target.closest("[data-close],[data-drop],[data-add],[data-copy]"); if (!b) return;
        if ("close" in b.dataset) dlg.close();
        if ("drop" in b.dataset) { ids.splice(+b.dataset.drop, 1); render(); }
        if ("add" in b.dataset) { ids.push([...defaults(), ...(PROFILE.data.visited || []), "THA", "DEU", "JPN", "BRA"].find(id => COUNTRIES[id] && !ids.includes(id))); render(); dlg.querySelector("select[data-i='2']").focus(); }
        if ("copy" in b.dataset) EXPLORE.share({ title: ids.map(i => COUNTRIES[i].name).join(" or ") + "? Compared on Travel Atlas", url: location.origin + location.pathname + "#compare=" + ids.join(".") }, b);
      });
    }
    render(); dlg.scrollTop = 0;
    if (!dlg.open) dlg.showModal();
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-compare]"); if (!b) return;
    const home = PROFILE.data.home || PROFILE.data.passports?.[0], id = b.dataset.compare;
    open([id, ...(home !== id ? [home] : [])].filter(Boolean));
  });
  const go = (list, tries = 0) => (document.documentElement.classList.contains("atlas-ready") ? open(list.split(".").slice(0, 3)) : tries < 300 && setTimeout(() => go(list, tries + 1), 100));
  if (linked) go(linked);
  window.addEventListener("hashchange", () => { const l = location.hash.match(/compare=([A-Z.]+)/)?.[1]; if (l) go(l); });
  return { open };
})();
