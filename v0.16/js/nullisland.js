/* v0.16 easter egg: Null Island, at 0° north, 0° east. Programs that lose a position often write 0, 0, so that is where wrongly placed
   map pins end up. Zoom in there (from 3x) and you find it; tap it for a country card of its own.
   app.js calls frame() whenever dots get a new size, tap() for every click on the map, and card() while state.part is "NUL".
   Facts: Wikipedia, "Null Island" (nearest land, depth, the buoy that was there until 2021). */
window.NULLISLAND = (() => {
  const PART = "NUL", AT = [0, 0], FROM = 3;
  const pin = (x, y, turn, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 0C-1.5-4-4-5.5-4-8.6a4 4 0 0 1 8 0C4-5.5 1.5-4 0 0z" fill="#e0453a" stroke="#8e221b" stroke-width=".5"/><circle cy="-8.6" r="1.5" fill="#fff"/></g>`;
  // 48 wide, the exact point 0, 0 in the middle
  const ISLAND = `<ellipse class="ni-shoal" cy="2" rx="24" ry="9.5"/><ellipse cy="1.5" rx="17" ry="6" fill="#efd9a0"/><ellipse cx="-2" cy=".4" rx="12" ry="3.6" fill="#f8e9bf"/>
    <path d="M-8 1C-7.5-6-6.5-11-3.5-15" fill="none" stroke="#8a5a33" stroke-width="1.7" stroke-linecap="round"/>
    <g fill="none" stroke="#3f8a4c" stroke-width="2" stroke-linecap="round"><path d="M-3.5-15Q-9-19-13-13.5"/><path d="M-3.5-15Q-10-15-11.5-8.5"/><path d="M-3.5-15Q-3-21-9-21.5"/><path d="M-3.5-15Q1-20 5-15.5"/><path d="M-3.5-15Q2-15 2.5-9.5"/></g>
    ${pin(0, 1, 6)}${pin(8, 2.5, 24, .85)}${pin(12.5, 1, -14, .7)}${pin(-14, 3.5, -32, .75)}${pin(19, 6, 48, .65)}`;
  const FLAG = `<svg class="ni-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#2c7fb8"/><path d="M0 10h30M15 0v20" stroke="#fff" stroke-width="1.4" stroke-dasharray="2.2 1.5"/><circle cx="15" cy="10" r="4.6" fill="#f8e9bf"/><text x="15" y="12.6" font-size="7.5" font-weight="700" text-anchor="middle" fill="#b3261e" font-family="system-ui, sans-serif">0</text></svg>`;

  let g = null;
  // not on maps that use every tap themselves (old borders, the quiz)
  const shown = () => !!g && APP.k >= FROM && !window.MAP_CLICK && APP.state.mode.id !== "history" && !!APP.project(AT);
  const size = () => Math.min(1, APP.k / 14);   // grows while you come closer
  function frame() {
    if (!g) return;
    const on = shown(); g.style("display", on ? null : "none");
    if (!on) return;
    const [x, y] = APP.projection(AT), s = size() / (APP.globe ? 1 : APP.k);
    g.attr("transform", `translate(${x} ${y}) scale(${s})`).classed("near", APP.k >= 6);
    g.select("text").attr("transform", `translate(0 ${17 + 6 / size()}) scale(${1 / size()})`);   // the name keeps its size
  }
  function tap(ev) {
    if (!shown()) return false;
    const map = document.getElementById("map").getBoundingClientRect(), x = ev.clientX - map.left, y = ev.clientY - map.top;
    const p = APP.project(AT), w = APP.view.worldW * APP.view.k, dx = w ? ((x - p[0]) % w + w * 1.5) % w - w / 2 : x - p[0];   // also on the copies of the world
    if (Math.hypot(dx, y - p[1]) > Math.max(16, 24 * size())) return false;
    APP.select(null, { part: PART, zoomIn: true });
    return true;
  }

  const tile = (l, v, s) => `<div class="gl"><span class="gl-l">${l}</span><span class="gl-v${v.length > 13 ? " long" : ""}">${v}</span><span class="gl-s">${s}</span></div>`;
  function card(el) {
    const now = new Date().toISOString().slice(11, 16);
    el.innerHTML = `
      <button type="button" class="card-close" aria-label="Close card" title="Close (Esc)">×</button>
      <h2>${FLAG} Null Island</h2>
      <p class="sub">0° north, 0° east · Gulf of Guinea</p>
      <div class="badges"><span class="badge">Does not exist</span></div>
      <div class="glance">
        ${tile("Population", "0", "not even a castaway")}${tile("Currency", "undefined", "1 undefined = €NaN")}${tile("Capital", "null", "")}
        ${tile("Visa", "Error 404", "embassy not found")}${tile("Safety", "No warning", "nobody to warn")}${tile("Time", now, "same as Greenwich")}
        ${tile("Your plug", "Floats", "no sockets")}${tile("Best time", "1 Jan 1970", "all day")}${tile("Language", "Binary", "mostly zeros")}
      </div>
      <h3>Why is it here?</h3><p class="terr-p">When a program loses track of a place, it often writes 0 for both the latitude and the longitude. Lost photos, runs and parcels then all get their pin right here. Map makers named the spot Null Island and, as a joke, drew an island of one square metre.</p>
      <h3>What is really here</h3><p class="terr-p">Open sea, about 4,900 m deep. The nearest land is Ghana, some 570 km to the north. Until 2021 a weather buoy named Soul was anchored here.</p>
      <h3>Getting in</h3><p class="terr-p">No airport, no harbour, no ground. Your holiday photos may get there before you do.</p>
      <div class="card-actions terr-links"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=0,0">Google Maps ↗</a>
        <a class="btn" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/Null_Island">Wikipedia ↗</a></div>
      <p class="small terr-note">Doesn't count towards your visited countries. Nice try.</p>`;
    el.scrollTop = 0;
  }

  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    APP.addLayer(layer => {
      if (!g) { g = layer.append("g").attr("class", "null-island"); g.html(`${ISLAND}<text text-anchor="middle">Null Island</text>`); }
      frame();
    });
  })();
  return { PART, AT, frame, tap, card };
})();
