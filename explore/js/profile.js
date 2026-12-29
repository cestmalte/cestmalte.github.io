/* Public version (cestmalte.eu/explore): the visitor's own passports, home country,
   visited countries and wonders. Everything is kept in this browser's localStorage,
   so nothing leaves the device and nothing has to be entered twice.
   Loaded after modes.js and card.js, before app.js; app.js calls PROFILE.apply(). */
window.PROFILE = (() => {
  const KEY = "worldmap.profile.v1";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  let p;
  try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { p = {}; }
  p = { passports: [], home: null, visited: [], parts: [], wonders: [], ...p };   // parts = territories ticked on their own (js/territories.js)
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } };

  // Public version: only data whose licence allows public (and commercial) reuse.
  // Dropped: Global Peace Index. Swapped: Equaldex -> Wikipedia LGBTQ+ laws, IQAir -> World Bank PM2.5,
  // EF English -> surveys, censuses and our own estimates (js/english.js).
  const DROP_MODES = ["peace"];
  const DROP_FIELDS = ["gpi", "gpi_rank", "english", "english_score", "english_official", "lgbt", "lgbt_legal", "lgbt_opinion", "lgbt_borrowed", "pm25"];
  for (let i = MODES.length - 1; i >= 0; i--) if (DROP_MODES.includes(MODES[i].id)) MODES.splice(i, 1);
  const RIGHTS = ["Same-sex relations legal", "Partnerships recognised", "Marriage", "Adoption", "Can serve in the military", "Anti-discrimination law", "Gender identity laws"];
  const swap = (id, patch) => { const m = MODES.find(x => x.id === id); if (m) Object.assign(m, patch); };
  swap("lgbt", {
    label: "LGBTQ+ laws", title: "LGBTQ+ rights in law · Wikipedia",
    legend: [
      { key: "0", label: "75–100: broad rights", color: "var(--div-pos-2)" },
      { key: "1", label: "55–74", color: "var(--div-pos-1)" },
      { key: "2", label: "35–54", color: "var(--div-mid)" },
      { key: "3", label: "Under 35", color: "var(--div-neg-1)" },
      { key: "4", label: "Same-sex relations are a crime, at least in part", color: "var(--div-neg-3)" },
    ],
    // the first of the 7 rights decides before the score does: a country can have other laws and still punish same-sex relations
    classify: c => (c.lgbt == null ? null : c.lgbt_rights[0] !== "Y" ? "4" : String(Math.min(3, 4 - [15, 35, 55, 75].filter(x => c.lgbt >= x).length))),
    value: c => (c.lgbt == null ? null : `${c.lgbt}/100 · ${[...c.lgbt_rights].filter(x => x === "Y").length} of 7 rights`),
    note: "Wikipedia, LGBTQ rights by country (CC BY-SA 4.0): share of 7 rights in law (legal relations, partnerships, marriage, adoption, military, anti-discrimination, gender identity). Countries that punish same-sex relations, everywhere or in some parts, have their own colour. Laws only, not public attitudes.",
  });
  swap("air", {
    label: "Air quality", title: "Air pollution (PM2.5) 2023 · World Bank",
    value: c => (c.pm25 == null ? null : `${c.pm25.toFixed(1)} µg/m³ · ${(c.pm25 / 5).toFixed(1)}× the WHO guideline`),
    note: "World Bank, PM2.5 mean annual exposure 2023 (Global Burden of Disease 2023, CC BY 4.0): average for the whole country, including desert dust. Cities and burning seasons can be much worse.",
  });
  window.CARD_FMT = {
    lgbt: c => `${c.lgbt}/100 <span class="small">${RIGHTS.filter((_, i) => c.lgbt_rights[i] === "Y").join(", ") || "none of the 7 rights"}</span>`,
    air: c => `${c.pm25.toFixed(1)} µg/m³ <span class="small">${(c.pm25 / 5).toFixed(1)}× WHO guideline, World Bank 2023</span>`,
    english: ENGLISH_SPOKEN.card,
  };

  let C = {}, VISA_ALL = null, WONDERS = [];
  const EXTRA = { HKG: "Hong Kong", MAC: "Macao" };   // passports/destinations that aren't separate countries
  const TOKEN = { F: "visa free", T: "eta", A: "visa on arrival", E: "e-visa", V: "visa required", N: "no admission", H: "home" };
  const nameOf = id => C[id]?.name || EXTRA[id] || id;
  let DEMONYM = {};
  const ppName = id => `${DEMONYM[id] || nameOf(id)} passport`;
  const flagOf = id => C[id]?.flag || (id === "HKG" ? "🇭🇰" : id === "MAC" ? "🇲🇴" : "");

  // ---- visa --------------------------------------------------------------
  function visaFor(pp, dest) {
    if (!VISA_ALL || !VISA_ALL.p[pp]) return null;
    const t = VISA_ALL.p[pp][VISA_ALL.idx[dest]];
    if (t == null) return null;
    return typeof t === "number" ? { status: "visa free", days: t } : { status: TOKEN[t] };
  }

  // ---- plugs: does the visitor's own plug fit? ----------------------------
  // Euro homes keep the researched rating (with traveller corrections); others get a socket-type rule.
  const ACCEPTS = { A: ["A", "B"], G: ["G"], I: ["I"], D: ["D"], M: ["M"], J: ["J"], L: ["L"], N: ["N"], H: ["H"], O: ["O"], K: ["K"], B: ["B"] };
  // Explore 2: the visitor can name their plug type in Settings (since v0.19.3 not in the welcome form); otherwise it comes from the home country
  const PLUG_TYPES = [["C/F", "C / F · Europe (two round pins)"], ["A", "A · USA, Canada, Japan (two flat pins)"], ["B", "B · USA, Canada (two flat + round pin)"],
    ["G", "G · UK, Ireland, Singapore, Malaysia"], ["I", "I · Australia, New Zealand, China"], ["D", "D · India (three large round pins)"],
    ["M", "M · South Africa"], ["H", "H · Israel"], ["J", "J · Switzerland"], ["K", "K · Denmark"], ["L", "L · Italy"], ["N", "N · Brazil"], ["O", "O · Thailand"]];
  function homePlug(h) {
    if (p.plug) return p.plug;
    if (!h?.plugs) return null;
    if (h.plug_fit_de === "yes") return "C/F";
    return ["G", "I", "A", "B", "D", "M", "J", "L", "N", "H", "O", "K"].find(t => h.plugs.includes(t)) || null;
  }
  function plugFit(plug, c) {
    if (!c.plugs || !plug) return null;
    const ok = ACCEPTS[plug] || [plug];
    const n = c.plugs.filter(t => ok.includes(t)).length;
    return n === c.plugs.length ? "yes" : n ? "hit" : "adapter";
  }

  // ---- money: everything relative to the home currency --------------------
  const fxOf = c => (c?.fx && c.fx.rate ? { rate: c.fx.rate, avg: c.fx.avg ?? c.fx.rate, code: c.fx.code } : null);

  function apply(COUNTRIES, wonders, BASE) {
    C = COUNTRIES; WONDERS = wonders;
    Object.values(C).forEach(c => {
      DROP_FIELDS.forEach(f => delete c[f]);
      if (c.lgbt_wiki != null) c.lgbt = c.lgbt_wiki;
      if (c.pm25_wb != null) c.pm25 = c.pm25_wb;
      ENGLISH_SPOKEN.apply(c);
    });
    const visitedW = new Set(p.wonders);
    WONDERS.forEach(w => { w.visited = visitedW.has(w.name); });
    return Promise.all([d3.json(BASE + "data/core/visa-all.json").catch(() => null), d3.json(BASE + "data/core/demonyms.json").catch(() => ({}))]).then(([v, dm]) => {
      DEMONYM = dm || {};
      if (v) { VISA_ALL = v; v.idx = Object.fromEntries(v.dest.map((d, i) => [d, i])); }
      configure();
    });
  }

  function configure() {
    const pps = p.passports.filter(Boolean);
    const home = C[p.home] || C[pps[0]] || null;

    // Visa fields on every country, read by the modes and the card
    for (const c of Object.values(C)) {
      delete c.visa_de; delete c.visa_pl; delete c.visa_de_sub; delete c.visa_pl_sub;
      delete c.moto; delete c.moto_note;   // the scooter estimate only fits a German licence
      pps.forEach((pp, i) => {
        c[`visa_p${i}`] = visaFor(pp, c.id);
        if (c.id === "CHN") c[`visa_p${i}_sub`] = ["HKG", "MAC"].map(d => ({ name: EXTRA[d], ...(visaFor(pp, d) || { status: "unknown" }) }));
      });
    }
    window.PASSPORT_ROWS = pps.map((pp, i) => [`p${i}`, `${flagOf(pp)} ${ppName(pp).replace(/ passport$/, "")}`]);

    // Modes: replace Malte's passports with the visitor's, drop the German-licence scooter mode
    for (let i = MODES.length - 1; i >= 0; i--) if (/^visa-|^moto$/.test(MODES[i].id)) MODES.splice(i, 1);
    const visaModes = (pps.length ? pps : [null]).map((pp, i) => ({
      id: `visa-p${i}`,
      label: pp ? ppName(pp) : "Choose your passport",
      title: pp ? `Visa · ${flagOf(pp)} ${ppName(pp)}` : "Visa · tap “Set up” to choose your passport",
      legend: VISA.legend,
      classify: c => VISA.key(c[`visa_p${i}`]),
      value: c => (pp ? VISA.text(c[`visa_p${i}`]) : "Tap “Set up” (top right) to choose your passport"),
      filterable: true,
      note: "Tourist stays, from Wikipedia (CC BY-SA). Check official sources before travel.",
    }));
    MODES.splice(0, 0, ...visaModes);  // visa first: the default view

    const visited = MODES.find(m => m.id === "visited");
    visited.title = "Where you've been";
    visited.note = "Open a country and tap “Mark as visited”. Your list stays on this device.";

    // Plugs
    const plug = homePlug(home);
    const plugs = MODES.find(m => m.id === "plugs");
    const plugSrc = p.plug ? "your setting" : home ? "from " + nameOf(home.id) : "";
    if (plug && plug !== "C/F") {
      for (const c of Object.values(C)) { c.plug_fit_de = plugFit(plug, c); delete c.plug_note; }
      PLUG.text = {
        yes: "Fits: every socket type here takes your plug",
        hit: "Hit and miss: some sockets fit, bring an adapter",
        adapter: "Adapter needed",
      };
      plugs.legend = plugs.legend.filter(l => l.key !== "mostly");
      plugs.note = `Your plug: type ${plug} (${plugSrc}). Change it in ⋯ → Settings. Estimate from the socket types each country uses (Wikipedia). Low voltage (100–127 V) is flagged on the card.`;
    }
    plugs.label = "Plugs";
    plugs.title = p.plug ? `Does your plug (type ${plug}) fit?` : home ? `Do plugs from ${nameOf(home.id)} fit?` : "Do your plugs fit?";
    window.PLUG_LABEL = plug ? `Your plug (${plug})` : "Your plug";

    // Time zone vs. home
    const tz = MODES.find(m => m.id === "timezone");
    // v0.11.1: compared with home, or with where you are now once you tap the locate button (APP / v10.js)
    const tzBase = tz.classify;
    const homeRef = { ref: home?.utc_jan ?? 0, name: home ? nameOf(home.id) : "UTC" };
    tz.label = "Time difference";
    const setTzRef = r => {
      const { ref, name } = r;
      tz.title = r.here ? `Time difference to where you are · ${name}` : `Time difference to ${name} today`;
      tz.classify = c => (c.utc_jan == null ? null : tzBase({ utc_jan: c.utc_jan - ref + 1 }));
      tz.value = c => (c.utc_jan == null ? null : `${TZ.utc(c.utc_jan)} · ${TZ.diff(c.utc_jan, ref, name)}`);
      window.TZ_REFS = [[ref, name, ""]];
    };
    setTzRef(homeRef);
    window.TZ_FROM = { home: homeRef, set: setTzRef };

    // Money: exchange rate and budget in the home currency
    const hfx = fxOf(home);
    if (hfx && hfx.code !== "EUR") {
      const code = hfx.code;
      for (const c of Object.values(C)) {
        const f = c.fx;
        if (!f) continue;
        if (f.code === code) { c.fx = { status: "euro", code, rate: 1 }; continue; }
        const cf = fxOf(c) || { rate: 1, avg: 1, code: "EUR" };
        const rate = cf.rate / hfx.rate, avg = cf.avg / hfx.avg;
        c.fx = { ...f, code: cf.code, rate, avg, change: rate / avg - 1, status: f.status === "euro" ? undefined : f.status,
          basis: "usual rate" };
        if (home.fx.status === "high-inflation") c.fx.status = "high-inflation", c.fx.inflation = home.fx.inflation;
      }
      const fxm = MODES.find(m => m.id === "fx");
      fxm.title = `${code} vs. usual rate`;
      fxm.legend = fxm.legend.map(l => (l.key === "euro" ? { ...l, label: `Uses the ${code}` } : l));
      fxm.note = `Your ${code} today vs. its usual rate (5-year or since-2024 average, via the euro). Rates of ${window.FX_DATE && window.FMT_DATE ? FMT_DATE(FX_DATE) : "7 Dec 2026"}.`;
      FX.rate = f => {
        const r = f.rate, d = r >= 100 ? 0 : r >= 10 ? 1 : r >= 1 ? 2 : 4;
        return `1 ${code} = ${r.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })} ${f.code}`;
      };
      const verdict = FX.verdict;
      FX.verdict = f => (f?.status === "euro" ? `Uses the ${code}` : verdict(f).replace(/^Euro /, `Your ${code} `));
      // budgets: local currency, € and the home currency
      const conv = eur => money(eur * hfx.rate, code);
      window.budgetText = c => {
        if (c.budget_eur == null) return null;
        const local = c.budget_local && c.budget_local.code !== code ? money(c.budget_local.amount, c.budget_local.code) + " · " : "";
        return `${local}${conv(c.budget_eur)}`;   // own currency only (v0.7: not always EUR)
      };
      const b = MODES.find(m => m.id === "budget");
      const cuts = [45, 65, 100, 150];
      b.legend = b.legend.map((l, i) => ({ ...l, label: i === 0 ? `Under ${conv(cuts[0])}` : i === 4 ? `Over ${conv(cuts[3])}` : `${conv(cuts[i - 1])} – ${conv(cuts[i])}` }));
      b.value = c => (c.budget_eur == null ? null : `${conv(c.budget_eur)} per day`);
    }
    // the card's own country is "home"
    for (const c of Object.values(C)) if (c.risk === "home") c.risk = "none";
  }

  // Explore 2: clearer group names (the question each group answers)
  const GROUP_NAMES = { "My travels": "Your travels", Entry: "Getting in", Safety: "Staying safe", Health: "Health", Weather: "Weather",
    Money: "Money", "On the ground": "Getting around", "People & culture": "People & culture", Politics: "Politics & society",
    Economy: "Economy", Population: "Population" };
  function groups(GROUPS) {
    // v0.9 (layout A): nine even groups; the "For you" picks live in a chip row under the top bar instead
    if (window.V09_GROUPS) return V09_GROUPS();
    const rec = window.X2?.recommended?.() || [];
    return (rec.length ? [["For you", rec], ...GROUPS] : GROUPS).map(([g, ids]) => {
      if (g === "For you") return [g, ids];
      const name = GROUP_NAMES[g] || g;
      if (g === "Entry") return [name, [...MODES.filter(m => m.id.startsWith("visa-p")).map(m => m.id), ...(window.X2_EXTRA_MODES?.Entry || [])]];
      return [name, [...ids.filter(i => i !== "moto" && !DROP_MODES.includes(i)), ...(window.X2_EXTRA_MODES?.[g] || [])]];
    });
  }

  // ---- visited ------------------------------------------------------------
  const TICK = d => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function badge(c, territory) {
    const at = territory ? "data-vpart" : "data-id";
    return c.visited
      ? `<button type="button" class="badge visit-toggle on" ${at}="${c.id}" aria-pressed="true" title="Been there. Tap to undo">${TICK("M5 12.5l4.5 4.5L19 7.5")}Visited</button>`
      : `<button type="button" class="badge visit-toggle" ${at}="${c.id}" aria-pressed="false" title="Mark as visited">${TICK("M12 5.500v13M5.500 12h13")}Visited</button>`;
  }
  function setVisited(ids) {
    p.visited = [...new Set(ids)].filter(id => C[id]);
    for (const c of Object.values(C)) c.visited = p.visited.includes(c.id);
    save();
    window.APP?.refresh();
    updateYou();
  }
  // v0.16: territories ticked on their own, when that is switched on in Settings
  function setParts(parts) {
    p.parts = [...new Set(parts)];
    save();
    window.APP?.refresh();
  }
  document.addEventListener("click", ev => {
    const t = ev.target.closest("[data-vpart]");
    if (t) {
      const part = t.dataset.vpart, card = document.getElementById("card"), top = card.scrollTop;
      setParts(p.parts.includes(part) ? p.parts.filter(x => x !== part) : [...p.parts, part]);
      card.scrollTop = top;
      return;
    }
    const b = ev.target.closest(".visit-toggle");
    if (!b) return;
    const id = b.dataset.id;
    setVisited(p.visited.includes(id) ? p.visited.filter(x => x !== id) : [...p.visited, id]);
  });
  function toggleWonder(w) {
    w.visited = !w.visited;
    p.wonders = WONDERS.filter(x => x.visited).map(x => x.name);
    save();
  }

  // ---- settings dialog ------------------------------------------------------
  function options(selected, { blank } = {}) {
    const ids = [...Object.keys(C).filter(id => VISA_ALL?.p[id] || !VISA_ALL), ...Object.keys(EXTRA).filter(id => VISA_ALL?.p[id])];
    ids.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    return (blank ? `<option value="">${blank}</option>` : `<option value="" disabled ${selected ? "" : "selected"}>Choose…</option>`) +
      ids.map(id => `<option value="${id}" ${id === selected ? "selected" : ""}>${esc(nameOf(id))}</option>`).join("");
  }
  function homeOptions(selected) {
    return `<option value="">Same as my passport</option>` + Object.values(C).sort((a, b) => a.name.localeCompare(b.name))
      .map(c => `<option value="${c.id}" ${c.id === selected ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }
  // v0.13: most people hold the passport of the region their device is set to, so that one is picked already
  function guess() {
    try {
      const r = navigator.languages.map(l => new Intl.Locale(l)).find(l => l.region)?.region || new Intl.Locale(navigator.language).maximize().region;
      const c = Object.values(C).find(x => x.iso2 === r);
      return c && VISA_ALL?.p[c.id] ? c.id : null;
    } catch { return null; }
  }
  // v0.19.3: fields most people don't need start as a small link. A tap opens the field, and choosing nothing closes it again
  const opener = (key, text, filled) => `<button type="button" class="link pp-add" data-opens="${key}" ${filled ? "hidden" : ""}>${text}</button>`;
  const addSecond = () => opener("second", "+ Add a second passport", p.passports[1]);
  function showField(box, key, on) {
    const field = box.querySelector(`[data-field="${key}"]`), select = field.querySelector("select");
    field.hidden = !on; box.querySelector(`[data-opens="${key}"]`).hidden = on;
    if (!on) return;
    select.focus();
    try { select.showPicker(); } catch { /* older browsers: the field is open, one more tap opens the list */ }
  }
  document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-opens]"); if (b) showField(b.parentNode, b.dataset.opens, true); });
  document.addEventListener("change", ev => { const f = ev.target.closest?.("[data-field]"); if (f && !ev.target.value) showField(f.parentNode, f.dataset.field, false); });
  function openSettings(first = false) {
    if (!first) return SETTINGS.open();   // v0.14: js/settings.js; what follows is the welcome form of the first visit
    let dlg = document.getElementById("settings");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "settings"; document.body.appendChild(dlg); }
    const otherHome = p.home && p.home !== p.passports[0] ? p.home : "";
    // one field: the flag, a small name and the choice in words, which may wrap; the real select lies invisibly on top of the box
    const field = (key, name, select, open = true) => `<label class="w-field" data-field="${key}" ${open ? "" : "hidden"}><span class="w-flag" aria-hidden="true"></span><span class="w-name">${name}<b aria-hidden="true"></b></span>${select}</label>`;
    dlg.innerHTML = `
      <form method="dialog" class="settings welcome">
        <img class="w-logo" src="icon.svg" alt="" width="56" height="56">
        <h2>Welcome to Travel Atlas</h2>
        <p class="w-lead">Choose your passport to see where you can go without a visa.</p>
        ${field("first", "Your passport", `<select name="pp0" required>${options(p.passports[0] || guess())}</select>`)}
        ${field("second", "Second passport", `<select name="pp1">${options(p.passports[1], { blank: "None" })}</select>`, !!p.passports[1])}
        <p class="small pp-warn" data-ppwarn hidden></p>
        ${field("home", "I live in", `<select name="home">${homeOptions(otherHome)}</select>`, !!otherHome)}
        ${opener("second", "+ Second passport", p.passports[1])}${opener("home", "I live elsewhere", otherHome)}
        <button type="submit" class="btn primary w-go" value="save">Show my map</button>
        <button type="button" class="w-skip" data-act="skip">Just look around</button>
        <p class="small w-foot">Saved on this device only. No account. <button type="button" class="link" data-act="privacy">Privacy</button></p>
      </form>`;
    const show = () => dlg.querySelectorAll(".w-field").forEach(l => {
      const s = l.querySelector("select");
      l.querySelector(".w-flag").textContent = flagOf(s.value) || ""; l.querySelector("b").textContent = s.selectedOptions[0]?.textContent || "";
    });
    dlg.querySelector("form").addEventListener("change", show); show();
    const f = dlg.querySelector("form");
    f.onsubmit = ev => {
      ev.preventDefault();
      const pp0 = f.pp0.value, pp1 = f.pp1.value;
      if (!pp0) { f.pp0.focus(); return; }
      const next = { passports: [pp0, pp1 && pp1 !== pp0 ? pp1 : null].filter(Boolean), home: f.home.value || (C[pp0] ? pp0 : "CHN") };
      const changed = JSON.stringify(next) !== JSON.stringify({ passports: p.passports, home: p.home });
      if (JSON.stringify(next.passports) !== JSON.stringify(p.passports)) delete p.riskSrc; // advice follows the new passport
      Object.assign(p, next);
      save();
      dlg.close();
      if (changed) location.reload();
    };
    dlg.querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
      const act = b.dataset.act;
      if (act === "skip") { p.skipped = true; save(); dlg.close(); window.V10?.toast("You can choose your passport any time with “Set up”."); }
      if (act === "privacy") { dlg.close(); window.X2?.about("privacy"); }
    });
    // Explore 2: warn when the two passports normally can't be held together
    const ppCheck = () => {
      const w = dlg.querySelector("[data-ppwarn]"), msg = window.X2?.dualWarning?.(f.pp0.value, f.pp1.value);
      w.hidden = !msg; w.innerHTML = msg || "";
    };
    f.pp0.onchange = f.pp1.onchange = ppCheck;
    ppCheck();
    dlg.oncancel = () => { if (first) { p.skipped = true; save(); } };
    if (first) dlg.dataset.required = "1"; else delete dlg.dataset.required;   // a stray click beside it doesn't count as skipping
    if (!dlg.open) dlg.showModal();
    f.pp0.focus();   // v0.10: start in the passport field (the Privacy link got the focus before)
  }

  // header button shows the chosen passport
  function updateYou() {
    const b = document.getElementById("you");
    if (!b) return;
    const pp = p.passports[0];
    // v0.7: the button is about where you've been, not your passport
    b.querySelector("span").innerHTML = pp ? `<b>${p.visited.filter(id => C[id]).length}</b> of ${Object.keys(C).length} visited` : "Set up your map";
  }

  // a shared visited list arrives as #visited=AAA.BBB
  // (app.js replaces the hash while it starts, so the link the page was opened with is kept here)
  const arrived = location.hash;
  function checkImport(hash = location.hash) {
    const m = hash.match(/[#&]visited=([A-Z.]*)/);
    if (!m) return;
    const ids = m[1].split(".").filter(id => C[id]);
    const parts = (hash.match(/&territories=([A-Z.]+)/)?.[1] || "").split(".").filter(x => x && window.TERR?.has(x));
    if (hash === location.hash) BACK.write(location.pathname);
    if (!ids.length && !parts.length) return;
    const bar = document.createElement("div");
    bar.className = "import-bar";
    const names = ids.map(id => C[id].name).sort();
    bar.innerHTML = `<span>Someone shared their travels: <strong>${ids.length} of ${Object.keys(C).length}</strong> countries${parts.length ? ` and ${parts.length} ${parts.length === 1 ? "territory" : "territories"}` : ""}.
      <span class="small">${esc(names.slice(0, 12).join(", "))}${names.length > 12 ? ` and ${names.length - 12} more` : ""}.</span></span>
      <button class="btn primary" data-a="add">Add to mine</button><button class="btn" data-a="replace">Replace mine</button><button class="btn" data-a="no">Ignore</button>`;
    document.body.appendChild(bar);
    bar.onclick = ev => {
      const a = ev.target.dataset.a;
      if (!a) return;
      if (a === "add") { p.parts = [...new Set([...p.parts, ...parts])]; setVisited([...p.visited, ...ids]); }
      if (a === "replace") { p.parts = parts; setVisited(ids); }
      bar.remove();
    };
  }

  // registered before app.js's own hashchange listener, which rewrites the hash
  window.addEventListener("hashchange", () => { if (Object.keys(C).length) checkImport(); });

  // after app.js has drawn the map
  // Easter egg (New 7 Wonders) on phones: no "7" key, so press and hold the Travel Atlas logo.
  function eggOnLogo() {
    const logo = document.querySelector(".topbar .logo"), egg = document.getElementById("egg");
    if (!logo || !egg) return;
    let timer = null, fired = false;
    const stop = () => { clearTimeout(timer); timer = null; };
    logo.addEventListener("pointerdown", () => { fired = false; timer = setTimeout(() => { fired = true; egg.click(); navigator.vibrate?.(30); }, 700); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(t => logo.addEventListener(t, stop));
    logo.addEventListener("click", ev => { if (fired) { ev.preventDefault(); fired = false; } });
    logo.addEventListener("contextmenu", ev => ev.preventDefault());
    logo.style.webkitTouchCallout = "none";
    logo.style.userSelect = "none";
  }

  // ...or search for the wonders: "7 wonders", "seven wonders", "wonders".
  function eggInSearch() {
    const search = document.getElementById("search"), egg = document.getElementById("egg");
    if (!search || !egg) return;
    search.addEventListener("input", () => {
      if (/^\s*(7|seven)?\s*wonders?\s*$/i.test(search.value)) {
        search.value = ""; search.blur();
        if (document.querySelector(".wonders")?.style.display === "none") egg.click();
      }
    });
  }

  function ready() {
    eggOnLogo();
    eggInSearch();
    (window.DATA_META?.sources || []).forEach(src => {
      src.source = src.source.split("; ").filter(x => !/^(EF EPI|Global Peace Index|Equaldex|IQAir)/.test(x)).join("; ");
    });
    updateYou();
    document.getElementById("you")?.addEventListener("click", () => (p.passports?.length && window.X2?.visited ? X2.visited() : openSettings()));
    checkImport(arrived);
    const welcome = () => { if (!p.passports.length && !p.skipped) openSettings(true); };
    const link = new URLSearchParams(arrived.slice(1));
    // v0.20: somebody sent a story: that comes first, the welcome form when it is closed
    if (SURPRISE.current) document.addEventListener("atlas:story-closed", welcome, { once: true }); else if (!SURPRISE.find(link.get("fact")) && !QUIZ.asks(link)) welcome();   // after a game it waits for the next visit
  }

  return {
    visited: () => p.visited.slice(),
    get data() { return p; }, save, nameOf, ppName, flagOf, visaFor, plugFit, PLUG_TYPES,
    apply, groups, badge, toggleWonder, ready, openSettings, setVisited, setParts, options, addSecond, homeOptions,
  };
})();
