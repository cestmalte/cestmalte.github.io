/* v0.19.2: the Back button (Android, the browser, the swipe on an iPhone) closes what is open, one thing at a time, instead of
   leaving the atlas: a window, a menu, the list, the map shelf, the legend pulled up on a phone, the country's card.
   How: while something is open there is one extra entry in the browser's history. Going back lands on the entry below it, then the
   top thing is closed. Loaded before everything else, because its hashchange listener has to come first.
   Addresses are written with BACK.write, never with history.replaceState directly: that would lose the mark on the entry. */
window.BACK = (() => {
  const $ = s => document.querySelector(s), shown = el => !!el && !el.hidden && el.getClientRects().length > 0;
  const press = el => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  let armed = false, url = location.href, mute = false, timer = 0, from = null;
  const write = u => { history.replaceState({ atlas: armed ? 1 : 0 }, "", u); url = location.href; };
  write(location.href);

  // what is open, the topmost first: a function that closes it, or nothing
  function top() {
    const dlg = [...document.querySelectorAll("dialog[open]")].pop();
    if (dlg) return dlg.dataset.required ? null : () => { press(dlg); if (dlg.open) dlg.close(); };
    if (shown($("#search-list"))) return () => document.activeElement?.blur();
    const menu = [[".more-menu", ".more-btn"], [".mode-panel", ".mode-btn"]].find(([m]) => shown($(m)));
    if (menu) return () => press(document);
    if (window.MAP_CLICK) return () => press(document);   // a quiz on the map
    if (window.TRUESIZE?.on) return () => TRUESIZE.stop();
    if (window.SHELF?.isOpen) return () => SHELF.open(false);
    if (window.PANEL?.open) return () => PANEL.set(false);
    if (shown($("#list-panel"))) return () => LIST.close();
    const x = [...document.querySelectorAll(".map-wrap .card-close")].find(shown);   // the cards of single maps
    if (x) return () => x.click();
    if (shown($("#card"))) return () => { const back = from; from = null; APP.select(null); if (back) LIST.open(true); };
    return null;
  }
  // one entry more while something is open, none when nothing is
  function check() {
    timer = 0;
    const open = !!top();
    if (!shown($("#card"))) from = null;
    if (open && !armed) { armed = true; history.pushState({ atlas: 1 }, "", location.href); url = location.href; }
    else if (!open && armed) history.back();
  }
  const soon = () => { if (!timer) timer = setTimeout(check, 250); };

  addEventListener("popstate", ev => {
    const s = ev.state?.atlas;
    if (s === 1) { armed = true; soon(); return; }          // forward again: app.js reads the address
    if (s !== 0 || !armed) { armed = false; url = location.href; soon(); return; }   // someone typed or opened a new address
    armed = false;
    // the entry below still has the address from before: keep the present one, and tell nobody
    mute = location.href !== url;
    history.replaceState({ atlas: 0 }, "", url);
    top()?.();
    soon();
  });
  addEventListener("hashchange", ev => { if (mute) { mute = false; ev.stopImmediatePropagation(); } }, true);

  document.addEventListener("DOMContentLoaded", () => {
    new MutationObserver(soon).observe(document.body, { subtree: true, childList: false, attributes: true, attributeFilter: ["hidden", "open"] });
    new MutationObserver(soon).observe($("#legend"), { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  });
  return { write, fromList: () => { from = true; } };
})();
