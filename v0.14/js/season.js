/* v0.13: "Best time to go". Scores every month in every country's main city from the climate tables we already have:
   how pleasant the temperature is, how much it rains and how much sun there is. Gives a map by month, the best months
   on the country card, and a picture of the year instead of the old number table. Our own estimate, not an official index. */
window.SEASON = (() => {
  const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], M3 = MONTHS.map(m => m.slice(0, 3));
  // straight lines between [value, points] pairs
  const curve = pts => v => {
    if (v <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (v - a) / (b - a) * (y - x); }
    return pts[pts.length - 1][1];
  };
  // temperature is the average of day and night, so 20 °C means warm days of about 25 °C
  const temp = curve([[-5, 0], [5, .15], [10, .45], [15, .8], [18, 1], [24, 1], [26, .9], [28, .74], [30, .5], [33, .22], [38, .05]]);
  const rain = curve([[40, 1], [80, .82], [130, .52], [200, .28], [300, .12], [450, .04]]);
  const sun = curve([[1, .15], [3, .5], [5, .8], [7, 1]]);
  function score(c, m) {
    const k = c.climate;
    if (!k?.temp || k.temp[m] == null) return null;
    const parts = [[temp(k.temp[m]), .55]];
    if (k.rain?.[m] != null) parts.push([rain(k.rain[m]), .3]);
    if (k.sun?.[m] != null) parts.push([sun(k.sun[m] / DAYS[m]), .15]);
    const w = parts.reduce((s, p) => s + p[1], 0);
    return Math.round(100 * Math.exp(parts.reduce((s, [v, x]) => s + x / w * Math.log(Math.max(.01, v)), 0)));
  }
  const LV = [["great", "Great", 84, "var(--div-pos-2)"], ["good", "Good", 68, "var(--div-pos-1)"], ["ok", "Mixed", 48, "var(--div-mid)"], ["poor", "Not ideal", 30, "var(--div-neg-1)"], ["bad", "Very cold, hot or wet", -1, "var(--div-neg-3)"]];
  const level = s => (s == null ? null : LV.find(l => s >= l[2]));

  // "Nov–Mar", "May, Sep–Oct", "All year"
  function ranges(ms) {
    if (ms.length === 12) return "All year";
    const has = new Set(ms), out = [];
    for (const m of ms) {
      if (has.has((m + 11) % 12)) continue;   // not the first month of a run
      let e = m; while (has.has((e + 1) % 12)) e = (e + 1) % 12;
      out.push(e === m ? M3[m] : `${M3[m]}–${M3[e]}`);
    }
    return out.join(", ");
  }
  // v0.14.12: a second place for countries whose weather differs a lot from the main city (data/climate2.json, NASA POWER)
  let SECOND = {};
  fetch("data/climate2.json").then(r => r.json()).then(d => { SECOND = d.places || {}; window.APP?.refresh(); }).catch(() => {});
  const second = c => { const k = SECOND[c.id]; return k ? { city: k.city, ...best({ climate: k }) } : null; };
  function best(c) {
    const s = MONTHS.map((_, m) => score(c, m));
    if (s[0] == null) return null;
    const top = Math.max(...s), n = v => s.filter(x => x >= v).length;
    // the great months; when most of the year is great (or nothing is), only the ones close to the very best
    const cut = top < 48 ? null : top >= 84 && n(84) <= 7 ? Math.min(84, top - 9) : Math.max(48, top - 9);
    if (cut == null) return { text: "No ideal month", key: "poor", also: "" };
    // good months that just missed the cut, so a country isn't reduced to its two very best ones
    const pick = f => ranges(s.flatMap((x, m) => (f(x) ? [m] : [])));
    return { text: pick(x => x >= cut), key: level(top)[0], also: pick(x => x < cut && x >= 68) };
  }
  // what holds a month back, in a word or two
  function why(c, m) {
    const k = c.climate, t = k.temp[m], r = k.rain?.[m];
    const out = [t < 5 ? "cold" : t < 13 ? "cool" : t > 31 ? "very hot" : t > 28.5 ? "hot" : t >= 17 ? "warm" : "mild"];
    if (r != null) out.push(r > 200 ? "very wet" : r > 110 ? "rainy" : r < 25 ? "dry" : null);
    return out.filter(Boolean).join(", ");
  }

  MODES.push({
    id: "season", monthly: true, label: "Best time to go", filterable: true, greyNoData: true,
    get title() { return `Good weather for a visit? · ${MONTHS[MONTH]}`; },
    legend: LV.map(([key, label, , color]) => ({ key, label, color })),
    classify: c => level(score(c, MONTH))?.[0] ?? null,
    value: c => { const s = score(c, MONTH); return s == null ? null : `${level(s)[1]} in ${MONTHS[MONTH]}: ${why(c, MONTH)} · best in ${c.climate.city}: ${best(c).text}`; },
    note: "Our estimate for sightseeing weather in the capital or main city: comfortable temperature, little rain, some sun. Beaches, mountains and other regions can differ a lot (39 large countries show a second place on their card), and ski trips want the opposite.",
  });
  if (window.MAP_INFO) MAP_INFO.season = { what: "How pleasant the weather usually is for walking around, month by month.", src: "Own score from Wikipedia climate tables (national weather services); gaps filled with NASA POWER", url: "https://power.larc.nasa.gov/", ed: "Long-term averages", taken: "2026-12-08", estimate: true };

  // twelve small squares, one per month
  const strip = c => (score(c, 0) == null ? "" : `<div class="ss" role="img" aria-label="Best months: ${best(c).text}">${MONTHS.map((n, m) => { const l = level(score(c, m));
    return `<span class="${m === MONTH ? "now" : ""}" style="--c:${l[3]}" title="${n}: ${l[1].toLowerCase()} (${why(c, m)})"><i></i>${n[0]}</span>`; }).join("")}</div>`);

  // the year as a picture: temperature line, rain bars, and the month squares underneath
  function chart(c) {
    const k = c.climate, W = 348, cw = W / 12, x = i => cw * (i + .5);
    const lo = Math.min(...k.temp), hi = Math.max(...k.temp), span = Math.max(8, hi - lo), ty = v => 44 - (v - (lo + hi) / 2) / span * 34;
    const rmax = Math.max(120, ...(k.rain || [0])), rh = v => Math.max(1, v / rmax * 46);
    const now = `<rect x="${cw * MONTH + 1}" y="0" width="${cw - 2}" height="${k.rain ? 142 : 74}" rx="5" class="wx-now"/>`;
    return `<svg class="wx-svg" viewBox="0 0 ${W} ${k.rain ? 142 : 74}" role="img" aria-label="Average temperature${k.rain ? " and rain" : ""} by month">${now}` +
      `<polyline class="wx-line" points="${k.temp.map((v, i) => `${x(i).toFixed(1)},${ty(v).toFixed(1)}`).join(" ")}"/>` +
      k.temp.map((v, i) => `<circle class="wx-dot" cx="${x(i).toFixed(1)}" cy="${ty(v).toFixed(1)}" r="2.4"/><text class="wx-t" x="${x(i).toFixed(1)}" y="${(ty(v) - 8).toFixed(1)}">${Math.round(v)}°</text>`).join("") +
      (k.rain ? k.rain.map((v, i) => `<rect class="wx-rain" x="${(x(i) - 8).toFixed(1)}" y="${(128 - rh(v)).toFixed(1)}" width="16" height="${rh(v).toFixed(1)}" rx="2"/><text class="wx-r" x="${x(i).toFixed(1)}" y="139">${Math.round(v)}</text>`).join("") : "") + `</svg>`;
  }
  const sec = Card.SECTIONS.find(s => s.title === "Weather");
  if (sec) sec.rows = c => {
    const k = c.climate;
    if (!k?.temp) return [];
    const b = best(c), where = [k.city, k.sun_city && k.sun_city !== k.city && "sun: " + k.sun_city, k.borrowed && "nearby country's data", k.grid === "all" ? "NASA weather model" : k.grid === "rain" && "rain: NASA weather model"].filter(Boolean).join(" · ").replace(/\.$/, "");
    const s = k.sun ? k.sun[MONTH] / DAYS[MONTH] : null;
    const b2 = second(c);
    return [["Best months", `<strong>${Card.esc(b.text)}</strong> in ${Card.esc(k.city)}<span class="estimate">Estimate</span>` +
        (b.also ? `<br><span class="small">Also good: ${Card.esc(b.also)}</span>` : "") +
        (b2 ? `<br><strong>${Card.esc(b2.text)}</strong> in ${Card.esc(b2.city)}` + (b2.also ? `<br><span class="small">Also good: ${Card.esc(b2.also)}</span>` : "") : "")],
      ["", `<div class="wx">${chart(c)}${strip(c)}<p class="small">°C average of day and night${k.rain ? ", rain in mm" : ""} · ${Card.esc(where)}.${s != null ? ` ${MONTHS[MONTH]}: about ${s.toFixed(0)} hours of sun a day.` : ""} ${document.documentElement.dataset.cvd ? "Blue" : "Green"} months are the most pleasant for sightseeing.</p></div>`]];
  };
  return { score, best, second, level, strip, why };
})();
