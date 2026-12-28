/* v0.19.2: small everyday helpers.
   1 A city found by search gets a pin and the map goes to the city itself, not to its whole country.
   2 The clock on the country card keeps going.
   3 Keys for the map: + and - zoom, 0 goes back to the start view, the arrows move it. */
window.HANDY = (() => {
  const $ = s => document.querySelector(s);

  // ---- 1 the pin ---------------------------------------------------------------------------------------------------
  let at = null, el = null;
  function pin(o) {
    at = { ll: o.ll, name: o.label, id: o.id || "" };
    APP.redrawLayers();
    // a moment later: the card opens and takes its room first
    setTimeout(() => {
      if (!at) return;
      const map = $("#map").getBoundingClientRect(), card = $("#card"), r = card.hidden ? null : card.getBoundingClientRect(), phone = innerWidth <= 760;
      const top = Math.max(0, $(".topbar").getBoundingClientRect().bottom - map.top), bottom = phone ? (r ? SHEET.top() - map.top : map.height - 140) : map.height, w = r && !phone ? r.left - map.left : map.width;
      APP.flyInto(at.ll, 9, [w / 2, (top + bottom) / 2], Math.min(w, bottom - top) * .8);
    }, 60);
  }
  const unpin = () => { if (at) { at = null; APP.redrawLayers(); } };
  (function ready() {
    if (!window.APP) return setTimeout(ready, 60);
    APP.addLayer((sel, path) => {
      if (!el) { el = sel.attr("class", "place-pin").append("g"); el.html(`<g class="pp"><path d="M0 0C-2.5-7.5-9-11.5-9-19a9 9 0 0 1 18 0C9-11.5 2.5-7.5 0 0z"/><circle cy="-19" r="3.4"/><text y="16" text-anchor="middle"></text></g>`); }
      const q = at && APP.project(at.ll) && path.projection()(at.ll);
      el.style("display", q ? null : "none");
      if (q) { el.attr("transform", `translate(${q})`); el.select("text").text(at.name); if (sel.node().nextSibling) sel.raise(); }
    });
    // the pin belongs to its country's card: another country, or none, takes it away
    const card = $("#card");
    new MutationObserver(() => { if (at && at.id && (card.hidden || APP.state.selected !== at.id)) unpin(); }).observe(card, { attributes: true, attributeFilter: ["hidden"], childList: true });
  })();

  // ---- 2 the clock -------------------------------------------------------------------------------------------------
  setInterval(() => {
    const v = $('#card:not([hidden]) .gl[data-map="timezone"] .gl-v'), c = v && window.COUNTRIES?.[APP.state.selected]; if (!c) return;
    const t = GLANCE.clock(c); if (v.textContent !== t) v.textContent = t;
  }, 5000);

  // ---- 3 keys ------------------------------------------------------------------------------------------------------
  // on the maps with a timeline the arrows already move through the years
  const TIMED = new Set(["history", "earth", "wind", "quakes", "storms", "drift", "migrations", "night"]);
  document.addEventListener("keydown", ev => {
    if (!window.APP || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest?.("input, select, textarea, [contenteditable], dialog, .card, .shelf, .list-panel, .mode-panel") || $("dialog[open]")) return;
    if (ev.key === "+" || ev.key === "=") return APP.zoomBy(1.6);
    if (ev.key === "-") return APP.zoomBy(1 / 1.6);
    if (ev.key === "0") return $("#zoom-reset").click();
    const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
    if (!d || TIMED.has(APP.state.mode.id) || document.body.classList.contains("hstory-open")) return;
    ev.preventDefault(); APP.panBy(d[0] * 120, d[1] * 120);
  });
  return { pin, unpin, get at() { return at; } };
})();
