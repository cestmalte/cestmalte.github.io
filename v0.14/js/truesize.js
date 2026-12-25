/* v0.14: "True size": pick up a country and drag it over the Mercator map. It keeps its real size, so Greenland shrinks on its way
   to Africa and DR Congo covers half of Europe. Started from the country card or by search. */
window.TRUESIZE = (() => {
  const esc = s => Card.esc(s);
  let cur = null, layer = null, bar = null;   // cur = { id, part, name, geo, from: [lon, lat], at: [lon, lat] }
  // turn the shape on the sphere so its middle moves from one place to the other, north staying up
  function moved() {
    const a = d3.geoRotation([-cur.from[0], -cur.from[1]]), b = d3.geoRotation([-cur.at[0], -cur.at[1]]);
    return { type: "MultiPolygon", coordinates: cur.geo.map(p => p.map(r => r.map(q => b.invert(a(q))))) };
  }
  const factor = lat => 1 / Math.cos(lat * Math.PI / 180) ** 2;
  function draw(sel, path) {
    layer = sel;
    sel.selectAll("path").data(cur ? [cur] : []).join(e => e.append("path").attr("class", "ts-shape").call(grab)).attr("d", () => path(moved()));
  }
  const say = f => (f < 1.05 ? "its true size" : `${f.toFixed(1)} times too big`);
  function text() {
    if (!bar) return;
    bar.querySelector("p").innerHTML = `<b>Drag ${esc(cur.name)} around</b><span>At home Mercator draws it ${say(factor(cur.from[1]))}. Here: <b>${say(factor(cur.at[1]))}</b>.</span>`;
  }
  let busy = 0;
  const update = () => { if (!busy) busy = requestAnimationFrame(() => { busy = 0; if (!cur) return; APP.redrawLayers(); text(); }); };
  function grab(sel) {
    sel.each(function () {
      const el = this; let off = null;
      const at = ev => { const b = document.getElementById("map").getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
      for (const t of ["touchstart", "mousedown", "click", "dblclick"]) el.addEventListener(t, ev => { ev.stopPropagation(); if (t === "touchstart") ev.preventDefault(); }, { passive: false });
      el.addEventListener("pointerdown", ev => { ev.stopPropagation(); el.setPointerCapture(ev.pointerId); const p = at(ev), c = APP.project(cur.at); off = [c[0] - p[0], c[1] - p[1]]; });
      el.addEventListener("pointermove", ev => {
        if (!off) return;
        const p = at(ev), ll = APP.invert(p[0] + off[0], p[1] + off[1]);
        if (ll) { cur.at = [ll[0], Math.max(-70, Math.min(78, ll[1]))]; update(); }
      });
      for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => { off = null; });
    });
  }
  function glide(to) {
    const f = d3.geoInterpolate(cur.at, to), me = cur;
    d3.transition().duration(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1400).tween("ts", () => t => { if (cur === me) { cur.at = f(t); update(); } });
  }
  function start(id, part = null) {
    const f = APP.shapes.find(d => d.properties.part === (part || id)); if (!f) return;
    // Mercator is needed to see the difference; the visitor's own choice comes back at the end
    const flat = APP.globe; if (flat) APP.setGlobe(false, { remember: false });
    APP.useProjection("mercator");
    const geo = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates], c = d3.geoCentroid(f);
    cur = { id, part, name: part ? TERR.nameOf(part) : COUNTRIES[id].name, geo, from: c, at: [...c], globe: flat };
    APP.select(null);
    if (!bar) {
      bar = document.createElement("div"); bar.className = "ts-bar"; document.querySelector(".map-wrap").append(bar);
      bar.onclick = ev => { const b = ev.target.closest("button"); if (!b) return; if ("home" in b.dataset) glide(cur.from); else if ("eq" in b.dataset) glide([20, 2]); else stop(); };
    }
    bar.hidden = false; document.body.classList.add("ts-on");
    bar.innerHTML = `<p></p><div><button type="button" data-eq>To the equator</button><button type="button" data-home>Back home</button><button type="button" class="primary" data-done>Done</button></div>`;
    APP.flyTo([(c[0] + 20) / 2, Math.max(5, c[1] / 2)], 1);
    update();
  }
  function stop() {
    const g = cur?.globe; cur = null; bar.hidden = true; document.body.classList.remove("ts-on");
    APP.useProjection(null); APP.redrawLayers(); if (g) APP.setGlobe(true, { remember: false });
  }
  document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-truesize]"); if (b) start(b.dataset.truesize, b.dataset.part || null); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && cur) stop(); });
  const wait = () => { if (window.APP) APP.addLayer(draw); else setTimeout(wait, 60); };
  wait();
  return { start, stop, get on() { return !!cur; } };
})();
