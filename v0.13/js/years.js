/* v0.13: go back in time on four number maps (democracy, corruption, GDP per capita at market rates, population).
   A slider at the bottom of the map plus a play button; the card, tooltip, legend counts and list follow the year.
   Uses the yearly series the trend charts already load (data/core/history.json). Loaded after history.js, before app.js. */
window.YEARS = (() => {
  // map -> [field the map reads, series in history.json]
  const SRC = { democracy: ["democracy", "democracy"], corruption: ["cpi", "cpi"], gdp: ["gdp_pc_usd", "gdp_pc"], population: ["population", "population"] };
  let year = null, timer = 0, bar = null;   // null = the latest figures, exactly as without the slider
  const cache = new Map();
  const has = m => !!SRC[m?.id] && !(m.id === "gdp" && /PPP/.test(rawTitle(m)));   // no yearly PPP series
  const rawTitle = m => m._rawTitle?.() ?? m.title;
  const active = m => year != null && has(m) && !!window.HISTORY;
  function at(m, c) {
    const [, key] = SRC[m.id], k = key + year;
    if (!cache.has(k)) cache.set(k, new Map(Object.entries(HISTORY.series[key]).map(([id, s]) => [id, s.find(p => p[0] === year)?.[1] ?? null])));
    return cache.get(k).get(c.id) ?? null;
  }
  const then = (m, c) => Object.create(c, { [SRC[m.id][0]]: { value: at(m, c) } });

  for (const id of Object.keys(SRC)) {
    const m = MODES.find(x => x.id === id);
    if (!m) continue;
    // getters and setters, because the GDP switch replaces these functions while the page is open
    const wrap = (prop, f) => { let raw = m[prop]; Object.defineProperty(m, prop, { configurable: true, enumerable: true, get: () => f(() => raw), set: v => { raw = v; } }); return () => raw; };
    m._rawTitle = wrap("title", raw => (active(m) ? (/\b20\d\d\b/.test(raw()) ? raw().replace(/\b20\d\d\b/, year) : `${raw()} · ${year}`) : raw()));
    wrap("classify", raw => c => (active(m) && c ? raw()(then(m, c)) : raw()(c)));
    wrap("value", raw => c => {
      if (!active(m)) return raw()(c);
      const v = raw()(then(m, c));
      return v == null ? null : (id === "gdp" ? v.split(" · ")[0] : v) + ` · ${year}`;
    });
    wrap("note", raw => (active(m) && id === "gdp" ? "Dollars of that year, not adjusted for inflation: part of every rise is just prices going up. " : "") + (raw() || ""));
  }

  const PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`;
  const PAUSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>`;
  const spans = {};
  const span = m => (spans[m.id] ||= d3.extent(Object.values(HISTORY.series[SRC[m.id][1]]).flat(), p => p[0]));
  const stop = () => { clearInterval(timer); timer = 0; const b = bar?.querySelector(".yb-play"); if (b) { b.innerHTML = PLAY; b.setAttribute("aria-label", "Play through the years"); } };
  function set(y) {
    const [, b] = span(APP.state.mode);
    year = y >= b ? null : y;
    sync();
    APP.paint();
    if (APP.state.selected && !timer) APP.refresh();   // the card's value box follows too, but not on every step while playing
  }
  function sync() {
    const [a, b] = span(APP.state.mode), input = bar.querySelector("input");
    input.min = a; input.max = b; input.value = year ?? b;
    bar.querySelector(".yb-year").textContent = year ?? b;
    bar.querySelector(".yb-a").textContent = a; bar.querySelector(".yb-b").textContent = b;
  }
  function play() {
    if (timer) { stop(); APP.refresh(); return; }
    const [a, b] = span(APP.state.mode);
    const btn = bar.querySelector(".yb-play");
    btn.innerHTML = PAUSE; btn.setAttribute("aria-label", "Pause");
    let y = year ?? a - 1;
    const step = () => { y++; if (y > b) { stop(); APP.refresh(); return; } set(y); };
    timer = setInterval(step, 550);
    step();
  }
  function build() {
    bar = document.createElement("div");
    bar.className = "year-bar year-slider"; bar.hidden = true;
    bar.innerHTML = `<button type="button" class="yb-play" title="Play through the years" aria-label="Play through the years">${PLAY}</button>
      <div class="yb-mid"><output class="yb-year"></output><input type="range" step="1" aria-label="Year"><div class="yb-ends"><span class="yb-a"></span><span class="yb-b"></span></div></div>`;
    document.querySelector(".map-wrap").appendChild(bar);
    bar.querySelector("input").addEventListener("input", ev => { stop(); set(+ev.target.value); });
    bar.querySelector(".yb-play").onclick = play;
    let last = null;
    const show = () => {
      const m = APP.state.mode, on = has(m) && !!window.HISTORY;
      if (last !== m.id) { stop(); if (year != null) { year = null; if (on) APP.paint(); } last = m.id; }
      if (!on && year != null) { stop(); year = null; APP.paint(); }
      bar.hidden = !on;
      if (on) { document.body.classList.add("has-year-bar"); sync(); } else if (m.id !== "history") document.body.classList.remove("has-year-bar");
    };
    document.addEventListener("atlas:mode", show);
    document.addEventListener("click", ev => { if (ev.target.closest?.("[data-gdp]")) setTimeout(show); });
    show();
  }
  const go = () => (window.APP && window.HISTORY ? build() : setTimeout(go, 150));
  go();
  return { active, valueOf: at, get year() { return year; } };
})();
