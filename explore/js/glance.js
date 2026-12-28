/* v0.13: the top of the country card. Nine facts at a glance (each one opens its map) and a row of jump links
   that stays visible while you scroll through the sections. */
window.GLANCE = (() => {
  const esc = s => Card.esc(s);
  const v07 = c => window.V07?.[c.id] || {};
  const mode = id => MODES.find(m => m.id === id);
  const PLUGS = { yes: "Fits", mostly: "Usually fits", hit: "Hit and miss", adapter: "Adapter" };
  const WATER = { safe: "Safe to drink", mostly: "Mostly safe", no: "Buy bottled" };
  const VISA_ORDER = ["home", "free", "easy", "evisa", "required"];

  function visa(c) {
    const rows = (window.PASSPORT_ROWS || []).map(([pp], i) => ({ i, v: c[`visa_${pp}`], k: VISA.key(c[`visa_${pp}`]) })).filter(r => r.k);
    if (!rows.length) return null;
    const b = rows.sort((x, y) => VISA_ORDER.indexOf(x.k) - VISA_ORDER.indexOf(y.k) || (y.v.days || 0) - (x.v.days || 0))[0];
    const big = { home: "At home", free: "Visa-free", easy: b.v.status === "eta" ? "Online form" : "On arrival", evisa: "e-Visa", required: "Visa needed" }[b.k];
    const pp = PROFILE.data.passports[b.i], many = PROFILE.data.passports.length > 1;
    return ["visa-p" + b.i, "Visa", big, [b.v.days && `${b.v.days} days`, many && b.k !== "home" && `${PROFILE.flagOf(pp)} passport`].filter(Boolean).join(" · ")];
  }
  function safety(c) {
    const m = mode("risk"), k = m?.classify(c);
    if (k == null) return null;
    const t = m.short?.(c) ? m.short(c) : k === "home" ? ["Home", ""] : { 4: m.legend.length > 4 && m.legend.some(l => l.key === "1s") ? ["Warning", "whole country"] : ["Don't go", "official advice"], 3: ["Avoid if you can", ""], 2: m.legend.some(l => l.key === "1s") ? ["Warning", "some regions"] : ["Take care", "some regions worse"],
      "1s": ["Check advice", "others warn"], 1: ["No warning", ""] }[k];
    if (!t) return null;   // v0.14: the advice file is still loading (this used to stop the whole map when a link opened a country)
    return ["risk", "Safety", ...t];
  }
  // the time in the capital right now; the browser knows on which day the clocks change
  function clock(c) {
    try { return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: c.tz }); } catch { /* an old browser without that zone */ }
    return new Date(Date.now() + c.utc_jan * 36e5).toISOString().slice(11, 16);
  }
  function time(c) {
    if (c.utc_jan == null) return null;
    const ref = (window.TZ_REFS || [[1]])[0][0], d = c.utc_jan - ref, h = Math.abs(d);
    const n = Math.floor(h) + ({ .25: "¼", .5: "½", .75: "¾" }[h % 1] || "");
    return ["timezone", "Time", clock(c), d === 0 ? "same as you" : `${n.replace(/^0(?=.)/, "")} h ${d > 0 ? "ahead" : "behind"}`];
  }
  function facts(c) {
    const w = v07(c), k = c.climate, s = window.SEASON?.best(c), b = mode("budget")?.value(c);
    return [
      visa(c), safety(c),
      b && ["budget", "Budget", b.replace(/ per day$/, ""), "a day, mid-range"],
      k?.temp && ["weather", MONTHS[MONTH], `${Math.round(k.temp[MONTH])} °C`, SEASON.why(c, MONTH)],
      s && ["season", "Best months", s.text, `in ${k.city}`],
      time(c),
      c.plug_fit_de && ["plugs", "Your plug", PLUGS[c.plug_fit_de], c.plugs ? `Type ${c.plugs.join(", ")}` : ""],
      w.water && ["water", "Tap water", WATER[w.water], ""],
      c.main_lang && ["english", "Language", c.main_lang, ENGLISH_SPOKEN.tile(c)],
    ].filter(Boolean);
  }
  const NO_DOT = new Set(["timezone", "english"]);   // neither good nor bad
  const has = (id, c) => facts(c).some(f => f[0] === id);
  function tiles(c) {
    const cur = window.ACTIVE_MODE, l = facts(c), i = l.findIndex(f => f[0] === cur?.id);
    // phones: the map you're looking at comes first, so its answer is in the part of the card that shows at once
    if (i > 0 && matchMedia("(max-width: 760px)").matches) l.unshift(...l.splice(i, 1));
    const rank = i >= 0 ? window.LIST?.rankHtml(cur, c) || "" : "";
    return `<div class="glance">${l.map(([id, label, big, sub]) => {
      const m = mode(id), col = !NO_DOT.has(id) && m && APP.colorOf(m, c), on = id === cur?.id;
      return `<button type="button" class="gl${on ? " cur" : ""}" data-map="${id}"${on ? ' aria-current="true"' : ""} title="Show on the map: ${esc(m?.label || label)}"><span class="gl-l">${esc(label)}</span><span class="gl-v${big.length > 13 ? " long" : ""}">${col ? `<i style="background:${col}"></i>` : ""}${esc(big)}</span>${sub ? `<span class="gl-s">${esc(sub)}</span>` : ""}</button>`;
    }).join("")}</div>${rank}`;
  }
  const SHORT = { "Apps & getting around": "Getting around", "Festivals & events": "Festivals", "People & culture": "Culture", "Politics & society": "Politics", "Economy & population": "Numbers", "More figures": "More" };
  const nav = c => `<nav class="card-nav" aria-label="Jump to a section"><button type="button" class="cn-top" data-cardtop title="${esc(c.name)}: back to the top" aria-label="${esc(c.name)}: back to the top">${c.flag || "↑"}</button>${Card.SECTIONS.filter(s => !s.optional || s.rows(c).filter(r => r && r[1]).length)
    .map(s => `<button type="button" data-jump="${esc(s.title)}">${esc(SHORT[s.title] || s.title)}</button>`).join("")}<button type="button" class="card-close cn-x" aria-label="Close card" title="Close (Esc)">×</button></nav>`;

  document.addEventListener("click", ev => {
    const t = ev.target.closest?.(".gl[data-map]"), j = ev.target.closest?.("[data-jump]");
    if (ev.target.closest?.("[data-cardtop]")) document.getElementById("card").scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (t) { APP.setMode(t.dataset.map); if (window.SHEET?.state) SHEET.snap("peek"); }
    if (j) {
      const card = document.getElementById("card"), go = () => {
        const h = card.querySelector(`h3[data-sec="${CSS.escape(j.dataset.jump)}"]`); if (!h) return;
        const y = h.getBoundingClientRect().top - card.getBoundingClientRect().top + card.scrollTop - card.querySelector(".card-nav").offsetHeight + 2;
        card.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      };
      if (window.SHEET?.state && SHEET.state !== "full") { SHEET.snap("full"); setTimeout(go, 300); } else go();
    }
  });
  // mark the section you're reading
  function follow(card) {
    const nav = card.querySelector(".card-nav");
    const update = () => {
      // v0.19.2: once the name has scrolled away, the flag and the × stand in the row that stays
      nav?.classList.toggle("stuck", card.scrollTop > 60 && nav.getBoundingClientRect().top <= card.getBoundingClientRect().top + 2);
      const top = card.getBoundingClientRect().top + 90, hs = [...card.querySelectorAll("h3[data-sec]")];
      const cur = hs.filter(h => h.getBoundingClientRect().top < top).pop()?.dataset.sec;
      card.querySelectorAll("[data-jump]").forEach(b => {
        const on = b.dataset.jump === cur;
        if (on && !b.classList.contains("on")) { const n = b.parentNode; n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }
        b.classList.toggle("on", on);
      });
    };
    if (card.scrollTop) update();
    card.onscroll = () => { if (!follow.t) follow.t = requestAnimationFrame(() => { follow.t = 0; update(); }); };
  }
  return { clock, tiles, nav, follow, facts, has };
})();
