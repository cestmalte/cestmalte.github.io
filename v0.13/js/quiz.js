/* v0.13: a geography quiz on our own map: find the country, whose flag is this, name the capital.
   Ten questions, by continent and in two levels. Best scores stay on this device (atlas.quiz). */
window.QUIZ = (() => {
  const esc = s => Card.esc(s);
  const KINDS = { map: ["Find it on the map", "You get a name, you tap the country"], flag: ["Whose flag is this?", "Four countries to choose from"], capital: ["Name the capital", "Four cities to choose from"] };
  const REGIONS = ["Africa", "Americas", "Asia", "Europe", "Oceania"], N = 10;
  const VIEW = { "": [[14, 25], 1], Africa: [[18, 2], 2], Americas: [[-78, 8], 1.25], Asia: [[88, 30], 1.9], Europe: [[16, 54], 3.6], Oceania: [[152, -20], 2] };
  const SMALL = { map: 9000, flag: 0, capital: 0 };   // km²: smaller countries can't be tapped fairly
  let set = { kind: "map", region: "", hard: false }, g = null, dlg = null, bar = null, back = null;
  const store = () => { try { return JSON.parse(localStorage.getItem("atlas.quiz")) || {}; } catch { return {}; } };
  const keyOf = s => [s.kind, s.region || "World", s.hard ? "hard" : "easy"].join("/");
  try { const l = store().last; if (l && KINDS[l.kind]) set = l; } catch { /* first time */ }
  const mix = a => d3.shuffle(a.slice());

  // the quiz map: no colours, no names; answers light up
  const marks = {};
  MODES.push({ id: "quiz", hidden: true, noRows: true, showVisitedToggle: false, label: "Quiz", title: "Quiz", value: () => null, classify: c => marks[c.id] || "land",
    legend: [["land", "Land", "var(--land-empty)"], ["good", "Right", "var(--div-pos-2)"], ["bad", "Wrong", "var(--div-neg-2)"], ["show", "It was here", "#ffb703"]].map(([key, label, color]) => ({ key, label, color })) });

  function pool(s) {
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
      if (d.open) { dlg.close(); APP.select(d.open, { zoomIn: true }); }
      if ("share" in d) EXPLORE.share({ text: shareText(), url: location.origin + "/explore/" });
    });
    dlg.addEventListener("close", () => { if (g && !g.over && g.kind !== "map") g = null; });
    document.addEventListener("keydown", ev => {
      if (!g || g.over || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (g.kind === "map") { if (ev.key === "Escape") { ev.stopImmediatePropagation(); leave(); } return; }
      if (dlg.open && /^[1-4]$/.test(ev.key) && !g.done) answer(g.opts[+ev.key - 1]?.id);
    }, true);
  }
  function menu() {
    box(); g = null;
    const best = store()[keyOf(set)];
    const seg = (items, cur, attr) => `<div class="lp-regs">${items.map(([k, l]) => `<button type="button" data-${attr}="${k}" class="${k === cur ? "on" : ""}" aria-pressed="${k === cur}">${l}</button>`).join("")}</div>`;
    dlg.innerHTML = `<div class="settings"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2>How well do you know the world?</h2>
      <div class="qz-kinds">${Object.entries(KINDS).map(([k, [t, s]]) => `<button type="button" data-kind="${k}" class="${k === set.kind ? "on" : ""}" aria-pressed="${k === set.kind}"><b>${t}</b><small>${s}</small></button>`).join("")}</div>
      ${seg([["", "World"], ...REGIONS.map(r => [r, r])], set.region, "reg")}
      ${seg([["0", "Well-known countries"], ["1", "All countries"]], set.hard ? "1" : "0", "hard")}
      <div class="settings-actions qz-go"><span class="small">${best != null ? `Your best here: ${best} of ${N}` : `${N} questions`}</span><button type="button" class="btn primary" data-go>Start</button></div></div>`;
    if (!dlg.open) dlg.showModal();
  }
  function start() {
    const p = pool(set);
    try { localStorage.setItem("atlas.quiz", JSON.stringify({ ...store(), last: set })); } catch { /* private mode */ }
    g = { ...set, all: p, qs: mix(p).slice(0, N), i: -1, score: 0, missed: [] };
    if (set.kind === "map") { dlg.close(); enter(); }
    next();
  }
  function next() {
    clearTimeout(g.wait);
    if (++g.i >= g.qs.length) return finish();
    g.done = false; g.tries = 0;
    const c = g.q = g.qs[g.i];
    if (g.kind === "map") { for (const k in marks) delete marks[k]; APP.paint(); view(); return barText(); }
    // wrong answers from the same part of the world, so it isn't too easy
    const others = Object.values(COUNTRIES).filter(x => x.id !== c.id && x.id !== "CYN" && (g.kind !== "capital" || x.capital));
    const near = mix(others.filter(x => x.subregion === c.subregion)), region = mix(others.filter(x => x.region === c.region)), any = mix(others);
    g.opts = mix([c, ...[...new Set([...near.slice(0, 2), ...region, ...any])].slice(0, 3)]);
    card();
  }
  const dots = () => `<span class="qz-dots" aria-label="Question ${g.i + 1} of ${g.qs.length}">${g.qs.map((q, i) => `<i class="${i < g.i || (i === g.i && g.done) ? (g.missed.includes(q) ? "bad" : "good") : i === g.i ? "now" : ""}"></i>`).join("")}</span>`;
  function card(picked) {
    const c = g.q, name = g.kind === "flag" ? x => x.name : x => x.capital;
    dlg.innerHTML = `<div class="settings"><button type="button" class="card-close" data-close aria-label="Close">×</button>${dots()}
      ${g.kind === "flag" ? `<img class="qz-flag" src="flags/${c.iso2.toLowerCase()}.svg" alt="Flag to guess"><h2>Whose flag is this?</h2>` : `<h2 class="qz-q">What is the capital of ${esc(c.name)}?</h2>`}
      <div class="qz-opts">${g.opts.map((o, i) => `<button type="button" data-a="${o.id}" ${g.done ? "disabled" : ""} class="${g.done ? (o.id === c.id ? "good" : o.id === picked ? "bad" : "") : ""}"><kbd>${i + 1}</kbd>${esc(name(o))}</button>`).join("")}</div>
      <div class="qz-foot" role="status">${g.done ? `<span>${picked === c.id ? "Right!" : `It's ${esc(name(c))}.`}</span><button type="button" class="btn primary" data-next>${g.i + 1 < g.qs.length ? "Next" : "See result"}</button>` : ""}</div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector("[data-next]")?.focus();
  }
  function answer(id) {
    if (!g || g.done || !id) return;
    g.done = true;
    if (id === g.q.id) g.score++; else g.missed.push(g.q);
    card(id);
    if (id === g.q.id) { const now = g.i; g.wait = setTimeout(() => { if (g && g.i === now && dlg.open) next(); }, 900); }
  }

  // ---- the map round ----------------------------------------------------------------------------------
  function view() { const [ll, k] = VIEW[g.region]; APP.flyTo(ll, innerWidth <= 760 ? k * 1.5 : k); }
  function enter() {
    back = { mode: APP.state.mode.id, globe: APP.globe };
    APP.select(null); LIST.close();
    if (APP.globe) APP.setGlobe(false, { remember: false });
    document.body.classList.add("quiz-on");
    if (!bar) {
      bar = document.createElement("div"); bar.className = "qz-bar"; document.querySelector(".map-wrap").appendChild(bar);
      bar.addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; if ("quit" in b.dataset) leave(); if ("next" in b.dataset) next(); if ("skip" in b.dataset) tap(null); });
    }
    bar.hidden = false;
    window.MAP_CLICK = id => { tap(id); return true; };
    APP.setMode("quiz");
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
      ${g.done ? (hit ? "" : `<button type="button" class="btn primary" data-next>${g.i + 1 < g.qs.length ? "Next" : "See result"}</button>`) : `<button type="button" class="btn" data-skip>Show me</button>`}</div>`;
  }
  function leave() {
    clearTimeout(g?.wait); g = null;
    if (bar) bar.hidden = true;
    document.body.classList.remove("quiz-on");
    window.MAP_CLICK = null;
    for (const k in marks) delete marks[k];
    if (back) { const b = back; back = null; if (b.globe) APP.setGlobe(true, { remember: false }); APP.setMode(b.mode); if (!b.globe) document.getElementById("zoom-reset").click(); }
  }
  function finish() {
    const r = g, k = keyOf(r), old = store()[k], n = r.qs.length;
    if (r.kind === "map") leave();
    g = { ...r, over: true };
    if (old == null || r.score > old) try { localStorage.setItem("atlas.quiz", JSON.stringify({ ...store(), [k]: r.score })); } catch { /* private mode */ }
    const word = r.score === n ? "Perfect!" : r.score >= n * .8 ? "Very good!" : r.score >= n * .5 ? "Not bad!" : "Good start.";
    dlg.innerHTML = `<div class="settings qz-end"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <p class="qz-score"><b>${r.score}</b> of ${n}</p><h2>${word}${old != null && r.score > old ? " That's your best so far." : ""}</h2>
      ${r.missed.length ? `<p class="small">Worth another look:</p><div class="vp-chips">${r.missed.map(c => `<button type="button" class="chip" data-open="${c.id}">${c.flag || ""} ${esc(c.name)}${r.kind === "capital" ? ` · ${esc(c.capital)}` : ""}</button>`).join("")}</div>` : ""}
      <div class="settings-actions"><button type="button" class="btn" data-menu>Change quiz</button><button type="button" class="btn" data-share>Share</button><button type="button" class="btn primary" data-go>Play again</button></div></div>`;
    if (!dlg.open) dlg.showModal();
  }
  const shareText = () => `Travel Atlas quiz: ${KINDS[g.kind][0]} (${g.region || "World"})\n${g.qs.map(q => (g.missed.includes(q) ? "🟥" : "🟩")).join("")} ${g.score}/${g.qs.length}`;
  return { open: menu };
})();
