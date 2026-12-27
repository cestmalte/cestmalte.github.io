/* v0.13: go back in time on the number maps (democracy, corruption, GDP per capita at market rates).
   v0.14: population, median age, life expectancy and children per woman run from 1950 to 2100, with the UN's forecast.
   A slider at the bottom of the map plus a play button; the card, tooltip, legend counts and list follow the year.
   Uses the yearly series the trend charts already load (data/core/history.json). Loaded after history.js, before app.js. */
window.YEARS = (() => {
  // map -> [field the map reads, series in history.json]
  const SRC = { democracy: ["democracy", "democracy"], corruption: ["cpi", "cpi"], gdp: ["gdp_pc_usd", "gdp_pc"],
    population: ["population", "@pop"], age: ["median_age", "@age"], life: ["life_expectancy", "@life"], fert: ["fertility", "@fert"], sex: ["sex_ratio", "@sex"] };
  const NOW = 2025, isPeople = m => SRC[m?.id]?.[1][0] === "@";   // "@" = data/people.json (js/people.js)
  const loaded = m => (isPeople(m) ? !!window.PEOPLE?.data : !!window.HISTORY);
  let year = null, timer = 0, bar = null;   // null = the latest figures, exactly as without the slider
  const cache = new Map();
  const has = m => !!SRC[m?.id] && !(m.id === "gdp" && (m.within || /PPP/.test(rawTitle(m))));   // no yearly series for PPP and regions
  const rawTitle = m => m._rawTitle?.() ?? m.title;
  const active = m => year != null && has(m) && loaded(m);
  function at(m, c) {
    const [, key] = SRC[m.id], k = key + year;
    if (key[0] === "@") return PEOPLE.at(key.slice(1), c.id, year);
    if (!cache.has(k)) cache.set(k, new Map(Object.entries(HISTORY.series[key]).map(([id, s]) => [id, s.find(p => p[0] === year)?.[1] ?? null])));
    return cache.get(k).get(c.id) ?? null;
  }
  const forecast = () => year > NOW;
  const then = (m, c) => Object.create(c, { [SRC[m.id][0]]: { value: at(m, c) } });

  for (const id of Object.keys(SRC)) {
    const m = MODES.find(x => x.id === id);
    if (!m) continue;
    // getters and setters, because the GDP switch replaces these functions while the page is open
    const wrap = (prop, f) => { let raw = m[prop]; Object.defineProperty(m, prop, { configurable: true, enumerable: true, get: () => f(() => raw), set: v => { raw = v; } }); return () => raw; };
    m._rawTitle = wrap("title", raw => (active(m) ? (/\b20\d\d\b/.test(raw()) ? raw().replace(/\b20\d\d\b/, year) : `${raw()} · ${year}`) + (isPeople(m) && forecast() ? " (forecast)" : "") : raw()));
    wrap("classify", raw => c => (active(m) && c ? raw()(then(m, c)) : raw()(c)));
    wrap("value", raw => c => {
      if (!active(m)) return raw()(c);
      const v = raw()(then(m, c));
      return v == null ? null : (id === "gdp" ? v.split(" · ")[0] : v) + ` · ${year}` + (isPeople(m) && forecast() ? " (UN forecast)" : "");
    });
    wrap("note", raw => (active(m) && id === "gdp" ? "Dollars of that year, not adjusted for inflation: part of every rise is just prices going up. " : "") + (raw() || ""));
  }

  const PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`;
  const PAUSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>`;
  const spans = {};
  const span = m => isPeople(m) ? PEOPLE.span(SRC[m.id][1].slice(1)) : (spans[m.id] ||= d3.extent(Object.values(HISTORY.series[SRC[m.id][1]]).flat(), p => p[0]));
  const end = m => (isPeople(m) ? NOW : span(m)[1]);   // the year of the newest real figures
  const stop = () => { clearInterval(timer); timer = 0; const b = bar?.querySelector(".yb-play"); if (b) { b.innerHTML = PLAY; b.setAttribute("aria-label", "Play through the years"); } };
  function set(y) {
    year = y === end(APP.state.mode) ? null : y;
    sync();
    APP.paint();
    if (APP.state.selected && !timer) APP.refresh();   // the card's value box follows too, but not on every step while playing
  }
  function sync() {
    const [a, b] = span(APP.state.mode), input = bar.querySelector("input");
    input.min = a; input.max = b; input.value = year ?? end(APP.state.mode);
    bar.querySelector(".yb-year").textContent = year ?? end(APP.state.mode);
    const pp = isPeople(APP.state.mode);
    bar.classList.toggle("future", pp && forecast()); bar.style.setProperty("--now", pp ? `${(NOW - a) / (b - a) * 100}%` : "100%");
    bar.querySelector(".yb-n").textContent = pp ? (forecast() ? "UN forecast" : "forecast ›") : "";
    bar.querySelector(".yb-a").textContent = a; bar.querySelector(".yb-b").textContent = b;
  }
  function play() {
    if (timer) { stop(); APP.refresh(); return; }
    const [a, b] = span(APP.state.mode);
    const btn = bar.querySelector(".yb-play");
    btn.innerHTML = PAUSE; btn.setAttribute("aria-label", "Pause");
    let y = year ?? a - 1;
    if (year != null && year >= b) y = a - 1;
    const step = () => { y++; if (y > b) { stop(); APP.refresh(); return; } set(y); };
    timer = setInterval(step, b - a > 60 ? 170 : 550);
    step();
  }
  function build() {
    bar = document.createElement("div");
    bar.className = "year-bar year-slider"; bar.hidden = true;
    bar.innerHTML = `<button type="button" class="yb-play" title="Play through the years" aria-label="Play through the years">${PLAY}</button>
      <div class="yb-mid"><output class="yb-year"></output><input type="range" step="1" aria-label="Year"><div class="yb-ends"><span class="yb-a"></span><span class="yb-n"></span><span class="yb-b"></span></div></div>`;
    document.querySelector(".map-wrap").appendChild(bar);
    bar.querySelector("input").addEventListener("input", ev => { stop(); set(+ev.target.value); });
    bar.querySelector(".yb-play").onclick = play;
    let last = null;
    const show = () => {
      const m = APP.state.mode, on = has(m) && loaded(m);
      // v0.14: switching between Population, Median age and so on keeps the year you were looking at
      if (last !== m.id) { stop(); const keep = isPeople(m) && isPeople({ id: last }); if (year != null && !keep) { year = null; if (on) APP.paint(); } last = m.id; }
      if (on && year != null) { const [a, b] = span(m), y = Math.max(a, Math.min(b, year)); if (y !== year) { year = y; APP.paint(); } }   // not every map has 1950 or 2100
      if (!on && year != null) { stop(); year = null; APP.paint(); }
      bar.hidden = !on;
      if (on) { document.body.classList.add("has-year-bar"); sync(); } else if (!["history", "explorers", "night"].includes(m.id) && !window.LIVING?.hasBar(m.id)) document.body.classList.remove("has-year-bar");
    };
    document.addEventListener("atlas:mode", show); document.addEventListener("atlas:people", show);
    document.addEventListener("click", ev => { if (ev.target.closest?.("[data-gdp]")) setTimeout(show); });
    show();
  }
  const go = () => (window.APP && (window.HISTORY || window.PEOPLE?.data) ? build() : setTimeout(go, 150));
  go();
  return { active, valueOf: at, get year() { return year; } };
})();
