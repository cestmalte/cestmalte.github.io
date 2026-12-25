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

  const KEY = "atlas.holdhint";
  const wait = () => {
    if (!window.APP || !window.V10) return setTimeout(wait, 300);
    if (!APP.phone) return;
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    setTimeout(() => {
      if (document.querySelector("dialog[open]") || !document.getElementById("card").hidden || window.TRUESIZE?.on) return setTimeout(wait, 4000);
      V10.toast("Hold a finger on the map and slide: every country shows its value.");
      try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ }
    }, 2500);
  };
  wait();
})();
