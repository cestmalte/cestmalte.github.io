/* v0.18.9: "Wrong time zones": where the clock and the sun disagree, and which time zone would fit better.
   The sun moves 15 degrees an hour, so it is highest at 12:00 + (UTC offset - longitude / 15) hours. Everything counts in
   standard time; summer time adds an hour. Two views: every place (the shapes are cut along the meridians here, so they always
   match the map's borders and zones) and one answer per time zone, for the average place its people live
   (data/sunclock.json, scripts/build_sunclock.py).
   Also "Strange clocks": twelve places with a short story, in the box the Night map's things to see use.
   Loaded after mapinfo.js, before list.js and families.js. Facts of the stories checked 2026-12-28. */
window.SUNCLOCK = (() => {
  const ID = "sunclock", KEY = "atlas.sunclock";
  let D = {}, byPlace = true;
  try { byPlace = localStorage.getItem(KEY) !== "country"; } catch { /* private mode */ }
  const clock = h => { const m = Math.round((12 + h) * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
  const utc = h => (h ? TZ.utc(h) : "UTC+0");
  // late: hours the clock runs ahead of the sun
  const COLORS = ["var(--behind-1)", "var(--sun-fit)", "var(--sun-1)", "var(--sun-2)", "var(--sun-3)", "var(--sun-4)"];
  const VIEWS = {
    place: { cuts: [-.5, .5, 1, 1.5, 2], names: ["Before 11:30", "11:30–12:30: right time zone", "12:30–13:00", "13:00–13:30", "13:30–14:00", "After 14:00"],
      title: "When the sun is highest, by the clock (winter time)" },
    country: { cuts: [-.5, .5, .75, 1.5], names: ["Should turn the clock forward", "Right time zone", "Borderline: 30 to 45 minutes off", "Should turn the clock back 1 hour", "Should turn it back 2 hours"],
      title: "Which countries are in the wrong time zone" },
  };
  const view = () => VIEWS[byPlace ? "place" : "country"];
  const classOf = late => view().cuts.filter(x => late > x).length;
  const colorAt = i => COLORS[byPlace || i < 2 ? i : i === 2 ? 2 : i + 1];
  // the full hour that fits a longitude best; a clock within half an hour of the sun stays as it is
  const fitting = (std, late) => (Math.abs(late) <= .5 ? std : Math.round(std - late));
  const zones = c => D[c.id] || null;
  const lateOf = z => z[0] - z[2] / 15;
  const meanLate = c => { const z = zones(c); return z ? d3.sum(z, r => lateOf(r) * r[3]) / d3.sum(z, r => r[3]) : null; };

  const WHY = {
    ESP: "Franco set the clocks to Berlin time in 1940. They were never set back.", FRA: "On Berlin time since the German occupation in 1940.", BEL: "On Berlin time since the German occupation in 1940.",
    NLD: "Had its own Amsterdam time, 20 minutes ahead of London, until the German occupation in 1940.", CHN: "One time zone for the whole country since 1949. Before that there were five.",
    ISL: "On London time all year since 1968.", MYS: "The peninsula moved half an hour forward in 1982, to have the same time as Borneo.", SGP: "Followed Malaysia half an hour forward in 1982.",
    TUR: "On summer time all year since 2016.", BLR: "On summer time all year since 2011.", CUB: "Kept summer time through the winter of 2026/27, to save power.", MAR: "Went back to UTC+0 in September 2026, after eight years an hour ahead.",
  };

  // ---- the map in the list -------------------------------------------------------------------------------------------
  const share = c => { const l = zones(c).map(lateOf); return [d3.min(l), d3.max(l)]; };
  const range = c => { const [a, b] = share(c).map(clock); return a === b ? `at ${a}` : `between ${a} and ${b}`; };
  // short names for the closed panel on phones
  const SHORT = { place: ["early", "right", "12:30", "13:00", "13:30", "14:00"], country: ["forward", "right", "borderline", "1 h back", "2 h back"] };
  const M = {
    keyName: l => SHORT[byPlace ? "place" : "country"][l.key],
    id: ID, label: "Wrong time zones", filterable: true, greyNoData: true, below: true, tapInfo: true,
    get title() { return view().title; }, listTitle: "When the sun is highest, by the clock",
    get legend() { return view().names.map((label, i) => ({ key: String(i), label, color: colorAt(i), keep: byPlace && !!Object.keys(D).length })); },
    classify: c => (zones(c) ? String(classOf(meanLate(c))) : null),
    value(c) {
      const z = zones(c); if (!z) return null;
      if (z.length > 1) return `${z.length} time zones · sun highest ${range(c)}`;
      const std = z[0][0], fit = fitting(std, lateOf(z[0]));
      return `Sun highest at ${clock(lateOf(z[0]))} · ${fit === std ? "right time zone" : `${utc(std)}, by the sun ${utc(fit)}`}`;
    },
    num: c => (zones(c) ? Math.round(meanLate(c) * 60) : null), dir: 1,
    listText: c => { const z = zones(c), fit = z.length === 1 && fitting(z[0][0], lateOf(z[0])); return z.length > 1 ? share(c).map(clock).join(" to ") : clock(lateOf(z[0])) + (fit !== z[0][0] ? ` · ${utc(z[0][0])} → ${utc(fit).slice(3)}` : ""); },
    get header() {
      return `<div class="seg" role="group" aria-label="View">${[["place", "Every place"], ["country", "Whole countries"]].map(([k, t]) =>
        `<button type="button" data-sunview="${k}" class="${(k === "place") === byPlace ? "on" : ""}" aria-pressed="${(k === "place") === byPlace}">${t}</button>`).join("")}</div>
        <button type="button" class="hp-stories night-see" data-clock="list"><span>Strange clocks</span><small>${LIST.length} places</small></button>`;
    },
    note: "A clock is right when the sun is highest around 12:00. Up to 30 minutes off is normal, because one time zone is 15 degrees wide. The map uses standard time; in summer time the sun is highest an hour later still. Over the year the sun itself runs up to 16 minutes fast or slow, which is left out here. For whole countries the average place where people live counts, in every time zone of its own.",
    hover: (ll, c, part) => (c && zones(c) ? tip(ll, c, part) : null),
  };
  MODES.push(M);
  MAP_INFO[ID] = { what: "How far the clock is away from the sun, and which time zone would fit better.", src: "Our own calculation from IANA time zones (2026f), timezone-boundary-builder (ODbL) and towns from GeoNames (CC BY 4.0)", url: "https://www.iana.org/time-zones", ed: "Clocks of winter 2026/27", taken: "2026-12-28" };

  // ---- shapes ----------------------------------------------------------------------------------------------------------
  // a unit is an area with one clock: { id, std, sum (summer offset or null), f, lite, late: its average or null }
  let units = null, zonesSeen = null;
  const NOZ = new Set(["ATA"]);
  const polys = f => (f.geometry?.type === "Polygon" ? [f.geometry.coordinates] : f.geometry?.type === "MultiPolygon" ? f.geometry.coordinates : []);
  const multi = (f, l) => ({ ...f, geometry: { type: "MultiPolygon", coordinates: l } });
  const area = r => { let n = 0; for (let i = 1; i < r.length; i++) n += (r[i - 1][0] - r[0][0]) * (r[i][1] - r[0][1]) - (r[i][0] - r[0][0]) * (r[i - 1][1] - r[0][1]); return Math.abs(n); };
  // the parts of a polygon where coordinate a (0 = longitude, 1 = latitude) is at most v (s = 1) or at least v (s = -1), as a list
  // of polygons. Every part becomes a ring of its own: parts joined by a line of no width made the globe fill the whole sphere.
  function cutPoly(p, a, v, s) {
    const [lo, hi] = d3.extent(p[0], q => q[a]);
    if (s > 0 ? hi <= v : lo >= v) return [p];
    if (s > 0 ? lo >= v : hi <= v) return [];
    const inside = q => (v - q[a]) * s >= 0, chains = [], holes = [];
    for (const r of p) {
      const n = r.length - 1, from = d3.range(n).find(i => !inside(r[i]) && inside(r[i + 1]));
      if (from == null) { if (inside(r[0]) && r !== p[0]) holes.push(r); continue; }
      const cross = (x, y) => { const q = [0, 0]; q[a] = v; q[1 - a] = x[1 - a] + (v - x[a]) / (y[a] - x[a]) * (y[1 - a] - x[1 - a]); return q; };
      let c = null;
      for (let j = 0; j < n; j++) {
        const x = r[(from + j) % n], y = r[(from + j) % n + 1], ix = inside(x), iy = inside(y);
        if (!ix && iy) c = [cross(x, y), y];
        else if (ix && iy) c.push(y);
        else if (ix) { c.push(cross(x, y)); chains.push(c); c = null; }
      }
    }
    // along the cut, the ends of the chains belong together two by two
    const ends = chains.flatMap((c, i) => [[c[0][1 - a], i, 0], [c.at(-1)[1 - a], i, 1]]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const next = new Map();
    for (let i = 0; i < ends.length; i += 2) for (const [x, y] of [[ends[i], ends[i + 1]], [ends[i + 1], ends[i]]]) if (x[2]) next.set(x[1], y[2] ? null : y[1]);
    const used = new Set(), out = [];
    chains.forEach((_, i) => {
      const ring = [];
      for (let k = i; k != null && !used.has(k); k = next.get(k)) { used.add(k); ring.push(...chains[k]); }
      if (ring.length < 3) return;
      ring.push(ring[0]);
      if (area(ring) > 1e-4) out.push([ring]);
    });
    for (const h of holes) out.find(q => d3.polygonContains(q[0], h[0]))?.push(h);
    return out;
  }
  const cut = (f, a, v, s) => multi(f, polys(f).flatMap(p => cutPoly(p, a, v, s)));
  // longitude on the side of the date line the clock belongs to (Samoa: 188 instead of -172)
  const turn = (lon, std) => (std - lon / 15 > 12 ? 360 : std - lon / 15 < -12 ? -360 : 0);

  function build() {
    const Z = APP.zones, out = [], have = new Set(Z.map(z => z.properties.id));
    const add = (id, std, sum, f, lite) => {
      const known = D[id]?.find(z => z[0] === std && (sum == null || z[1] === sum)) || D[id]?.find(z => z[0] === std);
      const c = d3.geoCentroid(f)[0];
      out.push({ id, std, sum: sum ?? std, unsure: sum == null, f, lite, late: known ? lateOf(known) : std - (c + turn(c, std)) / 15 });
    };
    const map = (d, fn) => [fn(d), d.lite?.map(fn)];
    const inZone = d => {   // a territory the zone shapes already show (Greenland) or not (Bermuda)
      const ring = d3.greatest(polys(d), p => p[0].length)[0], [x0, x1] = d3.extent(ring, p => p[0]), [y0, y1] = d3.extent(ring, p => p[1]);
      const grid = d3.cross(d3.range(.1, 1, .2), d3.range(.1, 1, .2), (i, j) => [x0 + i * (x1 - x0), y0 + j * (y1 - y0)]).filter(p => d3.polygonContains(ring, p));
      return grid.some(p => Z.some(z => z.properties.id === d.properties.id && polys(z).some(q => d3.polygonContains(q[0], p))));
    };
    for (const d of APP.shapes) {
      const { id, part } = d.properties, c = COUNTRIES[id];
      if (!c || NOZ.has(part) || c.utc_jan == null) continue;
      const lo = Math.min(c.utc_jan, c.utc_jul ?? c.utc_jan), hi = Math.max(c.utc_jan, c.utc_jul ?? c.utc_jan);
      const own = part !== id && window.TERR?.DATA[part]?.[5];
      if (have.has(id) && (part === id || inZone(d))) continue;
      if (own) { const o = Number(own.replace("−", "-")); if (Number.isFinite(o)) add(id, o, o === lo && c.region === "Europe" ? hi : null, d, d.lite); }
      else if (id === "KIR") for (const [std, ok] of [[12, x => x > 0], [13, x => x < -165], [14, x => x >= -165 && x < 0]]) add(id, std, std, ...map(d, f => multi(f, polys(f).filter(p => ok(p[0][0][0])))));
      else if (id === "CHL") { add(id, lo, hi, ...map(d, f => cut(f, 1, -43.7, -1))); add(id, -3, -3, ...map(d, f => cut(f, 1, -43.7, 1))); }   // Aysén and Magallanes keep summer time all year
      else add(id, lo, hi, d, d.lite);
    }
    for (const z of Z) if (COUNTRIES[z.properties.id]) add(z.properties.id, Math.min(z.properties.jan, z.properties.jul), Math.max(z.properties.jan, z.properties.jul), z, z.lite);
    units = out.filter(u => polys(u.f).length); zonesSeen = Z; layers = null;
  }

  // One path per colour. In the view of every place each colour reaches a little under the next one, so no gap shows between them.
  let layers = null, layerKey = "";
  function makeLayers() {
    const V = view(), n = V.names.length, at = pick => d3.range(n).map(i => {
      const l = [];
      for (const u of units) {
        const f = pick(u);
        if (!byPlace) { if (classOf(u.late) === i) l.push(...polys(f)); continue; }
        for (const p of polys(f)) {
          const t = turn(p[0][0][0], u.std);   // later = further west
          const west = i ? cutPoly(p, 0, 15 * (u.std - V.cuts[i - 1]) - t, 1) : [p];
          l.push(...(i < n - 1 ? west.flatMap(q => cutPoly(q, 0, 15 * (u.std - V.cuts[i]) - t - .1, -1)) : west));
        }
      }
      return { type: "MultiPolygon", coordinates: l };
    });
    const full = at(u => u.f), lite = units.some(u => u.lite) ? at(u => u.lite?.[0] || u.f) : full;
    layers = full.map((f, i) => ({ i, full: f, lite: lite[i] })).filter(l => l.full.coordinates.length);
  }
  function draw(lg, path, moving) {
    const show = APP.state.mode.id === ID;
    lg.style("display", show ? null : "none");
    if (!show) return;
    if (!units || APP.zones !== zonesSeen) build();
    const key = String(byPlace);
    if (!layers || key !== layerKey) { layerKey = key; makeLayers(); }
    const hl = APP.state.highlight;
    lg.selectAll("path").data(layers, d => d.i).join("path").attr("class", "sunclock").order()
      .style("fill", d => (hl != null && String(d.i) !== hl ? `color-mix(in srgb, ${colorAt(d.i)} 18%, var(--land-empty))` : colorAt(d.i)))
      .attr("d", d => path(moving ? d.lite : d.full));
  }

  // ---- info box --------------------------------------------------------------------------------------------------------
  // a territory inside its country's own zone (Hong Kong): by whole countries it only has the country's figure
  const shared = (u, c) => { const main = APP.shapes.find(d => d.properties.id === c.id && d.properties.part === c.id); return !!main && d3.geoContains(u.f, d3.geoCentroid(d3.greatest(polys(main).map(p => ({ type: "Polygon", coordinates: p })), d3.geoArea))); };
  function tip(ll, c, part) {
    const mine = (units || []).filter(u => u.id === c.id), u = (ll && mine.find(u => d3.geoContains(u.f, ll))) || (mine.length === 1 && !part ? mine[0] : null);
    if (part && (!u || (!byPlace && shared(u, c)))) return null;   // app.js then shows the country's figure and says so
    const head = `<strong>${Card.esc(c.name)}</strong>${part ? ` <span class="tt-value">(${Card.esc(TERR.nameOf(part))})</span>` : ""}`, why = !part && WHY[c.id] ? `<div class="tt-also">${WHY[c.id]}</div>` : "";
    if (!u) return `${head}<br><span class="tt-value">${Card.esc(M.value(c))}</span>${why}`;
    const late = byPlace && ll ? u.std - (ll[0] + turn(ll[0], u.std)) / 15 : u.late, fit = fitting(u.std, late);
    const row = (a, b) => `<br><span class="tt-value">${a} <strong>${b}</strong></span>`;
    return head + row(byPlace && ll ? "Sun highest here at" : "Sun highest at", clock(late) + (u.sum !== u.std ? `</strong>, in summer <strong>${clock(late + u.sum - u.std)}` : "")) +
      row("Clock", utc(u.std)) + (fit === u.std ? `<br><span class="tt-value">Right time zone</span>` : row("By the sun", utc(fit) + (!byPlace && Math.abs(late) <= .75 ? "</strong> (borderline)<strong>" : ""))) + why;
  }

  // ---- strange clocks ---------------------------------------------------------------------------------------------------
  const LATE = "var(--sun-3)", EARLY = "var(--behind-1)", MENDED = "var(--sun-1)";
  // ll: the place named in the text, w: how many degrees fit into the free part of the map, std: its standard time
  const LIST = [
    { t: "Berlin time in Madrid", sub: "Spain", c: LATE, ll: [-3.7, 40.4], w: 16, at: "Madrid", std: 1, dst: 1, d: "Spain lies south of Britain and used the same time, until Franco set the clocks to Berlin time in 1940. They were never set back. Lunch at 2 and dinner at 9 are, by the sun, not that late." },
    { t: "The hour that stayed", sub: "France, Belgium and the Netherlands", c: LATE, ll: [2.35, 48.9], w: 18, at: "Paris", std: 1, dst: 1, d: "The German occupation brought Berlin time in 1940, and all three kept it after the war. In Brest, at the western tip of France, the sun is another 27 minutes later than in Paris." },
    { t: "Three hours off", sub: "Western China", c: LATE, ll: [76, 39.5], w: 34, at: "Kashgar", std: 8, d: "All of China has used Beijing time since 1949. Before that it had five time zones. In the far west many Uyghurs live by an unofficial Xinjiang time, two hours behind, so it is worth asking which clock is meant." },
    { t: "Tea garden time", sub: "North-east India", c: EARLY, ll: [94.9, 27.5], w: 22, at: "Dibrugarh", std: 5.5, d: "The rare opposite case: here the sun is ahead of the clock. It can rise as early as 4:30, long before offices open. The tea gardens of Assam have their own time, an hour ahead. Politicians have asked for a time zone of their own for years, without success." },
    { t: "Lunch before noon", sub: "Iceland", c: LATE, ll: [-21.9, 64.1], w: 14, at: "Reykjavík", std: 0, d: "Iceland has kept London’s winter time all year since 1968, although it lies far to the west. In 2020 the government looked into turning the clocks back an hour and decided against it: it would have cost people 13 percent of the daylight they can enjoy." },
    { t: "One hour off, by law", sub: "Argentina", c: LATE, ll: [-68.8, -32.9], w: 36, at: "Mendoza", std: -3, d: "Most of Argentina belongs an hour further back. In 2025 the lower house of parliament voted to do that in winter. The Senate has to agree as well, and the clocks have not changed so far." },
    { t: "Half an hour for unity", sub: "Malaysia and Singapore", c: LATE, ll: [103.8, 1.35], w: 24, at: "Singapore", std: 8, d: "On 1 January 1982 the Malay peninsula moved half an hour forward, to share one time with Malaysia’s states on Borneo. Singapore went along, because the two do so much business with each other." },
    { t: "Always summer", sub: "Turkey", c: LATE, ll: [29, 41], w: 22, at: "Istanbul", std: 3, d: "Turkey stopped changing the clocks in 2016 and stayed on summer time. In the middle of winter the sun in Istanbul rises at about half past eight. Belarus did the same in 2011." },
    { t: "Clocks that stopped moving", sub: "Western Canada", c: LATE, ll: [-114.1, 51], w: 36, at: "Calgary", std: -6, d: "In 2026 British Columbia, Alberta and Manitoba put their clocks forward in spring and left them there for good. The evenings are lighter, and the winter mornings are dark." },
    { t: "Two hours from noon", sub: "Western Alaska", c: LATE, ll: [-165.4, 64.5], w: 36, at: "Nome", std: -9, dst: 1, d: "Alaska once had four time zones. In 1983 they became two, so that the state could work together more easily. The far west has been two hours off since." },
    { t: "Back to the sun", sub: "Morocco", c: MENDED, ll: [-7.6, 33.6], w: 16, at: "Casablanca", std: 0, d: "It can be mended. Morocco spent eight years an hour ahead, and many children went to school in the dark. On 20 September 2026 it turned the clocks back for good." },
    { t: "The next to go back", sub: "Greenland", c: MENDED, ll: [-51.7, 64.2], w: 40, at: "Nuuk", std: -2, dst: 1, d: "Greenland moved an hour closer to Europe in 2023. Parliament has now voted to undo that: from the end of October 2027 most of the island uses UTC−3 again." },
  ];
  const esc = s => Card.esc(s), small = () => matchMedia("(max-width: 760px)").matches;
  const box = document.createElement("section"); box.className = "hstory night-sight sun-story"; box.hidden = true; box.setAttribute("aria-label", "Strange clocks");
  const X = `<button type="button" class="card-close" data-clock="end" aria-label="Close">×</button>`;
  let at = -1;
  function open() { if (!document.getElementById("card").hidden) APP.select(null); box.hidden = false; document.body.classList.add("hstory-open"); document.getElementById("legend").classList.remove("open"); box.scrollTop = 0; }
  function list() {
    at = -1; box.classList.add("list");
    box.innerHTML = `${X}<h2>Strange clocks</h2><div>${LIST.map((s, i) => `<button type="button" data-clock="${i}"><i style="background:${s.c}"></i><span><b>${esc(s.t)}</b><small>${esc(s.sub)}</small></span></button>`).join("")}</div>`;
    open();
  }
  function go(i) {
    const s = LIST[i], n = LIST.length, late = s.std - s.ll[0] / 15; at = i;
    box.classList.remove("list");
    box.innerHTML = `${X}<p class="hs-of">Strange clocks<span>${i + 1} of ${n}</span></p><div class="hs-dots">${LIST.map((q, j) => `<button type="button" data-clock="${j}" class="${j === i ? "on" : j < i ? "done" : ""}" aria-label="${esc(q.t)}"></button>`).join("")}</div>
      <h2><small>${esc(s.sub)}</small>${esc(s.t)}</h2><p class="sun-noon">Sun highest in ${esc(s.at)}: <b>${clock(late)}</b>${s.dst ? `, in summer <b>${clock(late + 1)}</b>` : ""}</p><p>${esc(s.d)}</p>
      <div class="hs-nav"><button type="button" data-clock="${i - 1}" ${i ? "" : "disabled"}>Back</button>${SHARE.button(s.t)}<button type="button" class="next" data-clock="${i < n - 1 ? i + 1 : "list"}">${i < n - 1 ? "Next" : "All places"}</button></div>`;
    open();
    // the place lands in the middle of what the boxes leave free
    const m = document.getElementById("map").getBoundingClientRect(), b = box.getBoundingClientRect(), top = Math.max(0, document.querySelector(".topbar").getBoundingClientRect().bottom - m.top);
    const key = document.getElementById("legend").getBoundingClientRect(), x = !small() && key.width > 200 && b.left - key.right > 320 ? key.right - m.left : 0;
    const w = small() ? m.width : b.left - m.left - x, h = (small() ? b.top - m.top : m.height) - top;
    APP.flyInto(s.ll, s.w, [x + w / 2, top + h / 2], Math.min(w, h));
  }
  function end() { if (box.hidden) return; box.hidden = true; at = -1; document.body.classList.remove("hstory-open"); APP.flyInto(null); }

  document.addEventListener("click", ev => {
    const v = ev.target.closest?.("[data-sunview]")?.dataset.sunview;
    if (v && (v === "place") !== byPlace) {
      byPlace = !byPlace; try { localStorage.setItem(KEY, v); } catch { /* private mode */ }
      APP.state.highlight = null; APP.refresh();
      document.querySelector(`[data-sunview="${v}"]`)?.focus({ preventScroll: true });   // the legend was drawn again
    }
    const a = ev.target.closest?.("[data-clock]")?.dataset.clock; if (a == null) return;
    a === "list" ? list() : a === "end" ? end() : go(+a);
  });
  document.addEventListener("keydown", ev => {
    if (box.hidden || ev.target.closest?.("input, select, textarea, dialog, [contenteditable]")) return;
    if (ev.key === "Escape") end();
    if (at >= 0 && /^Arrow(Left|Right)$/.test(ev.key)) { const i = at + (ev.key === "ArrowLeft" ? -1 : 1); if (LIST[i]) go(i); }
  });
  document.addEventListener("atlas:mode", ev => { if (ev.detail !== ID) end(); });

  fetch("data/sunclock.json").then(r => r.json()).then(d => { D = d; units = null; if (window.APP?.state.mode.id === ID) APP.refresh(); }).catch(() => { /* offline on the first visit: no figures */ });
  (function ready() {
    if (!window.APP?.addLayer) { setTimeout(ready, 40); return; }
    document.querySelector(".map-wrap").append(box);
    const card = document.getElementById("card");   // a country's card takes the same place
    new MutationObserver(() => { if (!card.hidden) end(); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    APP.addLayer(draw, true);
    document.addEventListener("atlas:zones", () => { if (APP.state.mode.id === ID) APP.redrawLayers(); });
    if (APP.state.mode.id === ID) APP.refresh();
  })();
  return { LIST, list, go, end };
})();
