/* v0.13: a geography quiz on our own map: find the country, whose flag is this, name the capital.
   v0.18.9: guess the map: the colours of one of our maps without its name, four names to choose from.
   Ten questions, by continent and in two levels. Best scores stay on this device (atlas.quiz).
   v0.21.0: every round has a seed, a short code that decides its questions and answers. A shared result carries it, so a friend
   gets the same ten: /play/<kind>/?region=…&level=hard&seed=…&score=… leads to /explore/#quiz=<kind>&… (invite below). The
   pages in /play/ are made by scripts/build_facts_pages.js.
   v0.22.0: a new menu. One tap on a game starts it; every game shows a small example of itself, made from the chosen part of
   the world; "Today's ten" is a game with the date as its seed, the same for everybody (atlas.quiz, daily). Four more games: name that shape,
   more or less, who's the neighbour, mystery country. */
window.QUIZ = (() => {
  const esc = s => Card.esc(s);
  const KINDS = {
    map: ["Find it on the map", "You get a name, you tap the country"], shape: ["Name that shape", "You see the outline of a country"],
    flag: ["Whose flag is this?", "Four countries to choose from"], more: ["More or less", "Two countries: which has more?"],
    capital: ["Name the capital", "Four cities to choose from"], neighbour: ["Who's the neighbour?", "One of four shares a border"],
    guess: ["Guess the map", "You see the colours, you say what they show"], mystery: ["Mystery country", "A few clues, four countries"],
  };
  const REGIONS = ["Africa", "Americas", "Asia", "Europe", "Oceania"], N = 10;
  const VIEW = { "": [[14, 25], 1], Africa: [[18, 2], 2], Americas: [[-78, 8], 1.25], Asia: [[88, 30], 1.9], Europe: [[16, 54], 3.6], Oceania: [[152, -20], 2] };
  const HALF = new Set(["SOM", "CYP"]);   // drawn without Somaliland and the north, so the outline would mislead
  const SMALL = { map: 9000, shape: 9000 };   // km²: smaller countries can't be tapped fairly
  let set = { kind: "map", region: "", hard: false }, g = null, dlg = null, bar = null, back = null;
  const store = () => { try { return JSON.parse(localStorage.getItem("atlas.quiz")) || {}; } catch { return {}; } };
  const save = more => { try { localStorage.setItem("atlas.quiz", JSON.stringify({ ...store(), ...more })); } catch { /* private mode */ } };
  const onMap = s => s.kind === "map" || s.kind === "guess";   // played on the big map, not in the dialog
  // these are always about the whole world: maps, and neighbours in Oceania, where only one country has a land border
  const reg = s => (s.kind === "guess" || (s.kind === "neighbour" && s.region === "Oceania") ? "" : s.region);
  const keyOf = s => [s.kind, reg(s) || "World", s.hard ? "hard" : "easy"].join("/");
  try { const l = store().last; if (l && KINDS[l.kind]) set = l; } catch { /* first time */ }
  // the order comes from the seed and the id of each thing, so it is the same for everybody, also when one of them has a few countries more
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^ (h >>> 16)) >>> 0; };
  const mix = (a, salt = "") => a.map(x => [hash(`${g?.seed}/${salt}/${x.id}`), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const newSeed = () => Math.random().toString(36).slice(2, 8);

  // ---- who borders whom, on land ----
  // from data/world.topo.json, the same in the world-countries list (checked 2026-12-29). NOT_SURE: pairs where the answer depends on
  // overseas territories, bridges, a few hundred metres or who is asked: never the right answer and never a wrong one
  const NEXT = {}, NOT_SURE = new Set("BRA-FRA FRA-SUR FRA-NLD BWA-ZMB NAM-ZWE ESP-MAR ESP-GBR CYP-GBR FRA-GBR IND-LKA CHN-PAK AFG-IND CAN-DNK DNK-SWE ALB-SRB MYS-SGP BHR-SAU ARE-QAT CUB-USA RUS-USA EGY-SAU IRN-KWT ISR-SAU".split(" "));
  for (const l of "AFG:CHNIRNPAKTJKTKMUZB AGO:CODCOGNAMZMB ALB:GRCMKDMNEXKX AND:ESPFRA ARE:OMNSAU ARG:BOLBRACHLPRYURY ARM:AZEGEOIRNTUR AUT:CHECZEDEUHUNITALIESVKSVN AZE:GEOIRNRUSTUR BDI:CODRWATZA BEL:DEUFRALUXNLD BEN:BFANERNGATGO BFA:CIVGHAMLINERTGO BGD:INDMMR BGR:GRCMKDROUSRBTUR BIH:HRVMNESRB BLR:LTULVAPOLRUSUKR BLZ:GTMMEX BOL:BRACHLPERPRY BRA:COLGUYPERPRYSURURYVEN BRN:MYS BTN:CHNIND BWA:NAMZAFZWE CAF:CMRCODCOGSDNSSDTCD CAN:USA CHE:DEUFRAITALIE CHL:PER CHN:INDKAZKGZLAOMMRMNGNPLPAKPRKRUSTJKVNM CIV:GHAGINLBRMLI CMR:COGGABGNQNGATCD COD:COGRWASSDTZAUGAZMB COG:GAB COL:ECUPANPERVEN CRI:NICPAN CZE:DEUPOLSVK DEU:DNKFRALUXNLDPOL DJI:ERIETHSOM DOM:HTI DZA:LBYMARMLIMRTNERTUN ECU:PER EGY:ISRLBYPSESDN ERI:ETHSDN ESP:FRAPRT EST:LVARUS ETH:KENSDNSOMSSD FIN:NORRUSSWE FRA:ITALUXMCO GAB:GNQ GBR:IRL GEO:RUSTUR GHA:TGO GIN:GNBLBRMLISENSLE GMB:SEN GNB:SEN GRC:MKDTUR GTM:HNDMEXSLV GUY:SURVEN HND:NICSLV HRV:HUNMNESRBSVN HUN:ROUSRBSVKSVNUKR IDN:MYSPNGTLS IND:MMRNPLPAK IRN:IRQPAKTKMTUR IRQ:JORKWTSAUSYRTUR ISR:JORLBNPSESYR ITA:SMRSVNVAT JOR:PSESAUSYR KAZ:KGZRUSTKMUZB KEN:SOMSSDTZAUGA KGZ:TJKUZB KHM:LAOTHAVNM KOR:PRK KWT:SAU LAO:MMRTHAVNM LBN:SYR LBR:SLE LBY:NERSDNTCDTUN LSO:ZAF LTU:LVAPOLRUS LVA:RUS MDA:ROUUKR MEX:USA MKD:SRBXKX MLI:MRTNERSEN MMR:THA MNE:SRBXKX MNG:RUS MOZ:MWISWZTZAZAFZMBZWE MRT:SEN MWI:TZAZMB MYS:THA NAM:ZAFZMB NER:NGATCD NGA:TCD NOR:RUSSWE OMN:SAUYEM POL:RUSSVKUKR PRK:RUS QAT:SAU ROU:SRBUKR RUS:UKR RWA:TZAUGA SAU:YEM SDN:SSDTCD SRB:XKX SSD:UGA SVK:UKR SWZ:ZAF SYR:TUR TJK:UZB TKM:UZB TZA:UGAZMB ZAF:ZWE ZMB:ZWE".split(" ")) {
    const [a, bs] = l.split(":"); for (const b of bs.match(/.../g)) { (NEXT[a] ||= []).push(b); (NEXT[b] ||= []).push(a); }
  }
  const touches = (a, b) => NEXT[a]?.includes(b) || NOT_SURE.has([a, b].sort().join("-"));
  // names that need "the" in a sentence
  const THE = new Set("ARE BHS CAF COG COM DOM GBR GMB MDV MHL NLD PHL SLB SYC USA".split(" ")), the = c => (THE.has(c.id) ? "the " : "") + c.name;

  // ---- more or less ----
  // [least distance on the easy level, on the hard level]: a ratio, or a difference in years. Close calls are never asked
  const big = n => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} million` : Number(n.toPrecision(3)).toLocaleString("en-US"));
  const OWN_AREA = new Set(["DNK", "FRA", "NOR"]);   // their area depends on what is counted (Greenland, overseas, Svalbard)
  const METRICS = [
    { q: "Where do more people live?", v: c => c.population, f: v => `${big(v)} people`, ratio: [1.6, 1.2] },
    { q: "Which country is bigger?", v: c => c.area_km2, f: v => `${big(v)} km²`, ratio: [1.6, 1.25], skip: OWN_AREA },
    { q: "Where do people live longer?", v: c => c.life_expectancy, f: v => `${v.toFixed(1)} years`, diff: [5, 2.5] },
    { q: "Which country is richer per person?", v: c => c.gdp_pc_usd, f: v => `$${big(v)} a year${usd() ? ` (€${big(v * usd())})` : ""}`, ratio: [2, 1.35] },
    { q: "Where are people older on average?", v: c => c.median_age, f: v => `half are over ${v.toFixed(0)}`, diff: [6, 3] },
  ];
  const usd = () => { const r = COUNTRIES.USA?.fx?.rate; return r ? 1 / r : 0; };
  const apart = (m, a, b, hard) => { const x = m.v(a), y = m.v(b), n = hard ? 1 : 0; return m.ratio ? Math.max(x, y) / Math.min(x, y) >= m.ratio[n] : Math.abs(x - y) >= m.diff[n]; };

  // ---- mystery country ----
  // religion only where it is clear, money without the name of the country
  function clues(c) {
    const money = c.currencies[0].name.replace(/^.*CFA franc$/, "CFA franc").split(" "), coin = money.join(" ") === "CFA franc" ? "CFA franc" : c.id === "BIH" ? "convertible mark" : c.id === "VEN" ? "bolívar" : c.id === "ZWE" ? "" : money.at(-1);
    const faith = { Unaffiliated: "Most people have no religion", Judaism: "The main religion is Judaism" }[c.religion] || `Most people follow ${c.religion}`;
    const next = mix((NEXT[c.id] || []).map(id => COUNTRIES[id]).filter(Boolean), c.id + "/clue")[0], unsure = [...NOT_SURE].some(p => p.includes(c.id));
    return [["People", `${big(c.population)}`], c.religion_pct >= 60 && !/Folk/.test(c.religion) && ["Religion", faith], coin && !coin.toLowerCase().startsWith(c.name.slice(0, 5).toLowerCase()) && ["Money", `They pay with the ${coin === "CFA franc" ? coin : coin.toLowerCase()}`],
      next ? ["Neighbour", `It borders ${the(next)}`] : !unsure && ["Neighbour", "No land border with anybody"], ["Capital", `It starts with ${c.capital[0]}`], ["Traffic", `They drive on the ${c.drive}`]].filter(Boolean);
  }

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
  const NOT_ENTRY = new Set(["visited", "world", "living", "history", "explorers", "climate", "time"]), NOT_MAP = /^(visa-|plugs$|fx$)/;
  const KNOWN = new Set(["risk", "malaria", "water", "air", "lgbt", "weather", "rain", "sun", "budget", "drive", "langfamily", "english", "religion", "population", "density", "age", "life", "fert", "democracy", "gdp", "forest", "peak", "internet", "alcohol", "drink", "currency", "nuclear", "coffee", "safety", "exports", "gov"]);
  // these all show rich and poor countries, so on the easy level only one of them is among the four answers
  const RICH = new Set(["water", "air", "budget", "age", "life", "fert", "democracy", "corruption", "gdp", "internet", "coffee", "safety", "lgbt", "alcohol"]);
  const maps = () => FAMILIES.entries().filter(e => !NOT_ENTRY.has(e.key)).flatMap(e => e.maps.map(([id]) => ({ id, topic: e.key, name: FAMILIES.shortName(id) })))
    .filter(m => !NOT_MAP.test(m.id) && !MODES.find(x => x.id === m.id).within);
  const topicOf = m => SHELF.cats.findIndex(([, ids], i) => i && ids().includes(m.id));

  function pool(s) {
    if (s.kind === "guess") return maps().filter(m => s.hard || KNOWN.has(m.id));
    const all = Object.values(COUNTRIES).filter(c => (!reg(s) || c.region === reg(s)) && c.id !== "CYN" && (c.area_km2 || 0) >= (SMALL[s.kind] || 0) && (s.kind !== "shape" || !HALF.has(c.id)) && (s.kind !== "neighbour" || NEXT[c.id]?.length) && (s.kind !== "more" || METRICS.every(m => m.v(c) != null)) && (s.kind !== "capital" || (c.capital && !same(c.capital, c.name))));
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
      if (d.reg != null) { set.region = d.reg; choose(); }
      if (d.hard != null) { set.hard = d.hard === "1"; choose(); }
      if (d.play) { set.kind = d.play; start(set); }
      if ("daily" in d) start(today(), { seed: today().seed });
      if ("go" in d) start(d.go === "same" ? set : { ...g, day: 0 }, d.go === "same" ? dare : null);
      if (d.invite) shareGame({ ...set, kind: d.invite });
      if ("menu" in d) menu();
      if (d.a != null) answer(d.a);
      if ("next" in d) next();
      if (d.map) { dlg.close(); APP.setMode(d.map); }
      if (d.open) { dlg.close(); APP.select(d.open, { zoomIn: true }); }
      if ("share" in d) shareResult();
    });
    dlg.addEventListener("close", () => { if (g && !g.over && !onMap(g)) g = null; });
    document.addEventListener("keydown", ev => {
      if (!g || g.over || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (onMap(g) && ev.key === "Escape") { ev.stopImmediatePropagation(); leave(); return; }
      if (g.kind === "map") return;
      if ((dlg.open || g.kind === "guess") && /^[1-4]$/.test(ev.key) && !g.done) answer(g.opts[+ev.key - 1]?.id);
    }, true);
  }
  // ---- the menu ---------------------------------------------------------------------------------------
  // a game for every day: the date decides which one and is the seed of its questions
  const dayNo = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const today = () => { const n = dayNo(); return { kind: Object.keys(KINDS)[n % Object.keys(KINDS).length], region: "", hard: false, seed: "day" + n, day: n }; };
  const PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>';
  // the part of the world to show: west, south, east, north
  const BOX = { "": [-165, -52, 178, 74], Africa: [-19, -35, 52, 37], Americas: [-130, -54, -34, 66], Asia: [34, -9, 144, 52], Europe: [-23, 35, 44, 70], Oceania: [112, -46, 180, 1] };
  const land = () => APP.shapes.filter(d => d.properties.part !== "ATA");
  const lite = d => d.lite?.[0] || d;
  function framed(region, w, h, pad = 0, cover = false) {
    const [x0, y0, x1, y1] = BOX[region], mid = region ? (x0 + x1) / 2 : 0, p = d3.geoEqualEarth().rotate([-mid, 0]), pts = [];
    for (let i = 0; i <= 8; i++) for (const y of [y0, (y0 + y1) / 2, y1]) pts.push([x0 + (x1 - x0) * i / 8, y]);
    p.fitExtent([[pad, pad], [w - pad, h - pad]], { type: "MultiPoint", coordinates: pts });
    if (cover) { const xy = pts.map(p), sx = w / (d3.max(xy, q => q[0]) - d3.min(xy, q => q[0])), sy = h / (d3.max(xy, q => q[1]) - d3.min(xy, q => q[1])), k = Math.min(Math.max(sx, sy), region ? 2 : 1.5), t = p.translate(); p.scale(p.scale() * k).translate([w / 2 + (t[0] - w / 2) * k, h / 2 + (t[1] - h / 2) * k]); }
    return p;
  }
  const icons = {};
  function shapeOf(r) {   // the outline of a continent, for its button
    if (icons[r]) return icons[r];
    const W = 48, H = 36, p = r ? framed(r, W, H, 1) : d3.geoOrthographic().rotate([-15, -20]).fitExtent([[1, 1], [W - 1, H - 1]], { type: "Sphere" }), path = d3.geoPath(p).digits(1);
    const fs = land().filter(d => !r || COUNTRIES[d.properties.id]?.region === r).map(lite);
    return (icons[r] = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${r ? "" : `<path class="ring" d="${path({ type: "Sphere" })}"/>`}<path d="${path({ type: "FeatureCollection", features: fs })}"/></svg>`);
  }
  const some = a => a[Math.floor(Math.random() * a.length)];
  const REG_NAME = r => r || "World";
  function menu() {
    box(); g = null;
    const t = today(), done = store().daily?.day === t.day ? store().daily : null, run = streak();
    dlg.innerHTML = `<div class="settings qm"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2 tabindex="-1" autofocus>How well do you know the world?</h2>
      <button type="button" class="qm-day" data-daily><canvas aria-hidden="true"></canvas><span><small>Today's ten${run > 1 ? ` · ${run} days in a row` : ""}</small><b>${KINDS[t.kind][0]}</b><em>${done ? `You got ${done.score} of ${N}. A new game comes tomorrow.` : "A new game every day, the same for everybody"}</em></span><i class="qm-go">${PLAY}<span>${done ? "Again" : "Play"}</span></i></button>
      <div class="qm-set"><div class="qm-regs" role="group" aria-label="Part of the world">${["", ...REGIONS].map(r => `<button type="button" data-reg="${r}">${shapeOf(r)}<span>${REG_NAME(r)}</span></button>`).join("")}</div>
        <div class="qm-level" role="group" aria-label="Level">${[["0", "Easy", "the well-known ones"], ["1", "Hard", "all of them"]].map(([k, l, x]) => `<button type="button" data-hard="${k}"><b>${l}</b><small>${x}</small></button>`).join("")}</div></div>
      <div class="qm-games">${Object.entries(KINDS).map(([k, [name, sub]]) => `<article class="qm-game" data-game="${k}"><div class="qm-art"></div><button type="button" class="qm-hit" data-play="${k}"><b>${name}</b><small>${sub}</small><span class="qm-best"></span></button><i class="qm-go" aria-hidden="true">${PLAY}</i><button type="button" class="hs-share" data-invite="${k}" title="Share this game" aria-label="Share this game: ${name}">${SHARE.ICON}</button></article>`).join("")}</div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    paintLand(dlg.querySelector(".qm-day canvas"), "", () => "#fff", { line: null });
    choose();
  }
  // a part of the world or a level was chosen: only what changes is painted again, so the focus stays where it is
  function choose() {
    save({ last: set });
    for (const b of dlg.querySelectorAll("[data-reg], [data-hard]")) { const on = b.dataset.reg != null ? b.dataset.reg === set.region : b.dataset.hard === (set.hard ? "1" : "0"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    const all = store();
    for (const el of dlg.querySelectorAll(".qm-game")) {
      const kind = el.dataset.game, s = { ...set, kind }, best = all[keyOf(s)], n = Math.min(N, pool(s).length);
      el.querySelector(".qm-best").innerHTML = best == null ? `<em>${set.region && !reg(s) ? "Always the whole world" : "Not played yet"}</em>` : `<span class="qm-bar" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < best ? "on" : ""}"></i>`).join("")}</span><em>${best === n ? "Perfect!" : `Best ${best} of ${n}`}</em>`;
      example(kind, el.querySelector(".qm-art"), pool(s));
    }
  }
  // a small example of every game, a different one each time
  function example(kind, el, p) {
    if (kind === "map") {
      const c = some(p.filter(x => x.name.length < 13 && !THE.has(x.id))) || p[0];
      el.innerHTML = `<canvas></canvas><span class="qm-ask">Where is <b>${esc(the(c))}</b>?</span>`;
      return paintLand(el.firstChild, set.region, x => (!set.region || x?.region === set.region ? "var(--qm-land)" : "var(--qm-far)"), { cover: true });
    }
    if (kind === "guess") {
      const m = some(["life", "religion", "langfamily", "gdp", "age", "forest", "drive", "coffee", "population", "budget"].filter(id => p.some(q => q.id === id)).map(id => MODES.find(x => x.id === id)).filter(x => APP.colorOf(x, COUNTRIES.FRA)));   // some figures arrive a little later
      el.innerHTML = `<canvas></canvas><span class="qm-mark">?</span>`;
      return paintLand(el.firstChild, "", c => (m && c && APP.colorOf(m, c)) || "var(--nodata-grey)", { cover: true });
    }
    if (kind === "flag") {
      const a = d3.shuffle(p.filter(c => c.id !== "NPL")).slice(0, 3);   // Nepal's flag is no rectangle
      el.innerHTML = a.map(c => `<img src="flags/${c.iso2.toLowerCase()}.svg" alt="">`).join("");
      return;
    }
    if (kind === "shape") { el.innerHTML = outline(some(p), 220, 110, "qm-shape"); return; }
    if (kind === "more") {
      const [a, b] = d3.shuffle(p.filter(x => x.name.length < 10));
      el.innerHTML = [a, b].map(c => `<span><img src="flags/${c.iso2.toLowerCase()}.svg" alt="">${esc(c.name)}</span>`).join("<em>or</em>");
      return;
    }
    if (kind === "neighbour") {
      const c = some(p.filter(x => x.area_km2 > 60000 && x.area_km2 < 3e6 && x.name.length < 15)) || some(p);
      el.innerHTML = `<canvas></canvas><span class="qm-ask">What borders <b>${esc(the(c))}</b>?</span>`;
      const f = APP.shapes.find(d => d.properties.id === c.id && d.properties.part === c.id), [[x0, y0], [x1, y1]] = d3.geoBounds(lite(f)), at = d3.geoCentroid(lite(f)), r = Math.max(x1 < x0 ? 20 : (x1 - x0) / 2, (y1 - y0) / 2, 3) * 1.45;
      return paintLand(el.firstChild, "", x => (x === c ? "var(--qm-hot)" : "var(--qm-land)"), { p: (w, h) => d3.geoAzimuthalEqualArea().rotate([-at[0], -at[1]]).translate([w / 2, h * .38]).scale(h / 2 / (r * Math.PI / 180)).clipAngle(90) });
    }
    if (kind === "mystery") { el.innerHTML = d3.shuffle(clues(some(p)).slice(1)).slice(0, 3).map(([, v]) => `<span>${esc(v)}</span>`).join(""); return; }
    // the country and the first letter of its capital
    const c = some(p.filter(x => /^[A-Z][a-z]{2,8}$/.test(x.capital) && x.name.length < 15)) || some(p), one = c.capital.length < 10;
    el.innerHTML = `<b>${esc(c.name)}</b><span>${one ? [...c.capital].map((l, i) => `<i>${i ? "" : esc(l)}</i>`).join("") : `<i>?</i>`}</span>`;
  }
  function paintLand(cv, region, colour, { cover = false, line = "var(--qm-sea)", p = null } = {}) {
    const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    cv.width = w * k; cv.height = h * k;
    const x = cv.getContext("2d"), probe = document.createElement("i"), seen = new Map(); probe.hidden = true; cv.after(probe);
    const css = v => { if (!seen.has(v)) { probe.style.color = ""; probe.style.color = v; seen.set(v, getComputedStyle(probe).color); } return seen.get(v); };
    x.scale(k, k); x.lineWidth = .7; x.lineJoin = "round"; if (line) x.strokeStyle = css(line);
    const path = d3.geoPath(p ? p(w, h) : framed(region, w, h, 6, cover), x);
    for (const d of land()) { x.beginPath(); path(p ? d : lite(d)); x.fillStyle = css(colour(COUNTRIES[d.properties.id])); x.fill(); if (line) x.stroke(); }
    probe.remove();
  }
  // days in a row with today's game, still running when yesterday's was played
  const streak = () => { const d = store().daily; return d && d.day >= dayNo() - 1 ? d.run : 0; };
  function start(s, from) {
    const p = pool(s);
    g = { kind: s.kind, region: s.region, hard: s.hard, day: s.day || 0, seed: from?.seed || newSeed(), friend: from?.score ?? null, i: -1, score: 0, missed: [] };
    g.qs = mix(p, "q").slice(0, N);
    if (onMap(g)) { dlg.close(); enter(); }
    next();
  }
  function next() {
    clearTimeout(g.wait);
    if (++g.i >= g.qs.length) return finish();
    g.done = false; g.tries = 0;
    const c = g.q = g.right = g.qs[g.i];
    if (g.kind === "map") { for (const k in marks) delete marks[k]; APP.paint(); view(); return barText(); }
    if (g.kind === "guess") {
      shown = MODES.find(m => m.id === c.id);
      const t = topicOf(c), others = mix(maps().filter(m => m.id !== c.id), c.id);
      const near = others.filter(m => topicOf(m) === t), far = others.filter(m => KNOWN.has(m.id) && topicOf(m) !== t && !(RICH.has(c.id) && RICH.has(m.id)));
      const wrong = [];
      for (const m of g.hard ? [...near, ...others] : far) if (wrong.length < 3 && !wrong.includes(m) && (g.hard || !RICH.has(m.id) || !wrong.some(w => RICH.has(w.id)))) wrong.push(m);
      g.opts = mix([c, ...wrong], c.id + "/order");
      APP.paint(); if (!g.i) view(); return guessBar();
    }
    if (g.kind === "more") {
      const n = hash(g.seed) + g.i, rest = mix(p5(), c.id);
      for (let i = 0; i < METRICS.length; i++) {
        const m = METRICS[(n + i) % METRICS.length], r = m.skip?.has(c.id) ? null : rest.find(x => x.id !== c.id && !m.skip?.has(x.id) && !g.qs.includes(x) && apart(m, c, x, g.hard)) || rest.find(x => x.id !== c.id && !m.skip?.has(x.id) && apart(m, c, x, g.hard));
        if (r) { g.m = m; g.opts = mix([c, r], c.id + "/order"); g.right = m.v(c) > m.v(r) ? c : r; break; }
      }
      return card();
    }
    // wrong answers from the same part of the world, so it isn't too easy
    const others = Object.values(COUNTRIES).filter(x => x.id !== c.id && x.id !== "CYN" && (g.kind !== "capital" || x.capital) && (g.kind !== "neighbour" || !touches(c.id, x.id))
      && (g.kind !== "mystery" || Math.max(x.population, c.population) / Math.min(x.population, c.population) >= 1.5) && (g.kind !== "shape" || x.area_km2 >= 1000));
    const near = mix(others.filter(x => x.subregion === c.subregion), c.id), region = mix(others.filter(x => x.region === c.region), c.id), any = mix(others, c.id);
    const wrong = [...new Set([...near.slice(0, 2), ...region, ...any])].slice(0, 3);
    g.right = g.kind === "neighbour" ? mix(NEXT[c.id].map(id => COUNTRIES[id]).filter(x => x && x.id !== "CYN"), c.id + "/right")[0] : c;
    g.opts = mix([g.right, ...wrong], c.id + "/order");
    card();
  }
  const p5 = () => pool(g);
  const dots = () => `<span class="qz-dots" aria-label="Question ${g.i + 1} of ${g.qs.length}">${g.qs.map((q, i) => `<i class="${i < g.i || (i === g.i && g.done) ? (g.missed.includes(q) ? "bad" : "good") : i === g.i ? "now" : ""}"></i>`).join("")}</span>`;
  const duel = o => `<img src="flags/${o.iso2.toLowerCase()}.svg" alt=""><span>${esc(o.name)}</span><small>${g.done ? esc(g.m.f(g.m.v(o))) : ""}</small>`;
  const options = (picked, name) => `<div class="qz-opts${g.kind === "more" ? " two" : /^(shape|mystery)$/.test(g.kind) ? " pair" : ""}">${g.opts.map((o, i) => `<button type="button" data-a="${o.id}" ${g.done ? "disabled" : ""} class="${g.done ? (o.id === g.right.id ? "good" : o.id === picked ? "bad" : "") : ""}"><kbd>${i + 1}</kbd>${g.kind === "more" ? duel(o) : esc(name(o))}</button>`).join("")}</div>`;
  const nextBtn = () => `<button type="button" class="btn primary" data-next>${g.i + 1 < g.qs.length ? "Next" : "See result"}</button>`;
  function head(c) {
    if (g.kind === "flag") return `<img class="qz-flag" src="flags/${c.iso2.toLowerCase()}.svg" alt="Flag to guess"><h2>Whose flag is this?</h2>`;
    if (g.kind === "shape") return `${outline(c, 420, 210, "qz-shape")}<h2 class="mid">Which country has this shape?</h2>`;
    if (g.kind === "more") return `<h2 class="qz-q">${g.m.q}</h2>`;
    if (g.kind === "neighbour") return `<h2 class="qz-q">Which of these borders ${esc(the(c))}?</h2>`;
    if (g.kind === "mystery") return `<h2 class="qz-q">Which country is it?</h2><dl class="qz-clues">${clues(c).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
    return `<h2 class="qz-q">What is the capital of ${esc(the(c))}?</h2>`;
  }
  // after the answer: one line with what is worth knowing
  function verdict(picked, name) {
    const c = g.q, ok = picked === g.right.id, up = t => t[0].toUpperCase() + t.slice(1);
    if (g.kind === "neighbour") { const l = [g.right, ...NEXT[c.id].map(id => COUNTRIES[id]).filter(x => x && x !== g.right)].map(the), t = l.length > 6 ? l.slice(0, 5) : l; return `${ok ? "Right! " : ""}${up(the(c))} borders ${t.length < l.length ? `${t.join(", ")} and others` : t.length > 1 ? `${t.slice(0, -1).join(", ")} and ${t.at(-1)}` : t[0]}.`; }
    return ok ? "Right!" : `It's ${g.kind === "capital" ? name(g.right) : the(g.right)}.`;
  }
  function card(picked) {
    const c = g.q, name = g.kind === "capital" ? x => x.capital : x => x.name;
    dlg.innerHTML = `<div class="settings"><button type="button" class="card-close" data-close aria-label="Close">×</button>${dots()}
      ${head(c)}
      ${options(picked, name)}
      <div class="qz-foot" role="status">${g.done ? `<span>${esc(verdict(picked, name))}</span>${nextBtn()}` : ""}</div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector("[data-next]")?.focus();
  }
  // the outline of a country without its overseas parts and without specks that would only make it small
  function outline(c, W, H, cls) {
    const f = APP.shapes.find(d => d.properties.id === c.id && d.properties.part === c.id) || APP.shapes.find(d => d.properties.id === c.id);
    const ps = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map(q => { const o = { type: "Polygon", coordinates: q }; return { o, a: d3.geoArea(o) }; }).sort((x, y) => y.a - x.a);
    const at = d3.geoCentroid(ps[0].o), keep = ps.filter(q => q.a >= ps[0].a * .01 && d3.geoDistance(at, d3.geoCentroid(q.o)) < (c.id === "IDN" ? 1 : c.id === "MYS" ? .3 : Math.max(.175, 2.3 * Math.sqrt(ps[0].a))));
    const all = { type: "MultiPolygon", coordinates: keep.map(q => q.o.coordinates) }, p = d3.geoAzimuthalEqualArea().rotate([-at[0], -at[1]]).fitExtent([[6, 6], [W - 6, H - 6]], all);
    return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Outline of a country"><path d="${d3.geoPath(p).digits(1)(all)}"/></svg>`;
  }
  function answer(id) {
    if (!g || g.done || !id) return;
    g.done = true;
    if (id === g.right.id) g.score++; else g.missed.push(g.q);
    if (g.kind === "guess") return guessBar(id);   // no hurry here: the answer comes with the key to the colours
    card(id);
    if (id === g.right.id && !/^(more|neighbour)$/.test(g.kind)) { const now = g.i; g.wait = setTimeout(() => { if (g && g.i === now && dlg.open) next(); }, 900); }   // those two have something to read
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
      <div class="qz-line"><span role="status">${hit ? `<b>Right!</b> ${esc(c.name)}` : g.done ? `<b>${esc(c.name)}</b> is here.` : id ? `That's ${esc(COUNTRIES[id].name)}. Where is <b>${esc(the(c))}</b>?` : `Where is <b>${esc(the(c))}</b>?`}</span>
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
    if (old == null || r.score > old) save({ [k]: r.score });
    if (r.day && store().daily?.day !== r.day) save({ daily: { day: r.day, score: r.score, run: store().daily?.day === r.day - 1 ? store().daily.run + 1 : 1 } });   // the first try counts
    const word = r.score === n ? "Perfect!" : r.score >= n * .8 ? "Very good!" : r.score >= n * .5 ? "Not bad!" : "Good start.";
    dlg.innerHTML = `<div class="settings qz-end"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      <p class="qz-score"><b>${r.score}</b> of ${n}</p><h2>${word}${old != null && r.score > old ? " That's your best so far." : ""}</h2>
      ${r.friend == null ? "" : `<p class="qz-duel">${r.score > r.friend ? "You win" : r.score < r.friend ? "Your friend wins" : "A draw"}: you ${r.score}, your friend ${r.friend}, with the same questions.</p>`}
      ${r.missed.length ? `<p class="small">Worth another look:</p><div class="vp-chips">${r.missed.map(c => r.kind === "guess" ? `<button type="button" class="chip" data-map="${c.id}">${esc(c.name)}</button>` : `<button type="button" class="chip" data-open="${c.id}">${c.flag || ""} ${esc(c.name)}${r.kind === "capital" ? ` · ${esc(c.capital)}` : ""}</button>`).join("")}</div>` : ""}
      <div class="settings-actions"><button type="button" class="btn" data-menu>All games</button><button type="button" class="btn" data-share>Share</button><button type="button" class="btn primary" data-go>Play again</button></div></div>`;
    if (!dlg.open) dlg.showModal();
  }
  // ---- sharing (js/share.js) -----------------------------------------------------------------------------------
  const where = s => (s.kind === "guess" ? (s.hard ? "All maps" : "Well-known maps") : `${reg(s) || "World"} · ${s.hard ? "all countries" : "well-known countries"}`);
  function linkOf(s, more = {}) {
    const q = new URLSearchParams(); if (reg(s)) q.set("region", reg(s)); if (s.hard) q.set("level", "hard");
    for (const k in more) q.set(k, more[k]);
    return `${location.origin}/play/${s.kind}/${q.size ? "?" + q : ""}`;
  }
  const shareGame = s => SHARE.open({ t: KINDS[s.kind][0], sub: `Quiz · ${where(s)}`, d: `${KINDS[s.kind][1]}. Ten questions. How well do you know the world?`, art: art(s), url: linkOf(s), text: `Travel Atlas quiz: ${KINDS[s.kind][0]}` });
  // the picture shows no countries, or it would give the answers away
  function shareResult() {
    const r = { ...g }, n = r.qs.length;
    SHARE.open({ t: "Can you beat me?", sub: `${KINDS[r.kind][0]} · ${where(r)}`, d: `I got ${r.score} of ${n}. The link has the same questions for you.`, art: art(r), url: linkOf(r, { seed: r.seed, score: r.score }), text: shareText() });
  }
  // the upper part of the picture: the world in pale colours (Guess the map: coloured), with flags, a question mark or the result
  const art = s => async (W, H) => {
    const cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = W; cv.height = H;
    const probe = document.createElement("i"), css = v => { probe.style.color = ""; probe.style.color = v; return getComputedStyle(probe).color; }; document.body.append(probe);
    x.fillStyle = css("var(--sea)"); x.fillRect(0, 0, W, H);
    const land = APP.shapes.filter(d => d.properties.part !== "ATA"), path = d3.geoPath(d3.geoEqualEarth().fitExtent([[30, 40], [W - 30, H - 40]], { type: "FeatureCollection", features: land }), x), m = s.kind === "guess" && !s.qs && MODES.find(q => q.id === "life");
    x.strokeStyle = css("var(--sea)"); x.lineWidth = 1;
    for (const d of land) { const c = COUNTRIES[d.properties.id]; x.beginPath(); path(d); x.fillStyle = css((m && c && APP.colorOf(m, c)) || "var(--land-empty)"); x.fill(); x.stroke(); }
    const ink = css("var(--ink)"), serif = getComputedStyle(document.documentElement).getPropertyValue("--serif"); x.textAlign = "center"; x.textBaseline = "alphabetic";
    if (s.qs) {
      x.fillStyle = css("var(--red)"); x.font = `400 300px ${serif}`; x.fillText(`${s.score}/${s.qs.length}`, W / 2, H / 2 + 60);
      const n = s.qs.length, a = 62, gap = 18, x0 = (W - n * a - (n - 1) * gap) / 2;
      s.qs.forEach((q, i) => { x.fillStyle = css(s.missed.includes(q) ? "var(--div-neg-2)" : "var(--div-pos-2)"); x.beginPath(); x.roundRect(x0 + i * (a + gap), H / 2 + 130, a, a, 14); x.fill(); });
    } else if (s.kind === "flag") {
      const list = ["jp", "br", "za", "ca", "kr", "gr", "jm", "np", "ke"], w = Math.min(230, W * .24), h = w * .75, gap = w * .18, rows = Math.max(1, Math.min(3, Math.floor((H - 40) / (h + gap)))), cols = 9 / 3;
      const im = await Promise.all(list.map(f => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `flags/${f}.svg`; })));
      for (let i = 0; i < rows * cols; i++) { const fx = W / 2 + (i % cols - 1) * (w + gap) - w / 2, fy = H / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * (h + gap) - h / 2; if (!im[i]) continue; x.save(); x.beginPath(); x.roundRect(fx, fy, w, h, 14); x.clip(); x.drawImage(im[i], fx, fy, w, h); x.restore(); x.beginPath(); x.roundRect(fx, fy, w, h, 14); x.lineWidth = 2; x.strokeStyle = "rgba(0,0,0,.18)"; x.stroke(); }
    } else { const z = Math.min(420, H * .62); x.font = `400 ${z}px ${serif}`; x.lineWidth = 26; x.lineJoin = "round"; x.strokeStyle = css("var(--panel)"); const sign = { more: "<>" }[s.kind] || "?"; x.strokeText(sign, W / 2, H / 2 + z * .34); x.fillStyle = s.kind === "map" ? css("var(--red)") : ink; x.fillText(sign, W / 2, H / 2 + z * .34); }
    probe.remove(); return cv;
  };
  // a link to a game, with a friend's result or without: p = the parts behind #
  let dare = null;
  const asks = p => Object.hasOwn(KINDS, p.get("quiz") || "");
  function invite(p) {
    if (!asks(p)) return false;
    if (g && !g.over && onMap(g)) leave();
    box(); g = null;
    const kind = p.get("quiz"), region = REGIONS.includes(p.get("region")) && kind !== "guess" ? p.get("region") : "", seed = /^[a-z0-9]{1,12}$/.exec(p.get("seed") || "")?.[0];
    set = { kind, region, hard: p.get("level") === "hard" };
    const n = Math.min(N, pool(set).length), score = seed && /^\d{1,2}$/.test(p.get("score") || "") && +p.get("score") <= n ? +p.get("score") : null;
    dare = seed ? { seed, score } : null;
    dlg.innerHTML = `<div class="settings qz-end"><button type="button" class="card-close" data-close aria-label="Close">×</button>
      ${score == null ? `<p class="small">A game for you</p>` : `<p class="small">Your friend got</p><p class="qz-score"><b>${score}</b> of ${n}</p>`}
      <h2>${score == null ? KINDS[kind][0] : "Can you beat that?"}</h2>
      <p>${score == null ? KINDS[kind][1] : `<b>${KINDS[kind][0]}</b>`}<br>${esc(where(set))}</p><p class="small">${n} questions${dare ? ", the same ones your friend had" : ""}</p>
      <div class="settings-actions"><button type="button" class="btn" data-menu>All games</button><button type="button" class="btn primary" data-go="same">Start</button></div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector("[data-go]").focus();
    return true;
  }
  const shareText = () => `I got ${g.score} of ${g.qs.length} in “${KINDS[g.kind][0]}” (${where(g)}). Can you beat me?\n${g.qs.map(q => (g.missed.includes(q) ? "🟥" : "🟩")).join("")}`;
  return { open: menu, outline, invite, asks, KINDS, art };
})();
