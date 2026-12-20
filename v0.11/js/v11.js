/* v0.11: Religion and Language can switch their subgroups off and on.
   "Main groups" colours every country by its religion / language family only;
   "With branches" is the v0.9/v0.10 look (shades per branch, Indo-European split, ▸ in the legend).
   Saved per map in localStorage atlas.sub.<map id>. */
(() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const TOGGLES = {};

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
    document.addEventListener("atlas:here", ev => {
      const p = window.APP?.placeAt?.(ev.detail), c = p && COUNTRIES[p.id];
      if (!c || p.jan == null || !window.TZ_FROM) return;
      here = { ref: p.jan, name: c.name + (p.zoned ? ` (${TZ.utc(p.jan)})` : ""), here: true };
      use("here");
    });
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
  const NAMES = { plain: "Plain", physical: "Landscape", unions: "Visa zones", weather: "Temperature & rain", fx: "Exchange rate",
    usdeur: "Dollars & euros", english: "English", friendly: "Friendliness", politics: "Left or right", gini: "Inequality",
    gdp: "Wealth (GDP)", growth: "Growth", hdi: "Quality of life", currency: "Currencies" };
  for (const [id, name] of Object.entries(NAMES)) {
    const m = MODES.find(x => x.id === id);
    if (m) Object.defineProperty(m, "label", { configurable: true, get: () => name, set: () => {} });
  }
  window.V09_GROUPS = () => {
    const have = new Set(MODES.map(m => m.id));
    return [
      ["World", ["visited", "plain", "political", "physical"]],
      ["Before you go", [...MODES.filter(m => m.id.startsWith("visa-p")).map(m => m.id), "unions", "risk", "vaccines"]],
      ["Safety", ["safety", "lgbt", "air", "water"]],
      ["Weather", ["weather", "sun", "climate"]],
      ["Money", ["budget", "fx", "tipping", "usdeur", "pay"]],
      ["On the ground", ["plugs", "drive", "rides", "english", "timezone"]],
      ["People & culture", ["langfamily", "religion", "friendly"]],
      ["Population", ["population", "age", "life", "urban"]],
      ["Politics", ["democracy", "corruption", "politics", "gini"]],
      ["Economy", ["gdp", "growth", "hdi", "inflation", "currency"]],
    ].map(([g, ids]) => [g, ids.filter(i => have.has(i))]);
  };
})();
