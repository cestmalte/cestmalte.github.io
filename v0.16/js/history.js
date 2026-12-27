/* v0.14.5: "Borders in history", rebuilt. Every change of the world's borders from 3400 BC on, on a continuous timeline.
   This file: timeline, panel, state card, "who ruled here", events and stories. js/history-draw.js draws the map,
   js/history-content.js holds the texts, js/history-empires.js the descriptions of important empires. Data: Cliopatria (CC BY 4.0), loaded when you open the map (1.3 MB zipped).
   Loaded after history-draw.js, before app.js. */
window.HIST = (() => {
  const { ERAS, EVENTS, NOTES, STORIES } = HIST_CONTENT, DR = HISTDRAW;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const whenApp = fn => (window.APP ? fn() : setTimeout(() => whenApp(fn), 60));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  const small = () => matchMedia("(max-width: 760px)").matches, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FIRST = -3400, LAST = 2012, TODAY = LAST + 1;
  const ylab = y => (y >= TODAY ? "Today" : y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y));
  const era = y => (y >= TODAY ? "The map as it is now" : ERAS.filter(e => e[0] <= y).pop()?.[1] || "");
  const active = () => window.APP?.state.mode.id === "history";

  // ---- names ---------------------------------------------------------------------------------------------------------
  const SHORT = { "Union of Soviet Socialist Republics": "Soviet Union", "Republics of the Soviet Union": "Soviet Russia", "United States of America": "United States", "People's Republic of China": "China", "Republic of China": "China", "Commonwealth of Australia": "Australia",
    "Argentine Republic": "Argentina", "Argentine Confederation": "Argentina", "Brazilian Republic": "Brazil", "Unitary State of Brazil": "Brazil", "Federated Republic of Brazil": "Brazil", "Federated Republic of Mexico": "Mexico", "Centralist Republic of Mexico": "Mexico", "Second Federal Republic of Mexico": "Mexico",
    "British Colonial Empire": "British Empire", "First Bulgarian Empire": "Bulgaria", "Second Bulgarian Empire": "Bulgaria", "Mamluk Dynasty": "Delhi Sultanate", "Khalji Dynasty": "Delhi Sultanate", "Tughlaq Dynasty": "Delhi Sultanate", "Sayyid Dynasty": "Delhi Sultanate", "Lodi Dynasty": "Delhi Sultanate", "French Fifth Republic": "France", "French Fourth Republic": "France", "French Third Republic": "France", "French Second Republic": "France", "French First Republic": "France", "French Directory": "France", "French Consulate": "France", "Bourbon Kingdom of France": "France", "First French Empire": "French Empire", "Second French Empire": "France",
    "Polish-Lithuanian Commonwealth": "Poland-Lithuania", "House of Jagiellon": "Poland-Lithuania", "Second Polish Republic": "Poland", "Holy Roman Empire Minor States": "Holy Roman Empire", "Hellenic Republic": "Greece", "Second Hellenic Republic": "Greece", "Third Hellenic Republic": "Greece", "Federated Republic of Germany": "Germany", "Federal Republic of Germany": "West Germany", "German Democratic Republic": "East Germany",
    "Democratic People's Republic of Korea": "North Korea", "Republic of Korea": "South Korea", "Republic of the Congo": "Congo", "Democratic Republic of the Congo": "DR Congo", "Swiss Confederation": "Switzerland", "Oriental Republic of Uruguay": "Uruguay", "Weimar Republic": "Germany", "Francoist Spain": "Spain", "First Spanish Republic": "Spain", "Second Spanish Republic": "Spain", "Estado Novo": "Portugal", "Portuguese Republic": "Portugal",
    "Islamic Republic of Iran": "Iran", "Pahlavi Dynasty": "Iran", "Qajar Dynasty": "Persia", "Safavid Dynasty": "Safavid Persia", "Afsharid Iran": "Persia", "United Kingdoms of Sweden and Norway": "Sweden-Norway", "Rattanakosin Kingdom": "Siam", "Great Socialist People's Libyan Arab Jamahiriya": "Libya", "Libyan Arab Republic": "Libya", "Socialist Federal Republic of Yugoslavia": "Yugoslavia", "Federal Republic of Yugoslavia": "Yugoslavia",
    "Union of Myanmar": "Myanmar", "Third Saudi State": "Saudi Arabia", "Kingdom of Hejaz and Nejd": "Saudi Arabia", "Early Dynastic Period of Egypt": "Egypt", "Neo-Babylonian Empire": "Babylon", "Neo-Assyrian Empire": "Assyria", "Aztec Triple Alliance": "Aztecs", "Mayan City-States": "Maya", "Indus Valley Civilization": "Indus Valley", "Minoan civilization": "Minoans", "Kuomintang": "China", "Empire of China": "China",
    "Russian Federation": "Russia", "Russian Republic": "Russia", "Russian State": "Russia", "Tsardom of Russia": "Russia", "Grand Principality of Moscow": "Moscow", "Habsburg Monarchy": "Austria (Habsburg)", "Turkish Republic of Northern Cyprus": "Northern Cyprus", "Hungarian People's Republic": "Hungary", "Mongolian People's Republic": "Mongolia", "Great Mongol State": "Mongolia", "Communist Cuba": "Cuba", "Communist Laos": "Laos", "Éire": "Ireland",
    "Abbasid Caliphate/Buyid Dynasty": "Buyids", "Peru-Bolivian Confederation": "Peru-Bolivia", "East Africa Protectorate": "East Africa", "Commonwealth of The Bahamas": "Bahamas", "United Arab Republic": "United Arab Republic", "French Mandate for Syria and Lebanon": "Syria (French)", "Kimek-Kipchak confederation": "Kimek-Kipchaks", "Revolutionary Roman Republic": "Roman Republic", "Macedonian Empire": "Macedonia", "Iraqi Republic": "Iraq", "Republic of Vietnam": "South Vietnam", "Democratic Republic of Vietnam": "North Vietnam", "Kingdom of Odoacer": "Kingdom of Odoacer", "Former Yugoslav Republic of Macedonia": "North Macedonia" };
  const cut = n => {
    let s = n.replace(/^(\w+-\w+|\w+) Dynasty of Egypt$|^(Old|Middle|New) Kingdom of Egypt$/, "Egypt").replace(/^((First|Second|Third|Old|People's|Democratic|Socialist|Federal|Federated|Islamic|Arab|Plurinational|Co-operative) )*(Kingdom|Republic|Emirate|Sultanate|Khanate|Principality|Grand Duchy|Duchy|Archduchy|County|Margraviate|Electorate|Janapada|State|Dominion|Commonwealth|Tsardom|Union|Landgraviate|Bishopric|Prince-Bishopric|Archbishopric|Taifa|Lordship|Free City|Despotate|Patriarchate|Grand Principality) of (the )?/, "");
    s = s.replace(/ Dynasty$/, "").replace(/^Magadha - /, "");
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const names = [];
  const full = s => DR.D.states[s][0], short = s => (names[s] ||= SHORT[full(s)] || cut(full(s))), colour = s => DR.D.states[s][2];
  const empire = s => HIST_EMPIRES.of(full(s));   // { capital, text } for the important ones, otherwise null
  const noteOf = s => NOTES.find(([re]) => re.test(full(s)))?.[1] || empire(s)?.text.split(/(?<=[.?!]) /)[0] || "";   // one line, for the tooltip
  const LAND = 134.9e3;   // land without Antarctica, in 1000 km²
  const area = km => (km >= 1000 ? `${(km / 1000).toFixed(km >= 9950 ? 0 : 1)} million km²` : km >= 1 ? `${d3.format(",")(km * 1000)} km²` : "under 1,000 km²");
  const share = km => { const p = km / LAND * 100; return p >= 10 ? `${Math.round(p)}%` : p >= 1 ? `${p.toFixed(1)}%` : p >= .1 ? `${p.toFixed(1)}%` : "<0.1%"; };
  // the state in a link: #mode=history&y=1550&state=ottoman-empire (made from its full name, so it survives a rebuild of the data)
  const slug = s => full(s).toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const lifeOf = s => { const l = DR.D.of[s]; return { a: Math.min(...l.map(r => r.a)), b: Math.max(...l.map(r => r.b)), max: l.reduce((m, r) => (r.km > m.km ? r : m)) }; };
  const now = s => DR.D.of[s].find(r => r.a <= year && r.b >= year);
  const span = (a, b) => (b >= LAST ? `since ${ylab(a)}` : a === b ? ylab(a) : a < 0 && b < 0 ? `${-a} to ${-b} BC` : a >= 0 && b >= 0 && a < 1000 && b < 1000 ? `AD ${a} to ${b}` : `${ylab(a)} to ${b < 1000 ? ylab(b) : b}`);

  // ---- the year ----------------------------------------------------------------------------------------------------------
  // the timeline gives recent centuries more room, because far more changed (and is known)
  const AT = d3.scaleLinear([FIRST, -1000, 1, 1000, 1500, 1800, 1950, LAST, TODAY], [0, .1, .26, .46, .62, .79, .94, .985, 1]).clamp(true);
  const fix = y => { y = Math.max(FIRST, Math.min(TODAY, Math.round(y))); return y === 0 ? 1 : y; };
  const fromHash = () => { const m = /[#&]y=(-?\d+|today)/i.exec(location.hash); return m ? (/today/i.test(m[1]) ? TODAY : fix(+m[1])) : null; };
  let year = fromHash() ?? fix(Number(ls("atlas.histyear") === "Today" ? TODAY : ls("atlas.histyear") || 1650));
  const linkedState = () => new URLSearchParams(location.hash.slice(1)).get("state");
  let wanted = linkedState();   // a state from a link, until the borders are loaded; read here because app.js rewrites the address
  let ready = false, failed = false, story = null, at = 0, sel = null, spot = null, hashTimer = 0;   // sel: state on the card, spot: { ll, id } the place that was tapped
  const isToday = () => year >= TODAY;

  function set(y, { fade = 160, by } = {}) {
    y = fix(y);
    const was = year; year = y;
    if (by !== "play") stop();
    if (by !== "story" && by !== "play" && story) endStory();
    const flip = was >= TODAY !== y >= TODAY;
    document.body.classList.toggle("hist-today", active() && isToday());
    if (ready) { DR.setYear(Math.min(LAST, y), fade); if (active()) DR.show2(!isToday()); }
    if (flip && active()) { if (isToday()) close(); else if (APP.state.selected || APP.state.part) APP.select(null); }
    bar?.sync(); if (flip && active()) APP.refresh(); else panel();
    if (sel != null || spot) card();
    ls("atlas.histyear", isToday() ? "Today" : String(y));
    saveHash();
  }
  function saveHash() { clearTimeout(hashTimer); hashTimer = setTimeout(() => { if (active()) APP.writeHash(); }, 400); }
  function arrive() {   // open the state a link asks for
    if (!wanted || !ready || !active()) return;
    const l = DR.D.states.map((q, s) => s).filter(s => DR.D.of[s].length && slug(s) === wanted), s = l.find(now) ?? l[0];
    wanted = null; if (s != null) { endStory(); open(s, { go: true }); } else saveHash();
  }
  DR.show2 = v => { if (DR.on !== v) DR.show(v); };

  // events stay on the map for a while: longer in ages where less is known
  const linger = y => (y < -500 ? 60 : y < 500 ? 25 : y < 1500 ? 14 : y < 1900 ? 7 : 3);
  const eventsAt = y => EVENTS.filter(e => e.y <= y && y <= e.y + linger(e.y)).slice(-4).reverse();

  // ---- play -----------------------------------------------------------------------------------------------------------------
  let raf = 0, speed = Number(ls("atlas.histspeed")) || 1, only = null;
  function play(until = TODAY, from) {
    stop(); if (from != null) set(from, { by: "play" }); else if (year >= until) set(FIRST, { by: "play" });
    let t = AT(year), last = performance.now(), drawn = 0; const end = AT(until);
    const step = n => {
      t += Math.min(80, n - last) / 1000 * speed / 80; last = n;     // 80 seconds from the first cities to today
      const y = Math.min(until, fix(AT.invert(t)));
      if (y !== year && n - drawn > 110) { drawn = n; set(y, { fade: 150, by: "play" }); }
      if (t >= end || y >= until) { stop(); if (only) { only = null; DR.pick(null); card(); } return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); bar?.sync();
  }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; if (only) { only = null; if (!story) DR.pick(null); } bar?.sync(); } }
  // run through the years to y (stories)
  function glide(y, done) {
    cancelAnimationFrame(raf); raf = 0;
    if (calm) { set(y, { by: "story" }); return done?.(); }
    const a = AT(year), b = AT(y), t0 = performance.now(), ms = Math.min(2600, 700 + Math.abs(b - a) * 9000); let drawn = 0;
    const step = n => {
      const u = Math.min(1, (n - t0) / ms), q = u >= 1 ? y : fix(AT.invert(a + (b - a) * d3.easeCubicInOut(u)));
      if (q !== year && (u >= 1 || n - drawn > 110)) { drawn = n; set(q, { fade: 140, by: "story" }); }
      if (u < 1) raf = requestAnimationFrame(step); else { raf = 0; bar?.sync(); done?.(); }
    };
    raf = requestAnimationFrame(step);
  }

  // ---- timeline --------------------------------------------------------------------------------------------------------------
  const ICON = { share: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`, play: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`, pause: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>` };
  let bar = null;
  function timeline() {
    const el = document.createElement("div"); el.className = "hbar"; el.hidden = true;
    el.innerHTML = `<div class="hb-top"><button type="button" class="hb-play" aria-label="Play through history">${ICON.play}</button>
        <button type="button" class="hb-year" title="Type a year"></button><form class="hb-form" hidden><input type="text" inputmode="text" aria-label="Go to year, for example 1453 or 44 BC" placeholder="1453 or 44 BC" enterkeyhint="go"></form>
        <p class="hb-now" aria-live="polite"></p>
        <button type="button" class="hb-speed" title="Speed" aria-label="Speed"></button><button type="button" class="hb-prev" aria-label="One change back" title="One change back (←)">‹</button><button type="button" class="hb-next" aria-label="One change on" title="One change on (→)">›</button></div>
      <div class="hb-line"><svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 30"></svg><div class="hb-labels" aria-hidden="true"></div><i class="hb-knob"></i>
        <input type="range" min="0" max="2000" step="1" aria-label="Year"></div>`;
    document.querySelector(".map-wrap").appendChild(el);
    const $ = s => el.querySelector(s), range = $("input[type=range]"), yb = $(".hb-year"), form = $(".hb-form"), inp = form.querySelector("input");
    $(".hb-labels").innerHTML = [[-3000, "3000 BC"], [-1000, "1000 BC"], [1, "AD 1"], [500, "500"], [1000, "1000"], [1500, "1500"], [1800, "1800"], [1900, "1900"], [TODAY, "Today"]].map(([y, t]) => `<span style="left:${AT(y) * 100}%"${[-3000, 500, 1900].includes(y) ? ' class="wide"' : ""}>${t}</span>`).join("");
    range.addEventListener("input", () => { let y = AT.invert(range.value / 2000); if (range.value >= 1994) y = TODAY; set(y, { fade: 0 }); });
    range.addEventListener("keydown", ev => { if (/^Arrow(Left|Right)$/.test(ev.key)) { ev.preventDefault(); ev.stopPropagation(); change(ev.key === "ArrowLeft" ? -1 : 1); } });
    $(".hb-play").onclick = () => (raf && !story ? stop() : (endStory(), play()));
    $(".hb-prev").onclick = () => change(-1); $(".hb-next").onclick = () => change(1);
    $(".hb-speed").onclick = () => { speed = { .5: 1, 1: 2, 2: 4, 4: .5 }[speed] || 1; ls("atlas.histspeed", String(speed)); sync(); };
    yb.onclick = () => { stop(); yb.hidden = true; form.hidden = false; inp.value = ""; inp.focus(); };
    const closeForm = () => { form.hidden = true; yb.hidden = false; };
    form.onsubmit = ev => { ev.preventDefault(); const m = /(-?\d+)\s*(b\.?\s*c|v\.?\s*chr)?/i.exec(inp.value); if (/today|heute/i.test(inp.value)) set(TODAY); else if (m) set(m[2] ? -Math.abs(+m[1]) : +m[1]); closeForm(); };
    inp.onblur = closeForm; inp.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Escape") closeForm(); });
    function draw() {   // how much changed when, and a tick for every event
      const n = new Array(100).fill(0);
      DR.D.recs.forEach(r => { n[Math.min(99, AT(r.a) * 100 | 0)]++; });
      const m = d3.max(n), h = v => 22 * Math.sqrt(v / m), x = i => i * 10 + 5;
      $(".hb-line svg").innerHTML = `<path class="hb-hill" d="M0 26${n.map((v, i) => `L${x(i)} ${(26 - h(v)).toFixed(1)}`).join("")}L1000 26Z"/>` + EVENTS.map(e => `<rect class="hb-ev" x="${(AT(e.y) * 1000 - 1).toFixed(1)}" y="22" width="1.6" height="8"/>`).join("");
    }
    function sync() {
      range.value = Math.round(AT(year) * 2000); range.setAttribute("aria-valuetext", ylab(year)); $(".hb-knob").style.left = AT(year) * 100 + "%";
      yb.textContent = ylab(year); const pb = $(".hb-play"), p = !!raf && !story; if (pb.dataset.on !== String(p)) { pb.dataset.on = p; pb.innerHTML = p ? ICON.pause : ICON.play; pb.setAttribute("aria-label", p ? "Pause" : "Play through history"); }
      $(".hb-speed").textContent = speed === .5 ? "½×" : speed + "×";
      const e = !isToday() && eventsAt(year)[0], t = e ? `<b>${esc(e.t)}</b><small>${ylab(e.y)}</small>` : `<b>${esc(era(year))}</b>`; const now = $(".hb-now"); if (now.dataset.t !== t) { now.dataset.t = t; now.innerHTML = t; }
    }
    return { el, sync, draw };
  }
  // to the next year in which a border moved
  function change(d) {
    if (!ready) return;
    if (d > 0) { const n = DR.steps.find(s => s > year); set(n ?? TODAY); }
    else { if (isToday()) return set(LAST); const k = DR.stepOf(year); set(DR.steps[k] < year ? DR.steps[k] : DR.steps[Math.max(0, k - 1)]); }
  }

  // ---- panel (the map's key) ---------------------------------------------------------------------------------------------------
  const SW = [["names", "Names"], ["cities", "Cities"], ["events", "Events"], ["today", "Today's borders"]];
  SW.forEach(([k]) => { const v = ls("atlas.hist." + k); if (v) DR.opt[k] = v === "1"; });
  const title = () => (isToday() ? "Borders today" : `The world in ${ylab(year)}`);
  function top() {
    if (isToday()) return "";
    if (failed) return `<p class="hp-note">The old borders could not be loaded. <button type="button" class="link" data-h="retry">Try again</button></p>`;
    if (!ready) return `<p class="hp-note">Loading 5,400 years of borders…</p>`;
    const S = DR.slice(year), by = d3.rollups(S.recs, v => d3.sum(v, r => r.km), r => short(r.s)).slice(0, 7).sort((a, b) => b[1] - a[1]), m = by[0]?.[1] || 1;
    return `<ol class="hp-top">${by.map(([n, km]) => { const s = S.recs.find(r => short(r.s) === n).s; return `<li><button type="button" data-h="state" data-s="${s}"><i style="background:${colour(s)}"></i><span>${esc(n)}</span><small>${share(km)}</small><b style="width:${Math.max(2, km / m * 100)}%;background:${colour(s)}"></b></button></li>`; }).join("")}</ol>
      <p class="hp-note">Largest by share of the world's land. ${S.recs.length} ${S.recs.length === 1 ? "state" : "states"} on the map${year < 1500 ? ". Plain land: peoples without a state, or nothing known" : ""}.</p>`;
  }
  const chips = () => `<div class="hp-chips">${SW.map(([k, t]) => `<button type="button" data-h="opt" data-k="${k}" aria-pressed="${DR.opt[k]}">${t}</button>`).join("")}</div>`;
  const header = () => `<div class="hp"><div class="hp-live">${top()}</div>${isToday() ? "" : chips()}
      <button type="button" class="hp-stories" data-h="stories"><span>Stories</span><small>${STORIES.length} journeys through time</small></button>
      <label class="hp-find"><span class="visually-hidden">Find a state of the past</span><input type="search" placeholder="Find a state, e.g. Inca Empire" autocomplete="off" data-h-find></label><div class="hp-hits"></div></div>`;
  let panelKey = "";
  function panel() {   // only the part that changes with the year, so typing in the search field isn't interrupted
    const lg = document.getElementById("legend"); if (!active() || !lg) return;
    const h = lg.querySelector(".lg-sub"), l = lg.querySelector(".hp-live"); if (h) h.textContent = title();
    const key = ready ? DR.stepOf(year) + "|" + (year < 1500) + isToday() : ""; if (!l || (key && key === panelKey && l.childElementCount)) return;
    panelKey = key; l.innerHTML = top();
  }

  // ---- card: a state, or a place ---------------------------------------------------------------------------------------------------
  const el = document.createElement("aside"); el.id = "hcard"; el.className = "hcard"; el.hidden = true; el.setAttribute("aria-label", "History card");
  function chart(s) {   // its size over time
    const l = [...DR.D.of[s]].sort((p, q) => p.a - q.a), L = lifeOf(s); if (L.b - L.a < 8) return "";
    const x = d3.scaleLinear([L.a, L.b + 1], [0, 340]), y = d3.scaleLinear([0, L.max.km], [64, 4]); let d = "M0 64";
    l.forEach((r, i) => { const p = l[i - 1]; if (p && r.a > p.b + 30) d += `V64H${x(r.a).toFixed(1)}`; d += `L${x(r.a).toFixed(1)} ${y(r.km).toFixed(1)}`; if (!l[i + 1] || l[i + 1].a > r.b + 1) d += `L${x(r.b + 1).toFixed(1)} ${y(r.km).toFixed(1)}`; });
    const c = year >= L.a && year <= L.b ? `<line x1="${x(year)}" x2="${x(year)}" y1="0" y2="64" class="hc-cur"/>` : "";
    return `<div class="hc-chart" data-h="scrub" data-a="${L.a}" data-b="${L.b}"><svg viewBox="0 0 340 66" preserveAspectRatio="none" role="img" aria-label="Size over time"><path d="${d}V64Z" fill="${colour(s)}"/>${c}</svg><p><span>${ylab(L.a)}</span><span>Its size over time</span><span>${L.b >= LAST ? "now" : ylab(L.b)}</span></p></div>`;
  }
  const heirCache = new Map();
  function heirs(r) {   // today's countries whose cities lie inside
    if (!heirCache.has(r.g)) { const n = new Map(); for (const c of window.NAMES?.places?.cities || []) if (COUNTRIES[c[1]] && DR.inside(r.g, c[2], c[3])) n.set(c[1], (n.get(c[1]) || 0) + 1); heirCache.set(r.g, [...n].sort((p, q) => q[1] - p[1]).map(p => p[0])); }
    return heirCache.get(r.g);
  }
  function stateHtml(s) {
    const L = lifeOf(s), r = now(s), em = empire(s), note = em?.text || noteOf(s), bl = r && DR.D.blocks[r.bl], h = r ? heirs(r) : [];
    return `<header><i style="background:${colour(s)}"></i><div><h2>${esc(short(s))}</h2><p>${full(s) !== short(s) ? esc(full(s)) + " · " : ""}${span(L.a, L.b)}</p></div><button type="button" class="c-ico hc-share" data-h="share" title="Share this state" aria-label="Share ${esc(short(s))}">${ICON.share}</button></header>
      ${bl ? `<p class="hc-part">Part of: <b>${esc(bl)}</b></p>` : ""}${note ? `<p class="hc-note">${esc(note)}</p>` : ""}${em ? `<p class="hc-cap"><span>Capital</span>${esc(em.capital)}</p>` : ""}
      ${r ? `<dl><div><dt>In ${ylab(year)}</dt><dd>${area(r.km)}</dd></div><div><dt>At its largest</dt><dd>${area(L.max.km)} <button type="button" class="link" data-h="go" data-y="${L.max.a}">${ylab(L.max.a)} ›</button></dd></div></dl>` : `<p class="hc-gone">Not on the map in ${ylab(year)}. <button type="button" class="link" data-h="go" data-y="${L.max.a}">Go to ${ylab(L.max.a)}, when it was largest ›</button></p>`}
      ${chart(s)}
      <div class="hc-btns"><button type="button" data-h="life">${ICON.play}Watch it rise and fall</button>${DR.D.states[s][1] ? `<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(DR.D.states[s][1].replace(/ /g, "_"))}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ""}</div>
      ${h.length ? `<h3>Today here</h3><p class="hc-heirs">${h.slice(0, 12).map(id => `<button type="button" data-h="country" data-id="${id}">${window.FLAGS?.img?.(id) || ""}${esc(COUNTRIES[id].name)}</button>`).join("")}${h.length > 12 ? `<span>and ${h.length - 12} more</span>` : ""}</p>` : ""}`;
  }
  const spotName = () => { const c = spot.id && COUNTRIES[spot.id], n = (window.NAMES?.places?.cities || []).map(q => [q, d3.geoDistance([q[2], q[3]], spot.ll) * 6371]).filter(q => q[1] < 130).sort((p, q) => p[1] - q[1])[0]; return n ? `Near ${n[0][0].split(",")[0]}${c ? `, ${c.name}` : ""}` : c ? c.name : "This place"; };
  function spotHtml() {
    const l = spot.list ||= DR.rulers(spot.ll); if (!l.length && !spot.id) return "";
    const nm = spot.name ||= spotName();
    return `<h3>Who ruled here</h3><p class="hc-where">${esc(nm)}</p><ol class="hc-rulers">${l.map(q => `<li class="${q.a <= year && q.b >= year ? "on" : ""}"><button type="button" data-h="ruler" data-y="${q.a}" data-b="${q.b}" data-s="${q.s}"><i style="background:${colour(q.s)}"></i><span>${esc(short(q.s))}</span><small>${span(q.a, q.b)}</small></button></li>`).join("")}
      ${spot.id ? `<li class="${isToday() ? "on" : ""}"><button type="button" data-h="country" data-id="${spot.id}"><i class="hc-now"></i><span>${esc(COUNTRIES[spot.id].name)}</span><small>today ›</small></button></li>` : ""}</ol>${l.length ? "" : `<p class="hc-note">No state is recorded here before today's.</p>`}`;
  }
  let ev = null;
  function card(fresh) {
    const wasScroll = el.scrollTop, on = active() && ready && (sel != null || spot || ev);
    if (ready) saveHash();
    el.hidden = !on; document.body.classList.toggle("hcard-open", !!on && !el.hidden);
    if (!on) return;
    if (APP.state.selected || APP.state.part) APP.select(null); // one card at a time
    const none = sel == null && spot && !ev ? `<header><i class="hc-now"></i><div><h2>No state here</h2><p>${ylab(year)}</p></div></header><p class="hc-note">People lived almost everywhere. The sources just know no state with borders here at this time.</p>` : "";
    el.innerHTML = `<button type="button" class="card-close" data-h="close" aria-label="Close">×</button><button type="button" class="hc-grip" data-h="grip" aria-label="Larger or smaller"></button>${ev ? `<div class="hc-event"><small>${ylab(ev.y)}</small><h2>${esc(ev.t)}</h2><p>${esc(ev.d)}</p></div>` : ""}${sel != null ? stateHtml(sel) : none}${spot ? spotHtml() : ""}`;
    el.scrollTop = fresh ? 0 : wasScroll;
    if (fresh && spot) { const o = el.querySelector(".hc-rulers .on"), b = el.querySelector(".hc-rulers"); if (o && b) b.scrollTop = o.offsetTop - b.offsetTop - 60; }
  }
  function open(s, { go = false } = {}) {
    sel = s; spot = null; ev = null;
    const L = lifeOf(s); if (go && !now(s)) set(L.max.a);
    card(true); if (go) look(s);
    document.getElementById("legend").classList.remove("open");
  }
  function look(s) {   // bring the state into view
    const r = now(s) || lifeOf(s).max, b = d3.geoBounds({ type: "MultiPoint", coordinates: big(r) }), w = (b[1][0] - b[0][0] + 360) % 360 || 1, h = b[1][1] - b[0][1] || 1;
    APP.flyTo([b[0][0] + w / 2, (b[0][1] + b[1][1]) / 2], Math.max(1, Math.min(7, Math.min(170 / w, 80 / h) * (small() ? .8 : 1))));
  }
  const big = r => { const g = DR.D.shapes[r.g]; let best = null, m = 0; for (const po of g) { const n = d3.sum(po[0], i => DR.D.arcs[i < 0 ? ~i : i].length); if (n > m) { m = n; best = po[0]; } } return best.flatMap(i => DR.D.arcs[i < 0 ? ~i : i]); };
  function close() { sel = null; spot = null; ev = null; card(); }

  // a click on the map
  function click(ll, e) {
    document.getElementById("tooltip").hidden = true;
    if (isToday()) { const p = ll && APP.placeAt(ll); APP.select(p?.id || null); return; }
    if (!ready) return;
    const b = document.getElementById("map").getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, m = DR.marks.find(q => x >= q.x0 && x <= q.x1 && Math.abs(q.y - y) < 14);
    if (story) { if (m) return; endStory(); }
    if (m) { ev = m.e; sel = DR.hit(ev.ll)?.s ?? null; spot = null; return card(true); }
    if (!ll || !DR.isLand(ll) && !DR.hit(ll)) return close();
    ev = null; sel = DR.hit(ll)?.s ?? null; spot = { ll, id: APP.placeAt(ll)?.id };
    if (!raf) DR.pick(null);
    card(true);
  }

  // ---- stories ----------------------------------------------------------------------------------------------------------------------
  const box = document.createElement("section"); box.className = "hstory"; box.hidden = true; box.setAttribute("aria-label", "Story");
  function stories() {
    stop(); close(); endStory(); document.getElementById("legend").classList.remove("open");
    box.className = "hstory list"; box.hidden = false; document.body.classList.add("hstory-open");
    box.innerHTML = `<button type="button" class="card-close" data-h="endstory" aria-label="Close">×</button><h2>Stories</h2><div>${STORIES.map(s => `<button type="button" data-h="story" data-id="${s.id}"><i style="background:${s.c}"></i><span><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></span><em>${ylab(s.steps[0].y)}</em></button>`).join("")}</div>`;
  }
  function tell(id, i = 0) {
    stop(); close(); story = STORIES.find(s => s.id === id); at = i; if (isToday()) { set(story.steps[0].y, { by: "story" }); }
    const s = story.steps[i], n = story.steps.length;
    box.className = "hstory"; box.hidden = false; document.body.classList.add("hstory-open"); document.getElementById("legend").classList.remove("open");
    box.style.setProperty("--c", story.c);
    box.innerHTML = `<button type="button" class="card-close" data-h="endstory" aria-label="End the story">×</button><p class="hs-of">${esc(story.title)}<span>${i + 1} of ${n}</span></p><div class="hs-dots">${story.steps.map((q, j) => `<button type="button" data-h="step" data-i="${j}" class="${j === i ? "on" : j < i ? "done" : ""}" aria-label="${esc(q.t)}"></button>`).join("")}</div>
      <h2><small>${ylab(s.y)}</small>${esc(s.t)}</h2><p>${esc(s.d)}</p><div class="hs-nav"><button type="button" data-h="step" data-i="${i - 1}" ${i ? "" : "disabled"}>Back</button><button type="button" class="next" data-h="${i < n - 1 ? "step" : "stories"}" data-i="${i + 1}">${i < n - 1 ? "Next" : "More stories"}</button></div>`;
    const pick = () => { if (story && story.steps[at] === s) DR.pick(s.s ? new Set(DR.D.states.map((q, j) => j).filter(j => s.s.test(full(j)))) : null); };
    const k = small() ? Math.max(1, s.k * 1.15) : s.k;
    DR.pick(null); APP.stopSpin(); APP.flyTo(small() ? [s.ll[0], s.ll[1] - 14 / k] : s.ll, k); glide(s.y, pick);
  }
  function endStory() { if (box.hidden) return; box.hidden = true; document.body.classList.remove("hstory-open"); if (story) { story = null; DR.pick(null); cancelAnimationFrame(raf); raf = 0; } }

  // ---- buttons -------------------------------------------------------------------------------------------------------------------------
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-h]"); if (!b) return;
    const d = b.dataset;
    ({
      state: () => open(+d.s, { go: true }), go: () => { const s = sel; set(+d.y); if (s != null) look(s); }, close, retry: () => { failed = false; start(); },
      ruler: () => { sel = +d.s; ev = null; if (year < +d.y || year > +d.b) set(+d.y); card(); }, country: () => { const id = d.id; close(); endStory(); APP.select(id, { zoomIn: false }); },
      opt: () => { const k = d.k, v = DR.opt[k] = !DR.opt[k]; ls("atlas.hist." + k, v ? "1" : "0"); b.setAttribute("aria-pressed", v); DR.frame(true, k === "today" ? 200 : 0); },
      stories, story: () => tell(d.id), step: () => tell(story.id, +d.i), endstory: endStory, grip: () => el.classList.toggle("tall"),
      share: () => {   // /explore/ always leads to the newest version, so the link keeps working
        const y = now(sel) ? year : lifeOf(sel).max.a;
        EXPLORE.share({ title: `${short(sel)}, ${ylab(y)} · Travel Atlas`, url: `${location.origin}/explore/#mode=history&y=${y}&state=${slug(sel)}` });
      },
      life: () => { const s = sel, L = lifeOf(s); look(s); play(Math.min(TODAY - 1, L.b), L.a); only = s; DR.pick(new Set([s])); if (small()) { close(); } else { sel = s; card(); } },
      scrub: () => { const r = b.querySelector("svg").getBoundingClientRect(); set(+d.a + (+d.b - +d.a) * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); },
    }[d.h] || (() => {}))();
  });
  document.addEventListener("input", e => {
    if (!e.target.matches?.("[data-h-find]")) return;
    const q = e.target.value.trim().toLowerCase(), out = e.target.closest(".hp").querySelector(".hp-hits"); if (!ready || q.length < 2) { out.innerHTML = ""; return; }
    const l = DR.D.states.map((s, i) => [i, (s[0] + " " + short(i)).toLowerCase()]).filter(s => s[1].includes(q)).map(([i, n]) => [i, (n.startsWith(q) ? 1e6 : 0) + lifeOf(i).max.km]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    out.innerHTML = l.map(([i]) => { const L = lifeOf(i); return `<button type="button" data-h="state" data-s="${i}"><i style="background:${colour(i)}"></i><span>${esc(full(i))}</span><small>${span(L.a, L.b)}</small></button>`; }).join("") || `<p class="hp-note">No state with that name.</p>`;
  });
  document.addEventListener("keydown", e => {
    if (!active() || e.target.closest?.("input, select, textarea, dialog, [contenteditable]")) return;
    if (e.key === "Escape") { if (!box.hidden) endStory(); else close(); }
    if (story && /^Arrow(Left|Right)$/.test(e.key)) { const i = at + (e.key === "ArrowLeft" ? -1 : 1); if (story.steps[i]) tell(story.id, i); return; }
    if (e.key === "ArrowLeft") change(-1); if (e.key === "ArrowRight") change(1);
    if (e.key === " " && !e.target.closest?.("button, a, summary")) { e.preventDefault(); raf ? stop() : play(); }
  });

  // ---- the map in the list of maps ---------------------------------------------------------------------------------------------------------
  MODES.push({
    id: "history", noRows: true, label: "Borders in history", start: true, get title() { return title(); }, get header() { panelKey = ""; return header(); },
    legend: [{ key: "c", label: "Countries", color: "var(--pol-1)" }], classify: c => (c ? "c" : null), shade: c => (isToday() ? `var(--pol-${window.V10_POL?.[c.id] || 1})` : "var(--hist-land)"),
    value: c => (isToday() ? c.capital && "Capital: " + c.capital : null), click, hash: p => { p.set("y", isToday() ? "today" : year); const s = wanted || (sel != null ? slug(sel) : null); if (s) p.set("state", s); },
    hover(ll, c) {
      if (isToday()) return null; if (!ready || !ll) return "";
      const r = DR.hit(ll), bl = r && DR.D.blocks[r.bl];
      return `${r ? `<strong><span class="tt-sw" style="background:${colour(r.s)}"></span>${esc(short(r.s))}</strong>` : `<strong>No state known here</strong>`} <span class="tt-value">${ylab(year)}</span>${bl ? `<br><span class="tt-value">Part of: ${esc(bl)}</span>` : ""}${r && noteOf(r.s) ? `<span class="tt-note">${esc(noteOf(r.s))}</span>` : ""}${c ? `${r && noteOf(r.s) ? "" : "<br>"}<span class="tt-value">Today: ${esc(c.name)}</span>` : ""}`;
    },
    note: "Every change of borders the sources know, from the first cities to today. Click anywhere to see who ruled there through the ages. Old borders are approximate: they were rarely lines, and before AD 1000 much is unknown. Dates can be a few years off, and some states are left out. States that carry on from one another keep their colour, and lands held by a large empire take shades of its colour. Events, cities and stories are written by us.",
  });
  if (window.MAP_INFO) MAP_INFO.history = { what: "States and their borders from 3400 BC to 2012, then today's countries.", src: "Cliopatria, Seshat Global History Databank (CC BY 4.0), corrected, simplified and drawn by us", url: "https://github.com/Seshat-Global-History-Databank/cliopatria", ed: "Bennett et al. 2025", taken: "2026-12-25" };

  function start() {
    if (ready) return;
    DR.load().then(() => { ready = true; bar.draw(); DR.setYear(Math.min(LAST, year)); if (active()) { DR.show(!isToday()); APP.refresh(); } bar.sync(); arrive(); }).catch(e => { console.warn("old borders", e); failed = true; panelKey = ""; panel(); });
  }
  function mode() {
    const on = active();
    document.body.classList.toggle("hist-on", on); document.body.classList.toggle("hist-today", on && isToday());
    bar.el.hidden = !on;
    // the globe turns to the old world, where most of the oldest states are, and holds still
    if (on && APP.globe) setTimeout(() => { if (active() && APP.globe && !story) { APP.stopSpin(); APP.flyTo([48, 32], Math.max(1, APP.k)); } }, 60);
    if (on) { document.body.classList.add("has-year-bar"); start(); if (ready) DR.show(!isToday()); bar.sync(); setTimeout(arrive, 80); }
    else { stop(); endStory(); close(); DR.show(false); if (!["explorers", "night", "population", "age", "life", "fert", "sex"].includes(window.ACTIVE_MODE?.id)) document.body.classList.remove("has-year-bar"); }
  }
  // a link opened while the atlas is already open. Listens before app.js does, which rewrites the address
  addEventListener("hashchange", () => { const y = fromHash(); wanted = linkedState(); if (y != null && y !== year) set(y); setTimeout(arrive, 80); });
  whenApp(() => {
    bar = timeline(); const wrap = document.querySelector(".map-wrap"); wrap.append(box); document.querySelector(".layout").append(el);
    // redraw with the map: after a resize, a turn of the globe, a change of projection
    APP.addLayer((g, path, moving) => DR.frame(true, 0, !!moving || !!document.body.classList.contains("map-moving")));
    document.addEventListener("atlas:mode", mode);
    new MutationObserver(() => DR.frame(true)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // the country card and the history card never lie on top of each other
    new MutationObserver(() => { if (!document.getElementById("card").hidden) { close(); endStory(); } }).observe(document.getElementById("card"), { attributes: true, attributeFilter: ["hidden"] });
    mode();
  });
  return { eventsAt, short, set, tell, get year() { return year; }, get ready() { return ready; }, play, stop, open };
})();
