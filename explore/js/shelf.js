/* v0.18.1: the map shelf, the second way to look at all maps. "All maps" opens a strip at the bottom: ten categories with a
   small icon each and your own maps, and a picture of every map in the chosen category. The big map stays in sight and
   changes when you tap a picture. "Full list" leads to the list of all names (js/families.js), and from there back.
   The browser remembers which of the two was used last (atlas.mapsview). Pictures: scripts/build_shelf.js. Loaded before app.js. */
window.SHELF = (() => {
  const esc = s => Card.esc(s), mq = matchMedia("(max-width: 760px)");
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  // [name, icon, entries of js/families.js, groups there whose new entries land here until somebody sorts them in]
  const CATS = [
    ["Your maps", '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3l-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/>', [], []],
    ["Before you go", '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M9 12v4M15 12v4"/>', ["visa", "risk", "health", "safety", "lgbt", "tourism"], ["Before you go"]],
    ["Weather", '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7.1 7.1M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>', ["weather", "climate"], ["Weather"]],
    ["Money and prices", '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>', ["costs", "rate"], ["Money"]],
    ["On the ground", '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', ["plugs", "around", "timezone"], ["On the ground"]],
    ["Discover the world", '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', ["world", "living", "history", "explorers"], ["World"]],
    ["People and culture", '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.4-3.3 2.6-5 5.5-5s5.1 1.7 5.5 5M15.5 5.8a3 3 0 0 1 0 5.4M17.3 14.4c1.9.7 3 2.3 3.2 4.6"/>', ["lang", "religion", "friendly", "sport", "people", "city"], ["People & culture"]],
    ["Politics and government", '<path d="M4 9.5L12 4l8 5.5zM6 10v7M10 10v7M14 10v7M18 10v7M4 20h16"/>', ["politics", "state"], []],
    ["Economy and work", '<path d="M4 4v16h16M8 15l3.5-4 3 2.5L20 7"/>', ["economy", "work", "trade"], []],
    ["Society and health", '<path d="M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 8 2.3C20 15.4 12 20 12 20z"/>', ["society", "habits"], ["Facts & figures"]],
    ["Nature and energy", '<path d="M5 19C4 11 9 5 19.5 4.5 20 14 14 19.5 7 17M5 20c1.5-4 4-7 8-9.5"/>', ["nature", "energy"], []],
  ];
  const sorted = new Set(CATS.flatMap(c => c[2]));
  function mapsOf(i) {
    if (!i) return FAMILIES.favs();
    const [, , keys, groups] = CATS[i], all = FAMILIES.entries();
    const own = keys.map(k => all.find(e => e.key === k)).filter(Boolean);
    const fresh = FAMILIES.groups().filter(([g]) => groups.includes(g)).flatMap(([, es]) => es.filter(e => !sorted.has(e.key)));
    return [...own, ...fresh].flatMap(e => e.maps.map(([id]) => id));
  }
  const catOf = id => Math.max(CATS.findIndex((_, i) => i && mapsOf(i).includes(id)), 0);

  // ---- pictures -------------------------------------------------------------------------------------------------------
  let pics = null;
  const load = () => pics || (pics = { ids: [] }, fetch("data/shelf.json").then(r => r.json()).then(j => { pics = j; if (isOpen()) paintCards(true); }).catch(() => { pics = null; }));
  function picture(id) {
    const n = pics.ids.indexOf(id.startsWith("visa-p") ? "visa" : id);
    if (n >= 0) return `background-image:url(data/shelf.webp);background-size:${pics.cols * 100}% ${pics.rows * 100}%;background-position:${pics.cols > 1 ? (n % pics.cols) / (pics.cols - 1) * 100 : 0}% ${pics.rows > 1 ? Math.floor(n / pics.cols) / (pics.rows - 1) * 100 : 0}%`;
    const l = (MODES.find(m => m.id === id)?.legend || []).map(x => x.color).filter(c => c && c !== "transparent").slice(0, 6);   // no picture yet: its colours
    return l.length > 1 ? `background-image:linear-gradient(100deg,${l.map((c, i) => `${c} ${i / l.length * 100}% ${(i + 1) / l.length * 100}%`).join(",")})` : "";
  }

  // ---- the strip ----------------------------------------------------------------------------------------------------------
  const el = document.createElement("section");
  el.className = "shelf"; el.hidden = true; el.setAttribute("aria-label", "All maps");
  const LIST = svg('<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1"/>');
  el.innerHTML = `<div class="sh-top"><h2>All maps</h2><button type="button" class="sh-list">${LIST}<span>Full list</span></button><button type="button" class="sh-close" aria-label="Close all maps">×</button></div>
    <div class="sh-cats" role="tablist" aria-label="Categories">${CATS.map(([n, d], i) => `<button type="button" role="tab" data-cat="${i}" aria-label="${esc(n)}" data-name="${esc(n)}">${svg(d)}<span>${esc(n)}</span></button>`).join("")}</div>
    <div class="sh-cards" role="tabpanel"></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), cats = $(".sh-cats"), cards = $(".sh-cards");
  let cat = 1, opener = null;
  const isOpen = () => !el.hidden;
  const cur = () => window.ACTIVE_MODE?.id;
  const nameOf = id => FAMILIES.shortName(id).replace(/^Visa: Your passport$/, "Visa");
  // moves only the strip itself, never the page
  const show = (box, b, smooth) => { if (b) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" }); };
  function paintCards(keep) {
    const x = cards.scrollLeft;
    cards.innerHTML = mapsOf(cat).map(id => `<button type="button" data-id="${esc(id)}" class="${id === cur() ? "on" : ""}"${id === cur() ? ' aria-current="true"' : ""}><i style="${picture(id)}"></i>${esc(nameOf(id))}</button>`).join("");
    cards.setAttribute("aria-label", CATS[cat][0]);
    if (keep) cards.scrollLeft = x; else { cards.scrollLeft = 0; show(cards, cards.querySelector(".on")); }
  }
  function setCat(i, smooth) {
    cat = i;
    cats.querySelectorAll("button").forEach((b, n) => { b.classList.toggle("on", n === i); b.setAttribute("aria-selected", n === i); b.tabIndex = n === i ? 0 : -1; });
    show(cats, cats.children[i], smooth); paintCards();
  }
  function size() {
    document.documentElement.style.setProperty("--shelf-h", (isOpen() ? el.offsetHeight : 0) + "px");
    window.PANEL?.measure();
  }
  function open(o, focus) {
    if (o === isOpen()) return;
    el.hidden = !o; tip.hidden = true; el.style.transform = ""; document.body.classList.toggle("shelf-on", o);
    if (o) { opener = document.activeElement; load(); setCat(catOf(cur())); if (focus) cats.children[cat].focus({ preventScroll: true }); }
    size();
    document.dispatchEvent(new CustomEvent("atlas:shelf", { detail: o }));
    if (!o && el.contains(document.activeElement)) opener?.focus?.({ preventScroll: true });
  }
  el.addEventListener("click", ev => {
    const c = ev.target.closest("[data-cat]"), m = ev.target.closest("[data-id]");
    if (c) setCat(+c.dataset.cat, true);
    else if (m) { APP.setMode(m.dataset.id); show(cards, m, true); }
    else if (ev.target.closest(".sh-close")) open(false);
    else if (ev.target.closest(".sh-list")) { ev.stopPropagation(); ls("atlas.mapsview", "list"); open(false); APP.openMaps(true); }
  });
  cats.addEventListener("keydown", ev => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!d) return;
    ev.preventDefault(); ev.stopPropagation(); setCat((cat + d + CATS.length) % CATS.length, true); cats.children[cat].focus({ preventScroll: true });
  });
  // with a mouse, an icon says its name right away
  const tip = document.createElement("div"); tip.className = "sh-tip"; tip.hidden = true; tip.setAttribute("aria-hidden", "true"); document.body.appendChild(tip);
  cats.addEventListener("pointerover", ev => {
    const b = ev.target.closest("[data-cat]"); if (ev.pointerType !== "mouse" || !b || b.classList.contains("on")) { tip.hidden = true; return; }
    const r = b.getBoundingClientRect(); tip.textContent = b.dataset.name; tip.hidden = false;
    tip.style.left = r.left + r.width / 2 + "px"; tip.style.top = r.top - 8 + "px";
  });
  for (const e of ["pointerleave", "click", "scroll"]) cats.addEventListener(e, () => { tip.hidden = true; });
  // a mouse wheel moves the pictures sideways
  cards.addEventListener("wheel", ev => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && cards.scrollWidth > cards.clientWidth) { ev.preventDefault(); cards.scrollLeft += ev.deltaMode ? ev.deltaY * 30 : ev.deltaY; } }, { passive: false });
  document.addEventListener("atlas:mode", () => {
    if (!isOpen()) return;
    const id = cur(); if (!mapsOf(cat).includes(id)) { setCat(catOf(id), true); return; }
    cards.querySelectorAll("button").forEach(b => { const on = b.dataset.id === id; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  });
  document.addEventListener("atlas:favs", () => { if (isOpen() && !cat) paintCards(true); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && isOpen() && !document.querySelector("dialog[open]")) open(false); });
  // phones: push it down to close it
  let y0 = null;
  $(".sh-top").addEventListener("touchstart", ev => { y0 = mq.matches && ev.touches.length === 1 ? ev.touches[0].clientY : null; }, { passive: true });
  $(".sh-top").addEventListener("touchmove", ev => { if (y0 === null) return; ev.preventDefault(); el.style.transform = `translateY(${Math.max(0, ev.touches[0].clientY - y0)}px)`; }, { passive: false });
  const up = ev => { if (y0 === null) return; const dy = ev.changedTouches[0].clientY - y0; y0 = null; el.style.transform = ""; if (dy > 50) open(false); };
  $(".sh-top").addEventListener("touchend", up); $(".sh-top").addEventListener("touchcancel", up);
  new ResizeObserver(size).observe(el);
  return { open, get isOpen() { return isOpen(); }, get height() { return isOpen() ? el.offsetHeight : 0; }, get top() { return el.getBoundingClientRect().top; }, get wanted() { return ls("atlas.mapsview") !== "list"; }, want: () => ls("atlas.mapsview", "shelf"), cats: CATS.map((c, i) => [c[0], () => mapsOf(i)]) };
})();
