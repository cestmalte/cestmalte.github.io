/* v0.10: on phones the country card is a bottom sheet you can pull up and down, like Google Maps.
   Resting heights (v0.11: four): "mini" (just the name), "peek" (name, badges and the value on the current map, so most of the map stays
   visible), "half" and "full". Pull the sheet up to read more; pull it down to see the map. Pulled below
   the mini height it closes. While the sheet is not at full height, swiping up on it grows the sheet
   first; the card only scrolls once it is full (and pulls down again from the top of the text).
   Loaded after app.js. Talks to the app through APP.select and the "sheet" event. */
(() => {
  const card = document.getElementById("card");
  const mq = matchMedia("(max-width: 760px)");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let state = "peek", offset = 0, drag = null;

  const fullH = () => card.offsetHeight;                     // the sheet is always full height; it slides down
  function peekH() {
    const top = card.getBoundingClientRect().top - offset;
    // v0.19.6: a chart that belongs to the open map (the pie on Religion, the weather) shows at once; so does one short fact
    const fit = card.querySelector(".fit"), pic = fit?.querySelector(".pie-row, .wx, .pc-box"), end = el => el.getBoundingClientRect().bottom - offset - top + 14;
    if (fit) { const h = end(pic || fit.querySelector("dd")); if (pic || h < innerHeight * .45) return Math.max(150, Math.min(h, innerHeight * .54)); }
    const last = card.querySelector(".active-mode") || card.querySelector(".badges") || card.querySelector(".gl") || card.querySelector("h2");
    const h = last ? last.getBoundingClientRect().bottom - offset - top + (last.matches(".gl") ? 4 : 16) : 180;
    return Math.max(150, Math.min(h, innerHeight * 0.45));
  }
  // v0.11: "mini" = only the country's name, one more step before the sheet closes
  function miniH() {
    const top = card.getBoundingClientRect().top - offset, h2 = card.querySelector(".sub") || card.querySelector("h2");
    const h = h2 ? h2.getBoundingClientRect().bottom - offset - top + 14 : 76;
    return Math.max(64, Math.min(h, peekH() - 40));
  }
  const heights = () => ({ mini: miniH(), peek: peekH(), half: Math.round(innerHeight * 0.55), full: fullH() });
  const offsetFor = s => Math.max(0, fullH() - heights()[s]);

  function place(y, animate) {
    offset = y;
    card.style.transition = animate && !REDUCED ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "none";
    card.style.transform = `translate3d(0, ${y}px, 0)`;
  }
  function snap(s, animate = true) {
    state = s;
    card.dataset.sheet = s;
    if (s !== "full") card.scrollTop = 0;
    place(offsetFor(s), animate);
    document.dispatchEvent(new CustomEvent("sheet", { detail: s }));
  }
  function reset() {
    card.style.transform = card.style.transition = "";
    delete card.dataset.sheet;
  }

  // a newly opened card starts at peek height; re-rendering the same card (map change) keeps its height
  let shownId = null;
  new MutationObserver(() => {
    if (!mq.matches) { reset(); return; }
    if (card.hidden) { shownId = null; return; }
    const id = window.APP?.state?.part || window.APP?.state?.selected || null;
    if (id !== shownId) { shownId = id; card.scrollTop = 0; snap("peek", false); }
    else place(offsetFor(state), false);
  }).observe(card, { attributes: true, attributeFilter: ["hidden"], childList: true });
  mq.addEventListener("change", () => (mq.matches && !card.hidden ? snap(state, false) : reset()));
  addEventListener("resize", () => { if (mq.matches && !card.hidden) place(offsetFor(state), false); });

  // v0.12: iPhones push the page up for the keyboard and sometimes leave it there, which shows as a blank strip
  // at the bottom: put it back once the keyboard is gone
  const unshift = () => { if (mq.matches && !(window.visualViewport?.scale > 1.02) && !document.activeElement?.matches?.("input, select, textarea") && (scrollY || document.scrollingElement.scrollTop)) scrollTo(0, 0); };
  document.addEventListener("focusout", () => setTimeout(unshift, 60));
  window.visualViewport?.addEventListener("resize", unshift);

  // tapping the grab handle area cycles peek -> half -> full -> peek
  card.addEventListener("click", ev => {
    if (!mq.matches || ev.target.closest("button, a, summary, select, input")) return;
    if (ev.clientY - card.getBoundingClientRect().top > 22) return;
    snap(state === "mini" || state === "full" ? "peek" : state === "peek" ? "half" : "full");
  });

  card.addEventListener("touchstart", ev => {
    if (!mq.matches || ev.touches.length !== 1) return;
    const t = ev.touches[0];
    drag = { y0: t.clientY, start: offset, active: false, samples: [[performance.now(), offset]], onHandle: t.clientY - card.getBoundingClientRect().top < 40 };
  }, { passive: true });

  card.addEventListener("touchmove", ev => {
    if (!drag) return;
    const dy = ev.touches[0].clientY - drag.y0;
    // v0.12: the white space above the country's name. In the first few pixels of a pull the iPhone had already begun
    // to bounce the card's own text down; then the sheet shrank, scrolling was switched off, and the text stayed
    // stuck there. Now the sheet claims the finger from the first pixel, and leaves it alone once the iPhone scrolls.
    if (!ev.cancelable) { if (!drag.active) drag = null; return; }
    if (!drag.active) {
      // move the sheet when: on the handle, or it isn't full yet, or the text is at its top and you pull down
      const mine = drag.onHandle || state !== "full" || (card.scrollTop <= 0 && dy > 0);
      if (mine) ev.preventDefault();
      if (Math.abs(dy) < 6) return;
      drag.active = mine;
      if (!drag.active) { drag = null; return; }   // let the card scroll normally
      card.scrollTop = 0;
      drag.y0 += Math.sign(dy) * 6;
    }
    ev.preventDefault();
    let y = drag.start + (ev.touches[0].clientY - drag.y0);
    if (y < 0) y = y / 3;                           // rubber band above full height
    place(y, false);
    drag.samples.push([performance.now(), offset]);
    if (drag.samples.length > 6) drag.samples.shift();
  }, { passive: false });

  function end() {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.active) return;
    const [t0, y0] = d.samples[0], [t1, y1] = d.samples[d.samples.length - 1];
    const v = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0;            // px per ms, + = down
    const target = offset + v * 180;                           // where a flick would carry it
    const H = heights(), full = fullH();
    if (full - target < H.mini - 36 || (v > 1.2 && state === "mini")) { close(); return; }
    const opts = ["mini", "peek", "half", "full"].map(s => [s, Math.abs(full - H[s] - target)]);
    snap(opts.sort((a, b) => a[1] - b[1])[0][0]);
  }
  card.addEventListener("touchend", end);
  card.addEventListener("touchcancel", end);

  function close() {
    place(fullH(), true);
    setTimeout(() => { window.APP?.select(null); }, REDUCED ? 0 : 220);
  }

  window.SHEET = {
    get state() { return mq.matches && !card.hidden ? state : null; },
    snap,
    // top edge of the sheet in viewport pixels (the map is visible above it)
    top: () => (mq.matches && !card.hidden ? innerHeight - heights()[(window.APP?.state?.part || window.APP?.state?.selected || null) !== shownId ? "peek" : state] : innerHeight),
  };
})();
