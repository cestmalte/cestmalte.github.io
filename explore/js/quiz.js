/* v0.13: a geography quiz on our own map: find the country, whose flag is this, name the capital.
   v0.18.9: guess the map: the colours of one of our maps without its name, four names to choose from.
   Ten questions, by continent and in two levels. Best scores stay on this device (atlas.quiz). */
window.QUIZ = (() => {
  const esc = s => Card.esc(s);
  const KINDS = { map: ["Find it on the map", "You get a name, you tap the country"], flag: ["Whose flag is this?", "Four countries to choose from"], capital: ["Name the capital", "Four cities to choose from"], guess: ["Guess the map", "You see the colours, you say what they show"] };
  const REGIONS = ["Africa", "Americas", "Asia", "Europe", "Oceania"], N = 10;
  const VIEW = { "": [[14, 25], 1], Africa: [[18, 2], 2], Americas: [[-78, 8], 1.25], Asia: [[88, 30], 1.9], Europe: [[16, 54], 3.6], Oceania: [[152, -20], 2] };
  const SMALL = { map: 9000, flag: 0, capital: 0 };   // km²: smaller countries can't be tapped fairly
  let set = { kind: "map", region: "", hard: false }, g = null, dlg = null, bar = null, back = null;
  const store = () => { try { return JSON.parse(localStorage.getItem("atlas.quiz")) || {}; } catch { return {}; } };
  const onMap = s => s.kind === "map" || s.kind === "guess";   // played on the big map, not in the dialog
  const keyOf = s => [s.kind, (s.kind !== "guess" && s.region) || "World", s.hard ? "hard" : "easy"].join("/");
  try { const l = store().last; if (l && KINDS[l.kind]) set = l; } catch { /* first time */ }
  const mix = a => d3.shuffle(a.slice());

  // the quiz map: no colours, no names; answers light up
  const marks = {};
  MODES.push({ id: "quiz", hidden: true, noRows: true, showVisitedToggle: false, label: "Quiz", title: "Quiz", value: () => null, classify: c => marks[c.id] || "land",
    legend: [["land", "Land", "var(--land-empty)"], ["good", "Right", "var(--div-pos-2)"], ["bad", "Wrong", "var(--div-neg-2)"], ["show", "It was here", "#ffb703"]].map(([key, label, color]) => ({ key, label, color })) });

  // guess the map: borrows the colours of another map and keeps its name to itself
  let shown = null;
  const guess = { id: "guess", hidden: true, noRows: true, showVisitedToggle: false, label: "Quiz", title: "Quiz", value: () => null, classify: c => (shown ? shown.classify(c) : null) };
  for (const k of ["legend", "shade", "greyNoData", "noDataFill"]) Object.defineProperty(guess, k, { get: () => shown?.[k] ?? (k === "legend" ? [] : undefined) });
  MODES.push(guess);
  // left out: maps that are more than coloured countries, and maps that look different for everybody (your visits, passport, plugs, money)
  const NOT_ENTRY = new Set(["visited", "world", "living", "history", "explorers", "climate", "timezone"]), NOT_MAP = /^(visa-|plugs$|fx$)/;
  const KNOWN = new Set(["risk", "malaria", "water", "air", "lgbt", "weather", "rain", "sun", "budget", "drive", "langfamily", "english", "religion", "population", "density", "age", "life", "fert", "democracy", "gdp", "forest", "peak", "internet", "alcohol", "drink", "currency", "nuclear", "coffee", "safety", "exports", "gov"]);
  // these all show rich and poor countries, so on the easy level only one of them is among the four answers
  const RICH = new Set(["water", "air", "budget", "age", "life", "fert", "democracy", "corruption", "gdp", "internet", "coffee", "safety", "lgbt", "alcohol"]);
  const maps = () => FAMILIES.entries().filter(e => !NOT_ENTRY.has(e.key)).flatMap(e => e.maps.map(([id]) => ({ id, topic: e.key, name: FAMILIES.shortName(id) })))
    .filter(m => !NOT_MAP.test(m.id) && !MODES.find(x => x.id === m.id).within);
  const topicOf = m => SHELF.cats.findIndex(([, ids], i) => i && ids().includes(m.id));

  function pool(s) {
    if (s.kind === "guess") return maps().filter(m => s.hard || KNOWN.has(m.id));
    const all = Object.values(COUNTRIES).filter(c => (!s.region || c.region === s.region) && c.id !== "CYN" && (c.area_km2 || 0) >= SMALL[s.kind] && (s.kind !== "capital" || (c.capital && !same(c.capital, c.name))));
    if (s.hard) return all;
    // easy: the better-known half, by population
    return all.sort((a, b) => b.population - a.population).slice(0, Math.max(14, Math.round(all.length * .45)));
  }
  const same = (a, b) => a.toLowerCase().replace(/ city$/, "") === b.toLowerCase();

  function box() {
    if (dlg) return;
    dlg = document.createElement("dialog"); dlg.id = "quiz"; dlg.className = "x2-dialog quiz"; dlg.setAttribute("aria-label", "Quiz"); document.body.appendChild(dlg);
    dlg.addEventListener("click", ev => {
      const b = ev.target.closest("button"); if (!b) return;
      const d = b.dataset;
      if ("close" in d) dlg.close();
      if (d.kind) { set.kind = d.kind; menu(); }
      if (d.reg != null) { set.region = d.reg; menu(); }
      if (d.hard != null) { set.hard = d.hard === "1"; menu(); }
      if ("go" in d) start();
      if ("menu" in d) menu();
      if (d.a != null) answer(d.a);
      if ("next" in d) next();
      if (d.map) { dlg.close(); APP.setMode(d.map); }
      if (d.open) { dlg.close(); APP.select(d.open, { zoomIn: true }); }
      if ("share" in d) EXPLORE.share({ text: shareText(), url: location.origin + "/explore/" });
    });
    dlg.addEventListener("close", () => { if (g && !g.over && !onMap(g)) g = null; });
    document.addEventListener("keydown", ev => {
      if (!g || g.over || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (onMap(g) && ev.key === "Escape") { ev.stopImmediatePropagation(); leave(); return; }
      if (g.kind === "map") return;
      if ((dlg.open || g.kind === "guess") && /^[1-4]$/.test(ev.key) && !g.done) answer(g.opts[+ev.key - 1]?.id);
    }, true);
  }
  function menu() {
    box(); g = null;
    const best = store()[keyOf(set)];
    const seg = (items, cur, attr) => `<div class="lp-regs">${items.map(([k, l]) => `<button type="button" data-${attr}="${k}" class="${k === cur ? "on" : ""}" aria-pressed="${k === cur}">${l}</button>`).join("")}</div>`;
    dlg.innerHTML = `<div class="settings"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2>How well do you know the world?</h2>
      <div class="qz-kinds">${Object.entries(KINDS).map(([k, [t, s]]) => `<button type="button" data-kind="${k}" class="${k === set.kind ? "on" : ""}" aria-pressed="${k === set.kind}"><b>${t}</b><small>${s}</small></button>`).join("")}</div>
      ${set.kind === "guess" ? "" : seg([["", "World"], ...REGIONS.map(r => [r, r])], set.region, "reg")}
      ${seg(set.kind === "guess" ? [["0", "Well-known maps"], ["1", "All maps, similar answers"]] : [["0", "Well-known countries"], ["1", "All countries"]], set.hard ? "1" : "0", "hard")}
      <div class="settings-actions qz-go"><span class="small">${best != null ? `Your best here: ${best} of ${N}` : `${N} questions`}</span><button type="button" class="btn primary" data-go>Start</button></div></div>`;
    if (!dlg.open) dlg.showModal();
  }
  function start() {
    const p = pool(set);
    try { localStorage.setItem("atlas.quiz", JSON.stringify({ ...store(), last: set })); } catch { /* private mode */ }
    g = { ...set, all: p, qs: mix(p).slice(0, N), i: -1, score: 0, missed: [] };
    if (onMap(set)) { dlg.close(); enter(); }
    next();
  }
  function next() {
    clearTimeout(g.wait);
    if (++g.i >= g.qs.length) return finish();
    g.done = false; g.tries = 0;
    const c = g.q = g.qs[g.i];
    if (g.kind === "map") { for (const k in marks) delete marks[k]; APP.paint(); view(); return barText(); }
    if (g.kind === "guess") {
      shown = MODES.find(m => m.id === c.id);
      const t = topicOf(c), others = mix(maps().filter(m => m.id !== c.id));
      const near = others.filter(m => topicOf(m) === t), far = others.filter(m => KNOWN.has(m.id) && topicOf(m) !== t && !(RICH.has(c.id) && RICH.has(m.id)));
      const wrong = [];
      for (const m of g.hard ? [...near, ...others] : far) if (wrong.length < 3 && !wrong.includes(m) && (g.hard || !RICH.has(m.id) || !wrong.some(w => RICH.has(w.id)))) wrong.push(m);
      g.opts = mix([c, ...wrong]);
      APP.paint(); if (!g.i) view(); return guessBar();
    }
    // wrong answers from the same part of the world, so it isn't too easy
    const others = Object.values(COUNTRIES).filter(x => x.id !== c.id && x.id !== "CYN" && (g.kind !== "capital" || x.capital));
    const near = mix(others.filter(x => x.subregion === c.subregion)), region = mix(others.filter(x => x.region === c.region)), any = mix(others);
    g.opts = mix([c, ...[...new Set([...near.slice(0, 2), ...region, ...any])].slice(0, 3)]);
    card();
  }
  const dots = () => `<span class="qz-dots" aria-label="Question ${g.i + 1} of ${g.qs.length}">${g.qs.map((q, i) => `<i class="${i < g.i || (i === g.i && g.done) ? (g.missed.includes(q) ? "bad" : "good") : i === g.i ? "now" : ""}"></i>`).join("")}</span>`;
  const options = (picked, name) => `<div class="qz-opts">${g.opts.map((o, i) => `<button type="button" data-a="${o.id}" ${g.done ? "disabled" : ""} class="${g.done ? (o.id === g.q.id ? "good" : o.id === picked ? "bad" : "") : ""}"><kbd>${i + 1}</kbd>${esc(name(o))}</button>`).join("")}</div>`;
  const nextBtn = () => `<button type="button" class="btn primary" data-next>${g.i + 1 < g.qs.length ? "Next" : "See result"}</button>`;
  function card(picked) {
    const c = g.q, name = g.kind === "flag" ? x => x.name : x => x.capital;
    dlg.innerHTML = `<div class="settings"><button type="button" class="card-close" data-close aria-label="Close">×</button>${dots()}
      ${g.kind === "flag" ? `<img class="qz-flag" src="flags/${c.iso2.toLowerCase()}.svg" alt="Flag to guess"><h2>Whose flag is this?</h2>` : `<h2 class="qz-q">What is the capital of ${esc(c.name)}?</h2>`}
      ${options(picked, name)}
      <div class="qz-foot" role="status">${g.done ? `<span>${picked === c.id ? "Right!" : `It's ${esc(name(c))}.`}</span>${nextBtn()}` : ""}</div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector("[data-next]")?.focus();
  }
  function answer(id) {
    if (!g || g.done || !id) return;
    g.done = true;
    if (id === g.q.id) g.score++; else g.missed.push(g.q);
    if (g.kind === "guess") return guessBar(id);   // no hurry here: the answer comes with the key to the colours
    card(id);
    if (id === g.q.id) { const now = g.i; g.wait = setTimeout(() => { if (g && g.i === now && dlg.open) next(); }, 900); }
  }

  // ---- the map round ----------------------------------------------------------------------------------
  function view() { const [ll, k] = VIEW[g.kind === "guess" ? "" : g.region]; APP.flyTo(ll, innerWidth <= 760 && g.kind !== "guess" ? k * 1.5 : k); }
  function enter() {
    back = { mode: APP.state.mode.id, globe: APP.globe };
    APP.select(null); LIST.close();
    if (APP.globe) APP.setGlobe(false, { remember: false });
    document.body.classList.add("quiz-on");
    if (!bar) {
      bar = document.createElement("div"); bar.className = "qz-bar"; document.querySelector(".map-wrap").appendChild(bar);
      bar.addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; if ("quit" in b.dataset) leave(); if ("next" in b.dataset) next(); if ("skip" in b.dataset) tap(null); if (b.dataset.a) answer(b.dataset.a); });
    }
    bar.hidden = false; bar.classList.toggle("guess", g.kind === "guess");
    window.MAP_CLICK = id => { if (g?.kind === "map") tap(id); return true; };
    if (g.kind === "guess") shown = MODES.find(m => m.id === g.qs[0].id);
    APP.setMode(g.kind === "guess" ? "guess" : "quiz");
  }
  function tap(id) {
    if (!g || g.done) return;
    const c = g.q;
    if (id === c.id) { marks[id] = "good"; g.done = true; if (!g.tries) g.score++; else g.missed.push(c); }
    else {
      if (id) marks[id] = "bad";
      if (++g.tries >= 3 || !id) { g.done = true; g.missed.push(c); marks[c.id] = "show"; APP.zoomTo(c.id); }
    }
    APP.paint();
    barText(id);
    if (g.done && id === c.id) { const now = g.i; g.wait = setTimeout(() => { if (g && g.i === now) next(); }, 1100); }
  }
  function barText(id) {
    const c = g.q, hit = g.done && id === c.id;
    bar.innerHTML = `<div class="qz-top">${dots()}<button type="button" class="card-close" data-quit aria-label="Leave the quiz">×</button></div>
      <div class="qz-line"><span role="status">${hit ? `<b>Right!</b> ${esc(c.name)}` : g.done ? `<b>${esc(c.name)}</b> is here.` : id ? `That's ${esc(COUNTRIES[id].name)}. Where is <b>${esc(c.name)}</b>?` : `Where is <b>${esc(c.name)}</b>?`}</span>
      ${g.done ? (hit ? "" : nextBtn()) : `<button type="button" class="btn" data-skip>Show me</button>`}</div>`;
  }
  // ---- guess the map ----------------------------------------------------------------------------------
  function guessBar(picked) {
    const c = g.q, there = new Set(Object.values(COUNTRIES).map(x => shown.classify(x)));
    const what = window.MAP_INFO?.[c.id]?.what?.split(/(?<=\.) (?=[A-Z])/)[0], key = g.done ? shown.legend.filter(l => there.has(l.key)) : [];
    bar.innerHTML = `<div class="qz-top">${dots()}<button type="button" class="card-close" data-quit aria-label="Leave the quiz">×</button></div>
      <canvas class="qz-world" aria-hidden="true"></canvas>
      ${g.done ? `<div class="qz-line"><span role="status">${picked === c.id ? "<b>Right!</b> " : "It's "}<b>${esc(c.name)}</b></span>${nextBtn()}</div>
        ${what ? `<p class="qz-what">${esc(what)}${shown.monthly ? ` Here: ${MONTHS[MONTH]}.` : ""}</p>` : ""}<div class="qz-key">${key.map(l => `<span><i style="background:${l.color}"></i>${esc(l.label)}</span>`).join("")}</div>`
      : `<div class="qz-line"><span role="status">What does this map show?</span></div>${options(null, m => m.name)}`}`;
    world(bar.querySelector(".qz-world"));
    bar.querySelector("[data-next]")?.focus({ preventScroll: true });
  }
  // where the big map shows only a part of the world (phones, tablets held upright), the box has a small picture of all of it
  let outlines = null;
  function world(cv) {
    const w = cv.clientWidth, W = 720, H = 336; if (!w) return;   // hidden on wide screens (css/v13.css)
    if (!outlines) {
      const land = APP.shapes.filter(d => d.properties.part !== "ATA"), p = d3.geoPath(d3.geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: land }));
      outlines = land.map(d => [d.properties.id, new Path2D(p(d) || "")]);
    }
    cv.width = W; cv.height = H;
    const x = cv.getContext("2d"), probe = document.createElement("i"), css = v => { probe.style.color = ""; probe.style.color = v; return getComputedStyle(probe).color; };
    probe.hidden = true; bar.appendChild(probe);
    const none = css("var(--nodata-grey)"), line = css("var(--panel)"), seen = new Map();
    x.lineWidth = .8; x.strokeStyle = line;
    for (const [id, o] of outlines) {
      let col = id && COUNTRIES[id] ? APP.colorOf(shown, COUNTRIES[id]) : null;
      if (col && !seen.has(col)) seen.set(col, css(col));
      x.fillStyle = col ? seen.get(col) : none; x.fill(o); x.stroke(o);
    }
    probe.remove();
  }

  function leave() {
    clearTimeout(g?.wait); g = null;
    if (bar) bar.hidden = true;
    document.body.classList.remove("quiz-on");
    window.MAP_CLICK = null;
    for (const k in marks) delete marks[k];
    shown = null;
    if (back) { const b = back; back = null; if (b.globe) APP.setGlobe(true, { remember: false }); APP.setMode(b.mode); if (!b.globe) document.getElementById("zoom-reset").click(); }
  }
  function finish() {
    const r = g, k = keyOf(r), old = store()[k], n = r.qs.length;
    if (onMap(r)) leave();
    g = { ...r, over: true };
    if (old == null || r.score > old) try { localStorage.setItem("atlas.quiz", JSON.stringify({ ...store(), [k]: r.score })); } catch { /* private mode */ }
    const word = r.score === n ? "Perfect!" : r.score >= n * .8 ? "Very good!" : r.score >= n * .5 ? "Not bad!" : "Good start.";
    dlg.innerHTML = `<div class="settings qz-end"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <p class="qz-score"><b>${r.score}</b> of ${n}</p><h2>${word}${old != null && r.score > old ? " That's your best so far." : ""}</h2>
      ${r.missed.length ? `<p class="small">Worth another look:</p><div class="vp-chips">${r.missed.map(c => r.kind === "guess" ? `<button type="button" class="chip" data-map="${c.id}">${esc(c.name)}</button>` : `<button type="button" class="chip" data-open="${c.id}">${c.flag || ""} ${esc(c.name)}${r.kind === "capital" ? ` · ${esc(c.capital)}` : ""}</button>`).join("")}</div>` : ""}
      <div class="settings-actions"><button type="button" class="btn" data-menu>Change quiz</button><button type="button" class="btn" data-share>Share</button><button type="button" class="btn primary" data-go>Play again</button></div></div>`;
    if (!dlg.open) dlg.showModal();
  }
  const shareText = () => `Travel Atlas quiz: ${KINDS[g.kind][0]} (${g.kind === "guess" ? (g.hard ? "all maps" : "well-known maps") : g.region || "World"})\n${g.qs.map(q => (g.missed.includes(q) ? "🟥" : "🟩")).join("")} ${g.score}/${g.qs.length}`;
  return { open: menu };
})();
