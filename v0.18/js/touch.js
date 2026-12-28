/* v0.14: hints that need a mouse (title="...") also open with a finger: tap a marked value on a card or in the legend, or hold a
   button. Plus one short explanation of the hold gesture on the map, once per device. */
(() => {
  const coarse = matchMedia("(hover: none)");
  let pop = null, timer = 0, held = false;
  const close = () => { pop?.remove(); pop = null; };
  function show(el) {
    const text = el.getAttribute("title") || el.querySelector?.("title")?.textContent; if (!text) return false;
    close();
    pop = document.createElement("div"); pop.className = "hint-pop"; pop.setAttribute("role", "tooltip"); pop.textContent = text;
    (el.closest("dialog[open]") || document.body).append(pop);
    const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + "px";
    pop.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + "px";
    return true;
  }
  const control = el => el.closest("button, a, summary, label, input, select");
  document.addEventListener("click", ev => {
    if (held) { held = false; ev.preventDefault(); ev.stopPropagation(); return; }   // the hold showed the hint, so it doesn't press the button too
    if (!coarse.matches) return;
    const had = pop; close();
    const el = ev.target.closest?.("[title]");
    if (el && !control(ev.target) && !el.closest("#map") && !(had && had.textContent === el.title)) show(el);
  }, true);
  document.addEventListener("touchstart", ev => {
    held = false; clearTimeout(timer);
    const el = ev.touches.length === 1 && control(ev.target)?.closest("[title]");
    if (el && !el.closest("#map, .logo")) timer = setTimeout(() => { held = show(el); if (held) navigator.vibrate?.(8); }, 480);
  }, { passive: true });
  for (const t of ["touchmove", "touchend", "touchcancel"]) document.addEventListener(t, () => clearTimeout(timer), { passive: true });
  document.addEventListener("scroll", close, true);

  // v0.14.12: the tip sits above the legend bar, steps aside while a menu, window or card is open (css/v14.css), and stays
  // until the gesture was tried or the tip was tapped away
  const KEY = "atlas.holdhint";
  function tip() {
    if (!window.APP || !window.V10) return setTimeout(tip, 300);
    if (!APP.phone) return;
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    const b = document.createElement("button"), legend = document.getElementById("legend");
    b.type = "button"; b.className = "hold-tip";
    b.innerHTML = `<span>Hold a finger on the map and slide: every country shows its value.</span><i aria-hidden="true">×</i>`;
    const place = () => {
      const r = legend.getBoundingClientRect(), beside = innerWidth > 760 && !legend.classList.contains("away");   // on its side: next to the open legend, not above it
      b.style.bottom = (beside ? 24 : Math.max(24, innerHeight - r.top + 10)) + "px";
      b.style.left = beside ? (r.right + innerWidth - 70) / 2 + "px" : ""; b.style.maxWidth = beside ? innerWidth - r.right - 94 + "px" : "";   // the zoom buttons are at the right
    };
    const ro = new ResizeObserver(place);
    const done = () => {
      b.remove(); ro.disconnect(); removeEventListener("resize", place); document.removeEventListener("atlas:hold", done);
      try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ }
    };
    b.onclick = done;
    document.addEventListener("atlas:hold", done);
    addEventListener("resize", place); ro.observe(legend);
    document.body.append(b); place();
  }
  setTimeout(tip, 2500);

  // v0.14.12: how tall the bar at the top is, so the card and the legend can stay below it (it wraps to two or three rows)
  const bar = document.querySelector(".topbar");
  if (bar) new ResizeObserver(() => document.documentElement.style.setProperty("--bar-h", Math.round(bar.getBoundingClientRect().bottom) + "px")).observe(bar);
})();

/* v0.16: the page itself enlarged by the browser (a pinch on a card, or an accessibility setting). The map, the country card and the
   panel at the bottom use every finger themselves, so there was hardly a place left to pinch it back. While it is enlarged they
   don't get the touches (this runs before all of them) and the browser moves or shrinks the page as usual. Taps still work. */
(() => {
  const vv = window.visualViewport; if (!vv) return;
  const zoomed = () => vv.scale > 1.02;
  let browserHasIt = false;
  const check = () => document.documentElement.classList.toggle("page-zoomed", zoomed());
  vv.addEventListener("resize", check); check();
  // decided when the first finger lands, so nobody sees half a gesture
  addEventListener("touchstart", ev => { if (ev.touches.length === 1) browserHasIt = zoomed(); if (browserHasIt) ev.stopPropagation(); }, { capture: true, passive: true });
  for (const t of ["touchmove", "touchend", "touchcancel"]) addEventListener(t, ev => { if (browserHasIt) ev.stopPropagation(); }, { capture: true, passive: true });
})();
