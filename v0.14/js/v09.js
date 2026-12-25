/* v0.9 additions (data/v09.json, built by scripts/build_v09.py). Loaded after v07maps.js, before app.js.
   - GDP per capita with a switch between market rates and PPP (replaces "GDP per person" + "Wealth per person (PPP)")
   - Economic growth: 10-year average (World Bank)
   - LGBTQ+ acceptance by public opinion (polls, gaps filled with our estimate)
   - Indo-European split into its big branches on the language map, main language on the card
   - Easter egg: type "pride" for rainbow colours on the LGBTQ+ maps */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const D = {};
  const d = c => D[c.id] || {};
  const v07 = c => window.V07?.[c.id] || {};
  const band = (x, cuts) => { let i = 0; while (i < cuts.length && x >= cuts[i]) i++; return String(i); };
  const fmt$ = n => "$" + Math.round(n).toLocaleString("en-US");
  const est = `<span class="estimate">Estimate</span>`;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

  // ---- GDP per capita: one map, two ways of counting ------------------------------------------
  const gdp = MODES.find(m => m.id === "gdp");
  const ippp = MODES.findIndex(m => m.id === "gdpppp");
  if (ippp >= 0) MODES.splice(ippp, 1);
  if (window.X2_EXTRA_MODES?.Economy) X2_EXTRA_MODES.Economy = X2_EXTRA_MODES.Economy.filter(i => i !== "gdpppp");
  const BASIS = {
    nominal: { tab: "Market rates", title: "GDP per capita · US$ at market rates", cuts: [1500, 5000, 15000, 40000],
      labels: ["Under $1,500", "$1,500–5,000", "$5,000–15,000", "$15,000–40,000", "Over $40,000"],
      get: c => c.gdp_pc_usd, year: () => "", what: "Converted at market exchange rates: what the economy is worth in dollars." },
    ppp: { tab: "PPP", title: "GDP per capita · adjusted for local prices (PPP)", cuts: [5000, 15000, 30000, 50000],
      labels: ["Under $5,000", "$5,000–15,000", "$15,000–30,000", "$30,000–50,000", "Over $50,000"],
      get: c => v07(c).gdpppp, year: c => v07(c).gdpppp_y, what: "In international dollars: what the money buys locally, so poorer countries look less poor than at market rates." },
  };
  // v0.14.8: every region against the average of its own country (js/regions.js); countries themselves stay grey
  BASIS.within = { tab: "Vs average", title: "Wealth · compared with the country’s average", cuts: [.75, .9, 1.1, 1.25],
    labels: ["Over 25% below", "10–25% below", "About average", "10–25% above", "Over 25% above"], colors: ["#b5552b", "#e3a77c", "#efe8d6", "#6fb8a0", "#156650"],
    get: c => c.gdp_rel, year: () => "", what: "GDP per person in each state, province or region, compared with the average of its own country. Only for the six countries with regional figures." };
  let basis = BASIS[store("atlas.gdp")] ? store("atlas.gdp") : "nominal";
  function applyBasis() {
    if (!gdp) return;
    const b = BASIS[basis];
    gdp.label = "GDP per capita";
    gdp.title = b.title;
    gdp.greyNoData = true;
    gdp.within = basis === "within";
    gdp.noDataLabel = gdp.within ? "No regional figures" : undefined;
    gdp.legend = b.labels.map((label, i) => ({ key: String(i), label, color: b.colors?.[i] || `var(--dev-${i + 1})`, keep: gdp.within }));
    gdp.classify = c => (b.get(c) == null ? null : band(b.get(c), b.cuts));
    gdp.value = c => { const x = b.get(c);
      if (gdp.within) { const p = Math.round((x - 1) * 100), us = BASIS.nominal.get(c); return us == null ? null : fmt$(us) + (x == null ? "" : ` · ${p ? `${Math.abs(p)}% ${p > 0 ? "above" : "below"}` : "same as"} the country’s average`); }
      if (x == null) return null; const o = BASIS[basis === "ppp" ? "nominal" : "ppp"].get(c);
      return `${fmt$(x)}${b.year(c) ? ` (${b.year(c)})` : ""}${o != null ? ` · ${basis === "ppp" ? "market rates" : "PPP"} ${fmt$(o)}` : ""}`; };
    gdp.header = `<div class="seg" role="group" aria-label="How to count">${Object.entries(BASIS).map(([k, x]) =>
      `<button type="button" data-gdp="${k}" class="${k === basis ? "on" : ""}" aria-pressed="${k === basis}">${x.tab}</button>`).join("")}</div>`;
    gdp.note = b.what;
    if (window.MAP_INFO) MAP_INFO.gdp = basis === "ppp"
      ? { what: "Economic output per person, adjusted for local prices (what money actually buys).", src: "World Bank, NY.GDP.PCAP.PP.CD (CC BY 4.0)", url: "https://data.worldbank.org/indicator/NY.GDP.PCAP.PP.CD", ed: "Latest year, mostly 2025", taken: "2026-12-15" }
      : { what: "Economic output per person in US dollars (market rates).", src: "World Bank, NY.GDP.PCAP.CD (CC BY 4.0)", url: "https://data.worldbank.org/indicator/NY.GDP.PCAP.CD", ed: "Latest year, mostly 2025", taken: "2026-12-08" };
  }
  applyBasis();
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-gdp]");
    if (!b || b.dataset.gdp === basis) return;
    basis = b.dataset.gdp; store("atlas.gdp", basis);
    applyBasis();
    window.APP?.refresh();
  });

  // ---- Economic growth, 10-year average -------------------------------------------------------
  MODES.push({
    id: "growth", label: "Economic growth", title: "Average yearly economic growth, 2016–2025", filterable: true, greyNoData: true,
    legend: [["0", "Shrinking", "var(--grow-1)"], ["1", "0–1.5% a year", "var(--grow-2)"], ["2", "1.5–3%", "var(--grow-3)"], ["3", "3–5%", "var(--grow-4)"], ["4", "Over 5%", "var(--grow-5)"]]
      .map(([key, label, color]) => ({ key, label, color })),
    classify: c => (d(c).growth10 == null ? null : d(c).growth10 < 0 ? "0" : String(1 + Number(band(d(c).growth10, [1.5, 3, 5])))),
    value: c => (d(c).growth10 == null ? null : `${d(c).growth10 > 0 ? "+" : ""}${d(c).growth10.toFixed(1)}% a year on average (${d(c).growth10_y})`),
    note: "Real GDP growth (after inflation), averaged over ten years so one boom or crisis year (like 2020) doesn't dominate.",
  });

  // ---- LGBTQ+ acceptance: public opinion ------------------------------------------------------
  const ATT = [["0", "Very low · under 15% back same-sex marriage", "var(--div-neg-3)"], ["1", "Low · 15–35%", "var(--div-neg-1)"], ["2", "Divided · 35–55%", "var(--div-mid)"],
    ["3", "Mostly accepting · 55–70%", "var(--div-pos-1)"], ["4", "Very accepting · over 70%", "var(--div-pos-2)"]];
  const attText = c => { const x = d(c); if (x.att == null) return null;
    return x.att_est ? `About ${x.att}% back same-sex marriage (our estimate)` : `${x.att}% back same-sex marriage (${x.att_src}, ${x.att_y})`; };
  MODES.push({
    id: "lgbt-att", label: "LGBTQ+ acceptance", title: "LGBTQ+ acceptance · what people think", filterable: true, greyNoData: true,
    legend: ATT.map(([key, label, color]) => ({ key, label, color })),
    classify: c => (d(c).att == null ? null : band(d(c).att, [15, 35, 55, 70])),
    value: attText,
    note: "Share of people who support same-sex marriage in the latest national poll (Ipsos, Pew, Eurobarometer, AmericasBarometer and others, as collected on Wikipedia). About half the countries have no poll: there the value is our own estimate from laws, neighbours and region, shown as “estimate” on the card. Attitudes in big cities are often much more open.",
  });
  const lg = MODES.find(m => m.id === "lgbt");
  if (lg) lg.label = "LGBTQ+ laws";
  if (window.X2_EXTRA_MODES) {
    X2_EXTRA_MODES.Safety = [...(X2_EXTRA_MODES.Safety || []), "lgbt-att"];
    X2_EXTRA_MODES.Economy = [...(X2_EXTRA_MODES.Economy || []), "growth"];
  }

  // ---- Easter egg: rainbow colours on the LGBTQ+ maps (type "pride") ---------------------------
  // v0.10: softer rainbow (Malte: the full-strength colours were too strong)
  const RAINBOW = ["#e58a84", "#f0b277", "#ecd682", "#8cc497", "#86a9df", "#ad8cc8"];
  let pride = false;
  const orig = new Map();
  function setPride(on) {
    pride = on;
    for (const id of ["lgbt", "lgbt-att"]) {
      const m = MODES.find(x => x.id === id);
      if (!m) continue;
      const L = m.legend.filter(l => !l.keep);   // not the extra rows for US states
      if (!orig.has(id)) orig.set(id, L.map(l => l.color));
      // laws map lists best first; acceptance lists worst first. Rainbow runs red -> violet from worst to best.
      const n = L.length, worstFirst = id === "lgbt-att";
      L.forEach((l, i) => { l.color = on ? RAINBOW[Math.round((worstFirst ? i : n - 1 - i) * (RAINBOW.length - 1) / (n - 1))] : orig.get(id)[i]; });
      m.footer = on ? `<p class="note pride-note">🏳️‍🌈 Pride colours! Type “pride” again to switch back.</p>` : "";
    }
    document.documentElement.classList.toggle("pride", on);
    window.APP?.refresh();
  }
  let typed = "";
  document.addEventListener("keydown", ev => {
    if (ev.target.closest?.("input, select, textarea")) return;
    typed = (typed + (ev.key || "")).slice(-5).toLowerCase();
    if (typed === "pride") { typed = ""; const on = !pride; setPride(on); if (on && !/^lgbt/.test(window.APP?.state.mode.id || "")) APP.setMode("lgbt-att"); }
  });
  // phones have no keyboard: tap the rainbow-free legend title five times quickly on an LGBTQ+ map
  let taps = [];
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.("#legend h2") || !/^lgbt/.test(window.APP?.state.mode.id || "")) return;
    const now = Date.now(); taps = [...taps.filter(t => now - t < 2500), now];
    if (taps.length >= 5) { taps = []; setPride(!pride); }
  });

  // ---- Language map: split Indo-European into branches with more than 5 countries ---------------
  const lf = MODES.find(m => m.id === "langfamily");
  if (lf) {
    const IE = "Indo-European";
    const branch = c => (c.lang_branch || "").replace(/ \(creole\)$/, "");
    const IE_COL = { Romance: "#3b6fb6", Germanic: "#173a6e", Slavic: "#8db7ea", "Indo-Aryan": "#6a5acd", other: "#c4d4ee" };
    let split = null;
    const splitOf = () => {
      if (split || !window.COUNTRIES) return split || [];
      const n = {};
      for (const c of Object.values(COUNTRIES)) if (c.lang_family === IE) n[branch(c)] = (n[branch(c)] || 0) + 1;
      split = Object.keys(n).filter(k => n[k] > 5).sort((a, b) => n[b] - n[a]);
      return split;
    };
    const ieKey = c => `${IE} · ${splitOf().includes(branch(c)) ? branch(c) : "other"}`;
    const desc = Object.getOwnPropertyDescriptor(lf, "legend");
    const familyLegend = () => (desc.get ? desc.get.call(lf) : desc.value);
    let legend = null;
    Object.defineProperty(lf, "legend", { configurable: true, get() {
      if (legend || !window.COUNTRIES) return legend || familyLegend();
      const rows = [];
      for (const l of familyLegend()) {
        if (l.key !== IE) { rows.push(l); continue; }
        for (const b of [...splitOf(), "other"]) rows.push({ key: `${IE} · ${b}`, label: b === "other" ? "Indo-European: other branches" : `Indo-European: ${b}`, color: IE_COL[b] || IE_COL.other });
      }
      return (legend = rows);
    } });
    const oldClassify = lf.classify, oldChildren = lf.children, oldMatches = lf.matches, oldShade = lf.shade;
    lf.classify = c => (c.lang_family === IE ? ieKey(c) : oldClassify(c));
    lf.children = parent => {
      if (!parent.startsWith(IE + " · ")) return oldChildren ? oldChildren(parent) : [];
      if (!parent.endsWith(" · other")) return [];
      const n = {};
      for (const c of Object.values(COUNTRIES)) if (lf.classify(c) === parent) n[c.lang_branch] = (n[c.lang_branch] || 0) + 1;
      return Object.keys(n).length > 1 ? Object.keys(n).sort((a, b) => n[b] - n[a]).map(k => ({ key: `${parent}/${k}`, label: k, count: n[k] })) : [];
    };
    lf.matches = (c, key) => {
      const [p, sub] = key.split("/");
      if (!p.startsWith(IE + " · ")) return oldMatches ? oldMatches(c, key) : oldClassify(c) === key;
      return lf.classify(c) === p && (sub == null || c.lang_branch === sub);
    };
    lf.shade = c => (c.lang_family === IE ? lf.legend.find(l => l.key === ieKey(c))?.color : oldShade ? oldShade(c) : null);
    // the card's "this map" box: main language and its family
    lf.value = c => (c.lang_family ? `${c.main_lang ? c.main_lang + " · " : ""}${c.lang_family}${c.lang_branch && c.lang_branch !== c.lang_family ? ` (${c.lang_branch})` : ""}` : null);
    lf.note = "Family of the most spoken language. Indo-European is split into its branches that cover more than 5 countries. Click ▸ to split the other families. Grey = smaller families.";
  }

  // ---- card rows ----------------------------------------------------------------------------
  const wrap = (title, fn) => { const s = Card.SECTIONS.find(x => x.title === title); if (s) { const b = s.rows; s.rows = c => fn(c, b(c)); } };
  wrap("Safety", (c, r) => (d(c).att != null && window.ACTIVE_MODE?.id !== "lgbt-att" ? [...r, ["LGBTQ+ attitudes", esc(attText(c).replace(/ \(our estimate\)$/, "")) + (d(c).att_est ? est : "")]] : r));
  wrap("Economy & population", (c, r) => {
    r = r.map(x => (x && x[0] === "GDP per person (PPP)" ? ["GDP per capita (PPP)", x[1]] : x));
    return d(c).growth10 != null ? [...r, ["Growth, 10-year average", `${d(c).growth10 > 0 ? "+" : ""}${d(c).growth10.toFixed(1)}% a year <span class="small">(${d(c).growth10_y}, World Bank)</span>`]] : r;
  });

  if (window.MAP_INFO) Object.assign(MAP_INFO, {
    growth: { what: "Average yearly growth of the economy after inflation, over the last ten years.", src: "World Bank, NY.GDP.MKTP.KD.ZG (CC BY 4.0)", url: "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG", ed: "2016–2025", taken: "2026-12-17" },
    "lgbt-att": { what: "How accepting people are of LGBTQ+ people, measured by support for same-sex marriage.", src: "National polls as listed on Wikipedia, “Public opinion of same-sex marriage” (CC BY-SA 4.0)", url: "https://en.wikipedia.org/wiki/Public_opinion_of_same-sex_marriage", ed: "Latest poll per country, 2006–2025; estimates for the rest", taken: "2026-12-17" },
  });

  // v0.14: "Your maps": the favourite maps, one tap away under the top bar (was "For you", picked from interests)
  function forYou() {
    const bar = document.querySelector(".topbar");
    if (!bar || !window.APP) return setTimeout(forYou, 200);
    let row = document.getElementById("foryou");
    if (!row) { row = document.createElement("nav"); row.id = "foryou"; row.className = "foryou"; row.setAttribute("aria-label", "Your favourite maps"); bar.appendChild(row); }
    const cur = APP.state.mode.id;
    row.innerHTML = `<span class="fy-label">Your maps</span>` +
      FAMILIES.favs().map(id => `<button type="button" class="fy-chip ${id === cur ? "on" : ""}" data-fy="${id}">${esc(FAMILIES.shortName(id))}</button>`).join("") +
      `<button type="button" class="fy-chip fy-edit" data-settings="favs">Edit</button>` +
      `<span class="fy-tools"><button type="button" class="fy-chip" data-tool="compare">Compare</button><button type="button" class="fy-chip" data-tool="quiz">Quiz</button><button type="button" class="fy-chip" data-tool="surprise" title="Open a country you haven't been to (R)">Surprise me</button></span>`;
  }
  document.addEventListener("click", ev => {
    const tool = ev.target.closest?.("[data-tool]")?.dataset.tool;
    if (tool) return tool === "compare" ? COMPARE.open() : tool === "quiz" ? QUIZ.open() : EXPLORE.surprise();
    const b = ev.target.closest?.("[data-fy]");
    if (b) APP.setMode(b.dataset.fy);
  });
  document.addEventListener("atlas:favs", () => forYou());
  document.addEventListener("atlas:mode", () => forYou());
  forYou();

  fetch("data/v09.json").then(r => r.json()).then(x => {
    Object.assign(D, x);
    const go = () => (window.APP ? APP.refresh() : setTimeout(go, 200));
    go();
  }).catch(() => {});
  window.V09 = D;
})();
