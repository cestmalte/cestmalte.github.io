/* v0.15: the frame of the legend. Computers: a box at the bottom left. Phones: a panel along the bottom edge that shows the
   map's name (tap it for the list of maps) and one colour bar; pull it up, or tap it, for the whole legend, the maps that
   belong together and your own maps. The class "open" on #legend says whether it is pulled up. Loaded before app.js, which
   fills it (renderLegend). */
window.PANEL = (() => {
  const esc = s => Card.esc(s);
  const el = document.getElementById("legend"), mq = matchMedia("(max-width: 760px)"), REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ico = d => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    list: ico('<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1"/>'),
    info: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.1"/>'),
    regions: ico('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 13l6-2 4 2.5 6-3M10 11l1.5-7M14 13.5L13 20"/>'),
    pen: ico('<path d="M5 19l1-4L16 5l3 3L9 18z"/>'),
  };
  el.innerHTML = `<button type="button" class="lg-grip" aria-expanded="false" aria-label="Show the whole legend"></button>
    <div class="lg-head"><h2></h2><p class="lg-sub"></p><div class="lg-side"><span class="lg-star"></span></div></div>
    <div class="lg-key" aria-hidden="true"></div><div class="lg-body"></div>`;
  const $ = s => el.querySelector(s), grip = $(".lg-grip"), headEl = $(".lg-head"), keyEl = $(".lg-key"), body = $(".lg-body"), side = $(".lg-side");

  // ---- name and subtitle ----------------------------------------------------------------------------------------------
  const nameOf = m => (m.id.startsWith("visa-p") ? "Visa" : m.hidden ? m.label || m.title : FAMILIES.shortName(m.id));
  function subOf(m, name) {
    let t = m.title;
    if (m.monthly) t = t.replace(` · ${MONTHS[MONTH]}`, "");   // the month picker next to it says it
    if (t.startsWith(name + " · ")) t = t.slice(name.length + 3);
    return t === name ? "" : t.charAt(0).toUpperCase() + t.slice(1);
  }
  function head(m, star) {
    const n = nameOf(m), h = $("h2"), html = mq.matches ? `<button type="button" class="lg-pick" aria-haspopup="true">${esc(n)}<i aria-hidden="true">▾</i></button>` : esc(n);
    if (h.innerHTML !== html) h.innerHTML = html;
    $(".lg-sub").innerHTML = esc(subOf(m, n));
    $(".lg-star").innerHTML = star;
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
    const l = items.filter(i => !NOT_IN_KEY.has(i.key) && i.color !== "transparent" && (i.n || !some) && !/^No ruling party/.test(i.label)).map(i => ({ c: i.color, n: i.n, t: short(i.label) }));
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

  // ---- your maps ----------------------------------------------------------------------------------------------------------
  const chips = cur => FAMILIES.favs().map(id => `<button type="button" class="fy-chip${id === cur ? " on" : ""}" data-fy="${id}">${esc(FAMILIES.shortName(id).replace(/^Visa: Your passport$/, "Visa"))}</button>`).join("") +
    `<button type="button" class="fy-chip fy-edit" data-settings="favs" title="Choose your maps" aria-label="Choose your maps">${ICON.pen}</button>`;
  const favs = m => `<section class="lg-favs"><h3>Your maps</h3><div>${chips(m.id)}</div></section>`;

  // ---- the month picker sits next to the name on phones, in the top bar on computers -----------------------------------------
  const month = document.getElementById("month-wrap"), slot = document.createComment("month");
  month.before(slot);
  function place() {
    if (mq.matches) side.prepend(month); else slot.after(month);
    if (!mq.matches) el.classList.remove("open");
    window.APP?.legend();
  }

  // ---- pulling the panel up and down ------------------------------------------------------------------------------------------
  const isOpen = () => el.classList.contains("open");
  const fullH = () => Math.min(body.scrollHeight, parseFloat(getComputedStyle(body).maxHeight) || 9999);
  const keyH = () => (keyEl.firstChild ? keyEl.scrollHeight : 0);
  let drag = null, anim = null, eat = 0;
  const show = (b, k) => { body.style.height = b + "px"; keyEl.style.height = k + "px"; };
  function settle(open, b0 = body.offsetHeight, k0 = keyEl.offsetHeight) {
    anim?.cancel();
    el.classList.toggle("open", open); el.classList.remove("dragging");
    body.style.height = keyEl.style.height = "";
    if (!open) body.scrollTop = 0;
    grip.setAttribute("aria-expanded", open); grip.setAttribute("aria-label", open ? "Fold the legend" : "Show the whole legend");
    const b1 = open ? fullH() : 0, k1 = open ? 0 : keyH();
    if (REDUCED || !mq.matches || (b0 === b1 && k0 === k1)) { measure(); return; }
    el.classList.add("dragging");
    const t = { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" };
    const a = anim = body.animate([{ height: b0 + "px" }, { height: b1 + "px" }], t);
    keyEl.animate([{ height: k0 + "px" }, { height: k1 + "px" }], t);
    a.onfinish = a.oncancel = () => { if (anim === a) { anim = null; if (!drag?.active) el.classList.remove("dragging"); measure(); } };
  }
  el.addEventListener("click", ev => {
    if (!mq.matches || performance.now() < eat) return;
    if (ev.target.closest(".lg-grip") || (ev.target.closest(".lg-head, .lg-key") && !ev.target.closest("button, a, select, label"))) settle(!isOpen());
  });
  el.addEventListener("touchstart", ev => {
    drag = null;
    if (!mq.matches || ev.touches.length !== 1 || ev.target.closest("input, select")) return;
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
      Object.assign(drag, { active: true, y, b0: body.offsetHeight, k0: keyH(), H: 0 });
      el.classList.add("dragging"); drag.H = fullH() || 1;
      return;
    }
    ev.preventDefault();
    const b = Math.max(0, Math.min(drag.H, drag.b0 + drag.y - y));
    show(b, drag.k0 * (1 - b / drag.H));
    drag.s.push([performance.now(), y]); if (drag.s.length > 6) drag.s.shift();
  }, { passive: false });
  const end = () => {
    if (!drag?.active) { drag = null; return; }
    const d = drag; drag = null; eat = performance.now() + 400;
    const [t0, y0] = d.s[0], [t1, y1] = d.s[d.s.length - 1], v = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0, b = body.offsetHeight;
    settle(v < -.3 ? true : v > .3 ? false : b > d.H * .4, b, keyEl.offsetHeight);
  };
  el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
  // a touch on the map folds it again
  document.querySelector(".map-wrap").addEventListener("pointerdown", ev => { if (mq.matches && isOpen() && ev.target.closest("#map")) settle(false); }, true);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && mq.matches && isOpen()) settle(false); });

  // everything else at the bottom of the map (locate button, year sliders, short messages) stays above the folded panel
  function measure() {
    if (mq.matches && (isOpen() || el.classList.contains("dragging"))) return;
    document.documentElement.style.setProperty("--panel-h", (mq.matches ? el.offsetHeight : 0) + "px");
  }
  new ResizeObserver(measure).observe(el);
  mq.addEventListener("change", place);
  addEventListener("resize", () => { clearTimeout(place.t); place.t = setTimeout(() => window.APP?.legend(), 200); });
  place();
  return { head, key, body, chips, favs, ICON, get open() { return mq.matches && isOpen(); }, set: settle };
})();
