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
})();
