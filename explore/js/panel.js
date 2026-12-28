/* v0.15: the frame of the legend. Computers: a box at the bottom left. Phones: a panel along the bottom edge that shows the
   map's name, "All maps" (opens the list of maps, with your own maps at its top) and one colour bar; pull it up, or tap
   it, for the whole legend and the maps that belong together; push it down and only the line with the name is left.
   On every screen it can go away altogether (the arrow, or push it down once more): then a small button with the map's name is left,
   above the timeline of the maps that have one, on phones with a second "All maps" button at the right. The class
   "open" on #legend says whether it is pulled up. Loaded before app.js, which fills it (renderLegend). */
window.PANEL = (() => {
  const esc = s => Card.esc(s);
  const el = document.getElementById("legend"), mq = matchMedia("(max-width: 760px)"), REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ico = d => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    list: ico('<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1"/>'),
    info: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.1"/>'),
    regions: ico('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 13l6-2 4 2.5 6-3M10 11l1.5-7M14 13.5L13 20"/>'),
    maps: ico('<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>'),
    down: ico('<path d="M7 10l5 5 5-5"/>'),
    pen: ico('<path d="M5 19l1-4L16 5l3 3L9 18z"/>'),
  };
  el.innerHTML = `<button type="button" class="lg-grip" aria-expanded="false" aria-label="Show the whole legend"></button>
    <div class="lg-head"><h2></h2><p class="lg-sub"></p><div class="lg-side"><span class="lg-star"></span><button type="button" class="lg-all" aria-label="All maps" aria-haspopup="true">${ICON.maps}<span>All maps</span></button><button type="button" class="lg-hide" title="Hide this box" aria-label="Hide the map info">${ICON.down}</button></div></div>
    <div class="lg-key" aria-hidden="true"></div><div class="lg-body"></div>
    <button type="button" class="lg-show" title="Show the map info"><span></span></button><button type="button" class="lg-all lg-all2" aria-label="All maps" aria-haspopup="true">${ICON.maps}<span>All maps</span></button>`;
  const $ = s => el.querySelector(s), grip = $(".lg-grip"), headEl = $(".lg-head"), keyEl = $(".lg-key"), body = $(".lg-body"), side = $(".lg-side");

  // ---- name and subtitle ----------------------------------------------------------------------------------------------
  const nameOf = m => (m.id.startsWith("visa-p") ? "Visa" : m.hidden ? m.label || m.title : FAMILIES.shortName(m.id));
  function subOf(m, name) {
    let t = m.title;
    if (m.monthly) t = t.replace(` · ${MONTHS[MONTH]}`, "");   // the month picker next to it says it
    if (t.startsWith(name + " · ")) t = t.slice(name.length + 3);
    return t === name ? "" : t.charAt(0).toUpperCase() + t.slice(1);
  }
  // the small button that is left when the box is away: the name with its subtitle, as long as that stays short
  function awayText(n, sub) {
    const s = sub.replace(/\p{RI}/gu, "").trim();   // without the flag
    if (!s) return esc(n);
    if (s.toLowerCase().includes(n.toLowerCase())) return esc(s.length <= 35 ? s : n);
    return n.length + s.length <= 32 ? `${esc(n)}<i> · ${esc(s)}</i>` : esc(n);
  }
  // v0.18.8: where the second part does not fit next to "All maps", the name alone is enough; a long name takes two lines
  let away = ["", ""];
  function fitAway() {
    const b = $(".lg-show"), s = b.firstElementChild;
    b.classList.remove("two"); s.innerHTML = away[0];
    if (s.scrollWidth > s.clientWidth) s.innerHTML = away[1];
    if (s.scrollWidth > s.clientWidth) b.classList.add("two");
  }
  function head(m, star, only) {
    const n = nameOf(m), sub = subOf(m, n), h = $("h2");
    if (h.textContent !== n) h.textContent = n;
    $(".lg-sub").innerHTML = only ? `<button type="button" class="lg-only">Only: ${esc(only)}<b>Show all</b></button>` : esc(sub);
    $(".lg-star").innerHTML = star;
    away = [awayText(n, sub), esc(n)]; fitAway(); $(".lg-show").setAttribute("aria-label", `Show the map info: ${n}`);
    el.classList.toggle("monthly", !!m.monthly);
  }

  // ---- the colour bar with one short label per colour (phones, panel down) ------------------------------------------------
  const SHORT = {
    "ETA or visa on arrival": "On arrival", "Visa required / no entry": "Required", "Visited, other regions not yet": "Some regions", "Still to explore": "Not yet",
    "Travel, or non-essential travel, advised against": "Advised against", "Partial travel warning": "Some regions", "No German warning, but other governments advise against travel": "Others warn", "No formal travel warning": "No warning", "Travel warning": "Warning",
    "Optional ones only": "Optional", "Hepatitis A advised": "Hepatitis A", "Several advised": "Several", "Yellow fever required": "Yellow fever", "No preventive medicine needed": "Not needed", "In some areas": "Some areas", "Throughout the country": "Everywhere",
    "Safe to drink": "Safe", "Usually safe in cities, ask locally": "Safe in cities", "Drink bottled or filtered water": "Bottled", "Very cold, hot or wet": "Extreme",
    "Cards and phone wallets work": "Cards work", "Local app, visitors can use it": "Local app", "Local QR app, some foreign wallets work": "Partly", "Local app, for residents only": "Locals only", "Adapter needed": "Adapter",
    "US dollars widely accepted": "USD", "US dollars in tourist areas": "USD, some places", "Euros widely accepted": "EUR", "Euros in tourist areas": "EUR, some places", "Both widely accepted": "Both", "Official currency is USD or EUR": "Official",
    "9 h or more behind": "−9 h", "4–8 h behind": "−4 to 8", "1–3 h behind": "−1 to 3", "Same time": "Same", "1–4 h ahead": "+1 to 4", "4.5–7 h ahead": "+4.5 to 7", "7.5 h or more ahead": "+7.5 h",
    "English-speaking country": "Native", "A quarter to half": "Quarter to half", "Cold or wary of visitors": "Cold", "Very high, top": "Top",
    "Presidential republic": "Presidential", "Semi-presidential republic": "Semi-presidential", "Parliamentary republic": "Parliamentary", "Semi-constitutional monarchy": "Semi-const. monarchy", "One-party state": "One party", "Military junta or provisional government": "Junta",
    "Oil, gas and coal": "Oil and gas", "Gold and gems": "Gold", "Metals and ores": "Metals", "Food, farming and wood": "Food", "Clothes and textiles": "Clothes", "Cars, planes and ships": "Vehicles", "Electronics and machines": "Electronics", "Medicine and chemicals": "Medicine", "Something else": "Other", "Only some, or only on paper": "Only some", "Nobody, volunteers only": "Nobody", "Hardly any alcohol": "No alcohol", "Banned or hard to get": "Banned", "Only a figure from before 2020": "Old figure", "Same-sex relations are a crime, at least in part": "A crime",
  };
  function short(label) {
    let t = String(label).replace(/^[^\p{L}\p{N}<>$€£+−-]+/u, "");
    if (SHORT[t]) return SHORT[t];
    t = t.replace(/^\d · /, "").replace(/^Indo-European: /, "").split(/ ?[:(]| · /)[0].trim();
    if (SHORT[t]) return SHORT[t];
    if (/,\d{3}/.test(t)) t = t.replace(/(\d+),(\d{3})/g, (_, a, b) => String(+(a + b) / 1000)) + "k";   // $1,500–5,000 = $1.5–5k
    return t.replace(/ – /g, "–").replace(/ million/, "M").replace(/ (years|a day|a year|µg\/m³)\b/, "").replace(/ °C/, "°");
  }
  const NOT_IN_KEY = new Set(["home"]);
  const pen = document.createElement("canvas").getContext("2d");
  function key(m, items) {
    const some = items.some(i => i.n);   // rows without countries (regions only) stay in the full legend
    const l = items.filter(i => !NOT_IN_KEY.has(i.key) && i.color !== "transparent" && (i.n || !some || m.below) && !/^No ruling party/.test(i.label)).map(i => ({ c: i.color, n: i.n, t: m.keyName?.(i) ?? short(i.label) }));
    if (!l.length) { keyEl.innerHTML = ""; return; }
    pen.font = "12px system-ui, sans-serif";
    // a cell per colour when every word fits its cell, otherwise the most common ones with a dot
    const cell = (Math.min(innerWidth, 760) - 36 - 3 * (l.length - 1)) / l.length;
    const fits = l.every(i => i.t.split(/[ ]|(?<=-)/).every(w => pen.measureText(w).width <= cell + 1) && pen.measureText(i.t).width <= cell * 1.9);
    const bar = `<div class="lk-bar">${l.map(i => `<i style="background:${i.c}"></i>`).join("")}</div>`;
    if (fits) keyEl.innerHTML = `${bar}<div class="lk-names">${l.map(i => `<span>${esc(i.t)}</span>`).join("")}</div>`;
    else {
      const top = [...l].sort((a, b) => b.n - a.n); let w = 0, k = 0;
      while (k < top.length && (w += pen.measureText(top[k].t).width + 30) < Math.min(innerWidth, 760) - 90) k++;
      const shown = top.slice(0, Math.max(1, k));
      keyEl.innerHTML = `${bar}<div class="lk-dots">${l.filter(i => shown.includes(i)).map(i => `<span><i style="background:${i.c}"></i>${esc(i.t)}</span>`).join("")}${k < top.length ? `<em>+${top.length - Math.max(1, k)}</em>` : ""}</div>`;
    }
  }

  // ---- your maps (top bar on computers) ----------------------------------------------------------------------------------------------------------
  const chips = cur => FAMILIES.favs().map(id => `<button type="button" class="fy-chip${id === cur ? " on" : ""}" data-fy="${id}">${esc(FAMILIES.shortName(id).replace(/^Visa: Your passport$/, "Visa"))}</button>`).join("") +
    `<button type="button" class="fy-chip fy-edit" data-settings="favs" title="Choose your maps" aria-label="Choose your maps">${ICON.pen}</button>`;

  // ---- the month picker sits next to the name on phones, in the top bar on computers -----------------------------------------
  const month = document.getElementById("month-wrap"), slot = document.createComment("month");
  month.before(slot);
  function place() {
    if (mq.matches) side.prepend(month); else slot.after(month);
    if (!mq.matches) el.classList.remove("open");
    window.APP?.legend();
  }

  // ---- pulling the panel up and down ------------------------------------------------------------------------------------------
  // three heights: "mini" (one line: the map's name), "key" (plus the colour bar) and "open". "open" and "mini" are classes on
  // #legend; a panel that is open keeps "mini" if that is where it folds back to. Below that, on computers too: "away", only the
  // small button .lg-show. The browser remembers "mini" and "away".
  const KEEP = "atlas.panel";
  const isOpen = () => el.classList.contains("open"), isMini = () => el.classList.contains("mini"), isAway = () => el.classList.contains("away");
  const level = () => (isOpen() ? "open" : isMini() ? "mini" : "key");
  const fullH = () => Math.min(body.scrollHeight, parseFloat(getComputedStyle(body).maxHeight) || 9999);
  const keyH = () => (keyEl.firstChild ? keyEl.scrollHeight : 0);
  const LINE = 40;   // the height of the single line, also in css/v15.css
  let kept = null; try { kept = localStorage.getItem(KEEP); } catch { /* private mode */ }
  if (kept === "mini" || kept === "away") el.classList.add(kept);
  // a phone on its side: the box would cover a third of the map from top to bottom, so it starts closed
  const flat = matchMedia("(min-width: 761px) and (max-height: 500px)"); let byItself = false;
  function fold() {
    if (flat.matches && !isAway()) { el.classList.add("away"); byItself = true; }
    else if (!flat.matches && byItself) { el.classList.remove("away"); byItself = false; }
  }
  fold(); flat.addEventListener("change", fold);
  let drag = null, anim = null, eat = 0;
  const sizes = () => [body.offsetHeight, keyEl.offsetHeight, headEl.offsetHeight];
  const parts = [body, keyEl, headEl];
  function settle(to, from = sizes()) {
    byItself = false;
    if (typeof to === "boolean") to = to ? "open" : isMini() ? "mini" : "key";
    anim?.cancel();
    el.classList.toggle("open", to === "open"); el.classList.toggle("away", to === "away"); el.classList.remove("dragging"); el.style.transform = "";
    if (to !== "open") {
      el.classList.toggle("mini", to === "mini"); body.scrollTop = 0;
      try { if (to !== "key") localStorage.setItem(KEEP, to); else localStorage.removeItem(KEEP); } catch { /* private mode */ }
    }
    parts.forEach(p => { p.style.height = ""; });
    if (to === "away") fitAway();
    grip.setAttribute("aria-expanded", to === "open"); grip.setAttribute("aria-label", { open: "Fold the legend", key: "Show the whole legend", mini: "Show the colours" }[to] || "");
    const end = sizes();
    if (REDUCED || !mq.matches || to === "away" || end.every((h, i) => h === from[i])) { measure(); return; }
    el.classList.add("dragging");
    const t = { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" };
    const [a] = parts.map((p, i) => p.animate([{ height: from[i] + "px" }, { height: end[i] + "px" }], t));
    anim = a;
    a.onfinish = a.oncancel = () => { if (anim === a) { anim = null; if (!drag?.active) el.classList.remove("dragging"); measure(); } };
  }
  el.addEventListener("click", ev => {
    if (ev.target.closest(".lg-hide")) { settle("away"); $(".lg-show").focus({ preventScroll: true }); return; }
    if (ev.target.closest(".lg-show")) { settle("key"); if (!mq.matches) $(".lg-hide").focus({ preventScroll: true }); return; }
    if (!mq.matches || performance.now() < eat) return;
    if (ev.target.closest(".lg-grip") || (ev.target.closest(".lg-head, .lg-key") && !ev.target.closest("button, a, select, label"))) settle({ mini: "key", key: "open", open: "key" }[level()]);
  });
  el.addEventListener("touchstart", ev => {
    drag = null;
    if (!mq.matches || ev.touches.length !== 1 || isAway() || ev.target.closest("input, select")) return;
    let inner = false;   // a list inside the panel that is scrolled itself
    for (let n = ev.target; n && n !== el; n = n.parentElement) if (n.scrollTop > 0) inner = true;
    const y = ev.touches[0].clientY;
    drag = { y, x: ev.touches[0].clientX, open: isOpen(), inBody: body.contains(ev.target), inner, active: false, s: [[performance.now(), y]] };
  }, { passive: true });
  el.addEventListener("touchmove", ev => {
    if (!drag) return;
    const y = ev.touches[0].clientY, dy = y - drag.y;
    if (!drag.active) {
      if (!ev.cancelable || Math.abs(ev.touches[0].clientX - drag.x) > Math.abs(dy) + 4) { drag = null; return; }
      if (drag.open && drag.inBody && (drag.inner || dy < 0)) { drag = null; return; }   // the text scrolls
      ev.preventDefault();
      if (Math.abs(dy) < 6) return;
      anim?.cancel();
      // the position: 0 = folded with the colour bar, below 0 towards the single line, above 0 towards the whole legend
      const b0 = body.offsetHeight, was = level();
      el.classList.add("dragging");
      const K = keyH(), H = fullH() || 1, E = K + Math.max(0, headEl.scrollHeight - LINE);
      Object.assign(drag, { active: true, y, K, H, E, p0: was === "mini" ? -E : b0, under: 0 });
      return;
    }
    ev.preventDefault();
    const { K, H, E } = drag, p = drag.p = Math.max(-E, Math.min(H, drag.p0 + drag.y - y));
    body.style.height = Math.max(0, p) + "px";
    keyEl.style.height = (p > 0 ? K * (1 - p / H) : Math.max(0, K + p)) + "px";
    headEl.style.height = p < -K ? LINE + E + p + "px" : "auto";
    // from the single line further down: the panel follows the finger out of the screen
    if (drag.p0 === -E) { drag.under = Math.max(0, y - drag.y); el.style.transform = drag.under ? `translateY(${drag.under}px)` : ""; }
    drag.s.push([performance.now(), y]); if (drag.s.length > 6) drag.s.shift();
  }, { passive: false });
  const end = () => {
    if (!drag?.active) { drag = null; return; }
    const d = drag; drag = null; eat = performance.now() + 400;
    const [t0, y0] = d.s[0], [t1, y1] = d.s[d.s.length - 1], v = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0, p = d.p ?? d.p0;
    if (d.under > 20 || (d.under > 4 && v > .3)) { settle("away"); return; }
    // a slow pull: about 20 px are enough to leave the folded panel or the single line
    const down = d.p0 < 0 ? p < 20 - d.E : p < -Math.min(d.E / 2, 20);
    settle(v < -.3 ? (p > 0 ? "open" : "key") : v > .3 ? (p > 0 ? "key" : "mini") : p > d.H * .4 ? "open" : down ? "mini" : "key", sizes());
  };
  el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
  // a touch on the map folds it again
  document.querySelector(".map-wrap").addEventListener("pointerdown", ev => { if (mq.matches && isOpen() && ev.target.closest("#map")) settle(false); }, true);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && mq.matches && isOpen()) settle(false); });

  // everything else at the bottom of the map (locate button, year sliders, short messages) stays above the folded panel
  function measure() {
    if (mq.matches && window.SHELF?.isOpen) { document.documentElement.style.setProperty("--panel-h", SHELF.height + "px"); return; }   // the shelf lies over the legend
    if (mq.matches && (isOpen() || el.classList.contains("dragging"))) return;
    document.documentElement.style.setProperty("--panel-h", (mq.matches && !isAway() ? el.offsetHeight : 0) + "px");
  }
  new ResizeObserver(measure).observe(el);
  // --tl: how much of the bottom edge a timeline or year slider takes; the small button of the closed legend sits above it
  const wrap = document.querySelector(".map-wrap"), seen = new Set();
  const bars = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect(), mid = r.top + r.height / 2;
    const b = [...seen].map(e => e.getBoundingClientRect()).find(b => b.height && b.top > mid);   // on tablets the slider is at the top
    document.documentElement.style.setProperty("--tl", b ? Math.round(b.height) + 10 + "px" : "0px");
  });
  const watch = () => wrap.querySelectorAll(".year-bar, .hbar").forEach(e => { if (!seen.has(e)) { seen.add(e); bars.observe(e); } });
  new MutationObserver(watch).observe(wrap, { childList: true }); watch();
  addEventListener("resize", () => seen.forEach(e => { bars.unobserve(e); bars.observe(e); }));
  mq.addEventListener("change", place);
  addEventListener("resize", () => { clearTimeout(place.t); place.t = setTimeout(() => window.APP?.legend(), 200); });
  place();
  return { head, key, body, chips, ICON, measure, get open() { return mq.matches && isOpen(); }, set: settle };
})();
