/* v0.13: every map as a list. Number maps become a ranking, the others are grouped by legend colour.
   Opens from the legend ("See the list"), the ⋮ menu, search, or the rank on the country card. */
window.LIST = (() => {
  const esc = s => Card.esc(s);
  const v07 = c => window.V07?.[c.id] || {}, v09 = c => window.V09?.[c.id] || {};
  const view = m => m.id;
  // the number behind each map; dir 1 = highest first, -1 = lowest first
  const NUM = {
    population: [c => c.population, 1], age: [c => c.median_age, 1], life: [c => c.life_expectancy, 1], fert: [c => c.fertility, 1], sex: [c => c.sex_ratio, 1], rain: [c => c.climate?.rain?.[MONTH], 1], urban: [c => c.urban_pct, 1], capital: [c => v07(c).capshare, 1],
    gdp: [(c, m) => (/PPP/.test(m.title) ? v07(c).gdpppp : c.gdp_pc_usd), 1], growth: [c => v09(c).growth10, 1], hdi: [c => c.hdi, 1], inflation: [c => c.inflation_pct, 1], gini: [c => c.gini, 1],
    democracy: [c => c.democracy, 1], corruption: [c => c.cpi, 1], lgbt: [c => c.lgbt, 1], "lgbt-att": [c => v09(c).att, 1], safety: [c => v07(c).homicide, 1], air: [c => c.pm25, 1],
    budget: [c => c.budget_eur, -1], friendly: [c => c.friendly, 1],
    weather: [c => CLIMATE.temp(c), 1], sun: [c => CLIMATE.sunDay(c), 1], season: [c => SEASON.score(c, MONTH), 1],
  };
  const numOf = m => { const n = NUM[view(m)] || (m.num && [m.num, m.dir]); return n && { get: c => (window.YEARS?.active(m) ? YEARS.valueOf(m, c) : n[0](c, m)), dir: n[1] }; };
  // ties share a place
  function ranking(m) {
    const n = numOf(m); if (!n) return null;
    const all = Object.values(COUNTRIES).map(c => ({ c, v: n.get(c) })).filter(x => x.v != null && m.classify(x.c) != null).sort((a, b) => (b.v - a.v) * n.dir || a.c.name.localeCompare(b.c.name));
    all.forEach((x, i) => { x.r = i && all[i - 1].v === x.v ? all[i - 1].r : i + 1; });
    return all;
  }
  const COARSE = new Set(["friendly", "season"]);   // our own rough scores: a rank would pretend to be exact
  function rankHtml(m, c) {
    if (!window.APP || COARSE.has(view(m))) return "";
    const all = ranking(m), me = all?.find(x => x.c.id === c.id);
    return me ? `<button type="button" class="am-rank" data-list title="See the whole list"><b>#${me.r}</b> of ${all.length}${numOf(m).dir < 0 ? `, ${m.rankNote || (m.id === "budget" ? "cheapest" : "lowest") + " first"}` : ""} ›</button>` : "";
  }

  let keepY = 0;   // v0.19.2: phones: Back on a country opened from the list returns to the same place in the list
  let el = null, region = "", up = false, query = "";
  const phone = () => innerWidth <= 760;
  function build() {
    el = document.createElement("aside");
    el.id = "list-panel"; el.className = "list-panel"; el.hidden = true; el.setAttribute("aria-label", "Countries as a list");
    document.querySelector(".map-wrap").appendChild(el);
    el.addEventListener("click", ev => {
      const b = ev.target.closest("[data-go], [data-close], [data-sort], [data-reg]");
      if (!b) return;
      if (b.dataset.go) { const small = phone(); if (small) { keepY = el.querySelector(".lp-rows").scrollTop; close(); } APP.select(b.dataset.go, { zoomIn: true }); if (small) BACK.fromList(); }
      else if ("close" in b.dataset) close();
      else if ("sort" in b.dataset) { up = !up; render(); }
      else { region = b.dataset.reg; render(); }
    });
    el.addEventListener("input", ev => { if (ev.target.matches("input")) { query = ev.target.value; rows(); } });
    document.addEventListener("atlas:mode", () => { up = false; if (!el.hidden) (APP.state.mode.noRows || APP.state.mode.hidden ? close : render)(); });
  }
  const REGIONS = ["Africa", "Americas", "Asia", "Europe", "Oceania"];
  function render() {
    const m = APP.state.mode, n = numOf(m);
    el.innerHTML = `<header><h2>${esc(m.listTitle || m.title)}</h2><button type="button" class="card-close" data-close aria-label="Close list">×</button></header>
      <div class="lp-tools"><input type="search" placeholder="Filter…" aria-label="Filter countries" value="${esc(query)}">${n ? `<button type="button" class="btn" data-sort title="Turn the order around" aria-label="Turn the order around">${up ? "↑" : "↓"}</button>` : ""}</div>
      <div class="lp-regs">${["", ...REGIONS].map(r => `<button type="button" data-reg="${r}" class="${r === region ? "on" : ""}" aria-pressed="${r === region}">${r || "World"}</button>`).join("")}</div>
      <div class="lp-rows"></div>`;
    rows();
  }
  function rows() {
    const m = APP.state.mode, n = numOf(m), hl = APP.state.highlight, box = el.querySelector(".lp-rows"); if (!box) return;
    const q = query.trim().toLowerCase();
    const ok = c => (!region || c.region === region) && (!q || c.name.toLowerCase().includes(q)) && (hl == null || (m.matches ? m.matches(c, hl) : m.classify(c) === hl));
    const row = (c, lead, val, w) => `<button type="button" class="lp-row${c.id === APP.state.selected ? " on" : ""}" data-go="${c.id}"><span class="lp-n">${lead}</span><span class="lp-f">${c.flag || ""}</span><span class="lp-c">${esc(c.name)}${c.visited ? `<i class="lp-been" title="Visited"></i>` : ""}</span><span class="lp-v">${esc(val)}</span>` +
      (w == null ? "" : `<span class="lp-bar"><i style="width:${w.toFixed(1)}%;background:${APP.colorOf(m, c)}"></i></span>`) + `</button>`;
    let html = "", count = 0;
    if (n) {
      let all = ranking(m);
      const max = Math.max(...all.map(x => Math.abs(x.v)), 1e-9);
      if (up) all = all.slice().reverse();
      all = all.filter(x => ok(x.c)); count = all.length;
      html = all.map(x => row(x.c, x.r, short(m, x.c, x.v), Math.max(1, Math.abs(x.v) / max * 100))).join("");
    } else {
      const groups = d3.group(Object.values(COUNTRIES).filter(ok).sort((a, b) => a.name.localeCompare(b.name)), c => m.classify(c) ?? null);
      html = m.legend.filter(l => groups.get(l.key)).map(l => { const g = groups.get(l.key); count += g.length;
        return `<h3><span class="sw" style="background:${l.color}"></span>${esc(l.label)}<span>${g.length}</span></h3>` + g.map(c => row(c, "", detail(m, c, l))).join(""); }).join("");
    }
    box.innerHTML = (hl != null ? `<p class="small lp-hl">Showing only the highlighted group: ${esc(m.legend.find(l => l.key === hl)?.label || hl.split("/").pop())}.</p>` : "") + (html || `<p class="small lp-hl">No countries match.</p>`);
  }
  // the value without the extras that belong on the card
  function short(m, c, v) {
    const k = view(m);
    if (m.listText) return m.listText(c, v);
    if (k === "gdp") return "$" + Math.round(v).toLocaleString("en-US");
    if (k === "season") return SEASON.level(v)[1];
    if (k === "population") return v >= 1e9 ? (v / 1e9).toFixed(2) + " bn" : v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + " m" : Math.round(v / 1e3) + " k";
    if (k === "fert") return v.toFixed(2);
    if (k === "sex") return v.toFixed(1);
    if (k === "rain") return `${Math.round(v)} mm`;
    if (["weather", "sun"].includes(k)) return k === "sun" ? `${v.toFixed(1)} h` : `${v.toFixed(1)} °C`;
    if (["lgbt-att", "capital"].includes(k)) return Math.round(v) + "%";
    if (k === "growth") return `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
    if (k === "safety") return String(v);
    return String(m.value(c) ?? "").split(" · ")[0].replace(/ per day$/, "").replace(/ \(.*$/, "").replace(/ \/ 1(00)?$/, "").replace(/ years$/, "");
  }
  function detail(m, c, l) {
    const v = String(m.value(c) ?? "");
    if (v === l.label || !v) return "";
    if (m.id.startsWith("visa-")) { const d = v.match(/(\d+) days/); return d ? d[1] + " days" : ""; }
    if (m.detail) return m.detail(c);
    if (m.id === "english") return ENGLISH_SPOKEN.detail(c);
    if (m.id === "plugs") return c.plugs?.join(", ") || "";
    if (m.id === "politics") return c.ruling || "";
    if (m.id === "langfamily") return c.main_lang || "";
    if (m.id === "timezone") return TZ.utc(c.utc_jan);
    return "";
  }
  function open(again) {
    if (!el) build();
    if (APP.state.mode.noRows || APP.state.mode.hidden) APP.setMode("population");
    if (phone() && APP.state.selected) APP.select(null);
    if (again !== true) query = ""; el.hidden = false; document.body.classList.add("list-open"); render();
    if (again === true) el.querySelector(".lp-rows").scrollTop = keepY; else el.querySelector(".lp-row.on")?.scrollIntoView({ block: "center" });
    if (!phone()) el.querySelector("input").focus();
  }
  function close() { if (el) el.hidden = true; document.body.classList.remove("list-open"); }
  document.addEventListener("click", ev => { if (ev.target.closest?.("[data-list]")) open(); });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && el && !el.hidden) { ev.stopImmediatePropagation(); close(); }
  }, true);
  // one country's value on one map, short enough for a line in the search list
  function answer(m, c) {
    const n = numOf(m), v = n?.get(c), l = m.legend.find(l => l.key === m.classify(c)), label = l?.label || "";
    if (n && v != null) return short(m, c, v);
    const d = l ? detail(m, c, l) : "";
    return [label, d && d !== label ? d : ""].filter(Boolean).join(" · ") || String(m.value(c) ?? "");
  }
  return { open, close, answer, rows: () => { if (el && !el.hidden) rows(); }, rankHtml, ranking, numOf, short };
})();
