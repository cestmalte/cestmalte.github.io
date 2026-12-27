/* v0.14: "People over time": population, median age, life expectancy and children per woman from 1950 to 2100.
   Data: data/people.json (scripts/build_people.py), UN World Population Prospects 2024 (CC BY 3.0 IGO). After 2024 the
   numbers are the UN's own forecast (medium variant); charts draw that part dashed.
   Also the line charts of the whole site: slide a finger or the mouse along one to read every year. */
window.PEOPLE = (() => {
  const esc = s => Card.esc(s);
  let D = null;
  const one = v => v.toFixed(1);
  const SERIES = {
    pop: { title: "Population", tab: "Population", fmt: v => FMT.pop(v), min: 0 },
    age: { title: "Median age", tab: "Median age", fmt: v => `${one(v)} years` },
    life: { title: "Life expectancy", tab: "Life expectancy", fmt: v => `${one(v)} years` },
    fert: { title: "Children per woman", tab: "Children", fmt: v => v.toFixed(2), min: 0 },
    sex: { title: "Men per 100 women", tab: "Men and women", fmt: v => `${one(v)} men per 100 women`, guides: [100] },   // v0.15.2, 1960 to 2050
  };
  const MODE_OF = { population: "pop", age: "age", life: "life", fert: "fert", sex: "sex" };
  // value in any year; between the five-year steps of the forecast it goes in a straight line
  function at(k, id, y) {
    const s = D?.[k][id]; if (!s) return null;
    const ys = D.years; let i = ys.indexOf(y);
    if (i >= 0) return s[i];
    i = ys.findIndex(v => v > y); if (i < 1) return null;
    const a = s[i - 1], b = s[i]; if (a == null || b == null) return null;
    return a + (b - a) * (y - ys[i - 1]) / (ys[i] - ys[i - 1]);
  }
  const points = (k, id) => { const p = D?.[k][id] ? D.years.map((y, i) => [y, D[k][id][i]]).filter(p => p[1] != null) : []; return p.length > 1 ? p : null; };
  // first and last year with figures
  const spans = {};
  const span = k => (spans[k] ||= d3.extent(points(k, "WLD") || D.years.map(y => [y]), p => p[0]));
  const latest = id => (D ? Object.fromEntries(Object.keys(SERIES).map(k => [k, at(k, id, 2025)])) : {});
  const ready = fetch("data/people.json").then(r => r.json()).then(x => {
    D = x;
    const go = () => {
      if (!window.APP || !window.COUNTRIES) return setTimeout(go, 80);
      // the World Bank has no figures for some small states; the UN does
      for (const c of Object.values(COUNTRIES)) { const n = latest(c.id); c.fertility = n.fert ?? null; c.sex_ratio = n.sex ?? null; if (c.median_age == null && n.age) c.median_age = n.age; if (c.life_expectancy == null && n.life) c.life_expectancy = n.life; }
      APP.refresh();
      document.dispatchEvent(new CustomEvent("atlas:people"));
    };
    go();
    return D;
  }).catch(() => null);

  MODES.push({
    id: "fert", label: "Children per woman", title: "Children per woman (fertility rate)", filterable: true, greyNoData: true,
    legend: [["0", "Under 1.5: shrinking fast"], ["1", "1.5–2.1: shrinking slowly"], ["2", "2.1–3"], ["3", "3–4.5"], ["4", "Over 4.5: growing fast"]].map(([key, label], i) => ({ key, label, color: `var(--ppl-${i + 1})` })),
    classify: c => { const v = c.fertility; return v == null ? null : v < 1.5 ? "0" : v < 2.1 ? "1" : v < 3 ? "2" : v < 4.5 ? "3" : "4"; },
    value: c => (c.fertility == null ? null : `${c.fertility.toFixed(2)} children per woman`),
    note: "How many children a woman has on average. At about 2.1 a population stays the same size without migration.",
  });

  // v0.15.2: men per 100 women. Two colours away from the middle, because neither end is the good one
  const share = r => { const m = r / (r + 100) * 100; return `${m.toFixed(1)}% men, ${(100 - m).toFixed(1)}% women`; };
  MODES.push({
    id: "sex", label: "Men and women", title: "Men per 100 women", filterable: true, greyNoData: true,
    legend: [["0", "Many more women: under 90"], ["1", "More women: 90–98"], ["2", "About equal: 98–102"], ["3", "More men: 102–110"], ["4", "Many more men: over 110"]].map(([key, label], i) => ({ key, label, color: `var(--sex-${i + 1})` })),
    classify: c => { const v = c.sex_ratio; return v == null ? null : v < 90 ? "0" : v < 98 ? "1" : v <= 102 ? "2" : v <= 110 ? "3" : "4"; },
    value: c => (c.sex_ratio == null ? null : `${one(c.sex_ratio)} men per 100 women`),
    note: "Everyone living in the country, all ages. Far more men usually means many foreign workers, as in the Gulf states. Far more women usually means that men die much earlier, as in Eastern Europe, or move abroad for work.",
  });

  // ---- line charts ---------------------------------------------------------------------------------------------
  // o: { pts: [[year, value]], fmt, min, max, now (forecast starts after it), mark (a year), small, guides }
  const store = new Map(); let nextId = 0;
  function chart(o) {
    const { pts, small } = o, W = small ? 190 : 330, H = small ? 46 : 104, T = small ? 4 : 8, B = small ? 4 : 18, L = 2, R = 4;
    const [y0, y1] = [pts[0][0], pts[pts.length - 1][0]], [lo, hi] = d3.extent(pts, p => p[1]), pad = Math.max(hi - lo, hi * .06) * .12;
    const min = small ? lo - pad : o.min ?? lo - pad, max = small ? hi + pad : o.max ?? hi + pad;
    const x = y => L + (y - y0) / (y1 - y0 || 1) * (W - L - R), y = v => T + (max - v) / (max - min || 1) * (H - T - B);
    const line = ps => ps.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
    const now = o.now, past = now ? pts.filter(p => p[0] <= now) : pts, future = now ? pts.filter(p => p[0] >= now) : [];
    const id = "c" + (nextId++ % 400);
    if (!small) store.set(id, { ...o, x, y, W, T, B, H });
    const mk = o.mark != null && o.mark >= y0 && o.mark <= y1 ? nearest(pts, o.mark) : null;
    const guides = (o.guides || []).filter(v => v > min && v < max).map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="trend-guide"/>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="pc${small ? " spark" : ""}" ${small ? "" : `data-chart="${id}" tabindex="0"`} role="img" aria-label="${esc(o.title || "")} ${y0} to ${y1}">` +
      (future.length > 1 ? `<rect class="pc-future" x="${x(now).toFixed(1)}" y="0" width="${(x(y1) - x(now)).toFixed(1)}" height="${H - B + 2}"/>` : "") + guides +
      `<polyline class="trend-line" points="${line(past)}"/>${future.length > 1 ? `<polyline class="trend-line pc-dash" points="${line(future)}"/>` : ""}` +
      (mk ? `<circle class="trend-dot" cx="${x(mk[0]).toFixed(1)}" cy="${y(mk[1]).toFixed(1)}" r="3.4"/>` : "") +
      (small ? "" : `<g class="pc-cur" style="display:none"><line y1="0" y2="${H - B + 2}"/><circle r="4.5"/></g><text x="${L}" y="${H - 4}" class="trend-tick">${y0}</text>` +
        (future.length > 1 ? `<text x="${x(now).toFixed(1)}" y="${H - 4}" class="trend-tick" text-anchor="middle">today</text>` : "") + `<text x="${W - R}" y="${H - 4}" class="trend-tick" text-anchor="end">${y1}</text>`) + `</svg>`;
  }
  const nearest = (pts, y) => pts.reduce((a, b) => (Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a));
  // the line above a chart that changes while you slide
  const readout = (o, p) => `<b>${p[0]}</b> ${esc(o.fmt(p[1]))}${o.now && p[0] > o.now ? ` <i>forecast</i>` : ""}`;
  const block = (o, foot = "") => { const last = o.now ? nearest(o.pts, o.mark ?? o.now) : o.pts[o.pts.length - 1]; const svg = chart({ ...o, mark: last[0] });
    return `<div class="trend pc-box"><div class="pc-read" data-rest="${esc(readout(o, last))}">${readout(o, last)}</div>${svg}<span class="small">${foot}</span></div>`; };

  function scrub(svg, clientX) {
    const o = store.get(svg.dataset.chart); if (!o) return;
    const b = svg.getBoundingClientRect(), px = (clientX - b.left) / b.width * o.W;
    const p = o.pts.reduce((a, q) => (Math.abs(o.x(q[0]) - px) < Math.abs(o.x(a[0]) - px) ? q : a));
    show(svg, o, p);
  }
  function show(svg, o, p) {
    const g = svg.querySelector(".pc-cur"), x = o.x(p[0]).toFixed(1);
    g.style.display = ""; g.firstChild.setAttribute("x1", x); g.firstChild.setAttribute("x2", x); g.lastChild.setAttribute("cx", x); g.lastChild.setAttribute("cy", o.y(p[1]).toFixed(1));
    svg.parentNode.querySelector(".pc-read").innerHTML = readout(o, p); svg._at = o.pts.indexOf(p);
  }
  const rest = svg => { svg.querySelector(".pc-cur").style.display = "none"; const r = svg.parentNode.querySelector(".pc-read"); r.innerHTML = r.dataset.rest; };
  const of = ev => ev.target.closest?.("svg[data-chart]");
  document.addEventListener("pointermove", ev => { const s = of(ev); if (s) scrub(s, ev.clientX); });
  document.addEventListener("pointerdown", ev => { const s = of(ev); if (s) scrub(s, ev.clientX); });
  document.addEventListener("pointerout", ev => { const s = of(ev); if (s && ev.pointerType === "mouse" && !s.contains(ev.relatedTarget)) rest(s); });
  // a finger that starts on a chart reads the chart; it doesn't pull the card
  document.getElementById("card").addEventListener("touchstart", ev => { if (of(ev)) ev.stopImmediatePropagation(); }, { capture: true, passive: true });
  document.addEventListener("keydown", ev => {
    const s = of(ev); if (!s || !/^Arrow(Left|Right)$/.test(ev.key)) return;
    ev.preventDefault(); ev.stopPropagation(); const o = store.get(s.dataset.chart); if (!o) return;
    show(s, o, o.pts[Math.max(0, Math.min(o.pts.length - 1, (s._at ?? o.pts.length - 1) + (ev.key === "ArrowLeft" ? -1 : 1)))]);
  }, true);

  // ---- on the card: four charts in one ---------------------------------------------------------------------------
  let tab = "pop";
  const opts = (k, id) => ({ ...SERIES[k], pts: points(k, id), now: D.now, mark: window.YEARS?.year ?? undefined });
  const chartHtml = (k, id) => (points(k, id) ? block(opts(k, id), "Dashed: UN forecast. Slide along the line to read a year.") : "");
  function cardHtml(c) {
    if (!points("pop", c.id)) return null;
    const m = MODE_OF[window.ACTIVE_MODE?.id]; if (m) tab = m;
    if (!points(tab, c.id)) tab = "pop";
    return `<div class="pc-tabs" data-cid="${c.id}">${Object.entries(SERIES).filter(([k]) => points(k, c.id)).map(([k, s]) => `<button type="button" data-pc="${k}" class="${k === tab ? "on" : ""}" aria-pressed="${k === tab}">${s.tab}</button>`).join("")}</div><div class="pc-slot">${chartHtml(tab, c.id)}</div>`;
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-pc]"); if (!b) return;
    tab = b.dataset.pc; const box = b.parentNode;
    box.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    box.nextElementSibling.innerHTML = chartHtml(tab, box.dataset.cid);
  });
  // in the map's info box
  function spark(modeId, id) {
    const k = MODE_OF[modeId], pts = k && points(k, id); if (!pts) return "";
    const y = window.YEARS?.year ?? D.now, [y0, a] = pts[0], [y1, b] = pts[pts.length - 1], f = k === "sex" ? one : SERIES[k].fmt;
    return `<div class="tt-trend">${chart({ ...opts(k, id), small: true, mark: y })}<span class="tt-value">${y0}: ${esc(f(a))} · ${y1}: ${esc(f(b))}</span></div>`;
  }
  const s = Card.SECTIONS.find(x => x.title === "Economy & population");
  if (s) { const base = s.rows; s.rows = c => base(c).flatMap(r => (r?.[0] === "Population over time" ? [["People over time", cardHtml(c) || r[1]]]
    : r?.[0] === "Median age" ? [["Men and women", c.sex_ratio == null ? null : `${one(c.sex_ratio)} men per 100 women <span class="small">${share(c.sex_ratio)}</span>`], r] : [r])); }
  return { ready, at, latest, points, span, spark, chart, block, chartHtml, MODE_OF, get data() { return D; } };
})();
