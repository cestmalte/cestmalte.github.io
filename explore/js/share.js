/* v0.20.0: sharing. One window for everything that has a picture: a fun fact, a country, the map as it is right now, a state on
   the history map. It draws the picture itself (the map from the screen, the text below) and offers what this device can do:
   the phone's own share sheet, or copy link, copy picture, save, WhatsApp and so on.
   - A fact's link is /fact/<name>/, a small page with its own preview picture that leads to /explore/#fact=<name>.
     The pages are made by scripts/build_facts_pages.js; js/factpages.js lists them. A fact without a page gets the # link.
   - <button data-fact="name"> shares a fact (SHARE.button), <button data-share-view> the map.
   Loaded before the files that use SHARE.button, needs SURPRISE, APP and V10 only when somebody shares. */
window.SHARE = (() => {
  const esc = s => Card.esc(s), $ = s => document.querySelector(s);
  const ICON = `<svg class="ico" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="M8.6 13.500l6.8 4M15.4 6.500l-6.8 4"/></svg>`;
  const slug = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const button = t => `<button type="button" class="hs-share" data-fact="${slug(t)}" title="Share this" aria-label="Share: ${esc(t)}">${ICON}</button>`;
  const touch = () => matchMedia("(pointer: coarse)").matches, plain = h => { const t = document.createElement("template"); t.innerHTML = h || ""; return t.content.textContent.replace(/\p{RI}/gu, "").replace(/\s+/g, " ").trim(); };
  const HOME = () => location.origin + "/explore/";   // always the newest version, so links keep working
  const factUrl = s => (window.FACT_PAGES?.includes(s) ? `${location.origin}/fact/${s}/` : `${HOME()}#fact=${s}`);

  // ==== the map on the screen as a picture ====================================================================================
  const wait = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(r => requestAnimationFrame(r));
  // until the map has stopped flying
  async function still() {
    const at = () => JSON.stringify([APP.view, APP.projection.rotate?.(), APP.projection.scale()]);
    for (let i = 0, same = 0, was = ""; i < 25 && same < 2; i++) { const n = at(); same = n === was ? same + 1 : 0; was = n; await wait(100); }
  }
  // which part of the screen: the middle of what the boxes leave free, in the shape the picture needs
  function part(ratio, at) {   // at: the place that has to be in the middle
    const m = $("#map").getBoundingClientRect(), top = Math.max(m.top, $(".topbar").getBoundingClientRect().bottom + 4), small = matchMedia("(max-width: 760px)").matches;
    const seen = e => e && !e.hidden && e.getClientRects().length, box = [...document.querySelectorAll(".hstory, #mig-note, .hcard, #card")].find(seen)?.getBoundingClientRect();
    let l = m.left, r = m.right, t = top, b = m.bottom;
    if (box && small) { if (box.top > m.top + m.height / 3) b = Math.max(t + 120, box.top); else t = Math.min(b - 120, box.bottom); }
    else if (box) { r = box.left; const k = $("#legend").getBoundingClientRect(); if (k.width > 200 && r - k.right > 320) l = k.right; }
    // the history map puts a state in the middle of the whole map
    const whole = box && $(".hcard:not([hidden])") && !$(".hstory:not([hidden])"), cx = whole ? m.left + m.width / 2 : (l + r) / 2, cy = whole ? m.top + m.height / 2 : (t + b) / 2;
    const q = at && APP.project(at), mx = q ? m.left + q[0] : cx, my = q ? m.top + q[1] : cy;
    let w, h;
    if (box) { h = Math.min(r - l, b - t); w = h * ratio; } else { w = r - l; h = w / ratio; if (h > b - t) { h = b - t; w = h * ratio; } }
    if (w > m.width) { w = m.width; h = w / ratio; }
    if (h > m.height) { h = m.height; w = h * ratio; }
    return { x: Math.max(m.left, Math.min(m.right - w, mx - w / 2)), y: Math.max(m.top, Math.min(m.bottom - h, my - h / 2)), w, h };
  }
  function backdrop(g, el, W, H) {
    const cs = getComputedStyle(el), cols = cs.backgroundImage.match(/rgba?\([^)]*\)|color\([^)]*\)/g);
    if (cols?.length > 1) { const q = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.max(W, H) * .8); q.addColorStop(0, cols[0]); q.addColorStop(1, cols.at(-1)); g.fillStyle = q; } else g.fillStyle = cs.backgroundColor;
    g.fillRect(0, 0, W, H);
  }
  // hatching: one tile of the SVG pattern
  function hatch(g, id) {
    const p = document.getElementById(id); if (!p) return "transparent";
    const n = +p.getAttribute("width"), K = 12, c = document.createElement("canvas"); c.width = c.height = n * K;
    const t = c.getContext("2d"), r = p.querySelector("rect"), l = p.querySelector("line");
    if (r) { t.fillStyle = getComputedStyle(r).fill; t.fillRect(0, 0, n * K, n * K); }
    if (l) { const cs = getComputedStyle(l); t.globalAlpha = +cs.strokeOpacity; t.fillStyle = cs.stroke; t.fillRect(0, 0, parseFloat(cs.strokeWidth) / 2 * K, n * K); }
    const q = g.createPattern(c, "repeat"), m = p.patternTransform.baseVal.consolidate()?.matrix;
    q.setTransform(new DOMMatrix(m ? [m.a, m.b, m.c, m.d, m.e, m.f] : undefined).scale(1 / K));
    return q;
  }
  // the SVG layers, shape by shape with the colours they have on the screen. base: page pixels -> picture
  function vector(g, svg, base) {
    const chosen = [], fills = new Map(), num = (el, a) => el[a]?.baseVal.value || 0;
    const paint = (v, el) => { const id = /url\("?#([^")]+)/.exec(v)?.[1]; if (!id) return v; if (!fills.has(id)) fills.set(id, hatch(g, id)); return fills.get(id); };
    const walk = (el, alpha, pre) => {
      if (!(el instanceof SVGElement) || ["defs", "title", "desc"].includes(el.nodeName)) return;
      const cs = getComputedStyle(el); if (cs.display === "none") return;
      alpha *= +cs.opacity; if (alpha < .01) return;
      if (el.nodeName === "use") {   // the copies of the world left and right
        const o = document.querySelector(el.getAttribute("href")); if (!o) return;
        const to = DOMMatrix.fromMatrix(el.getScreenCTM()).translate(num(el, "x"), num(el, "y"));
        return walk(o, alpha, pre.multiply(to).multiply(DOMMatrix.fromMatrix(o.parentNode.getScreenCTM()).inverse()));
      }
      if (["g", "svg"].includes(el.nodeName)) { for (const c of el.children) walk(c, alpha, pre); return; }
      if (cs.visibility === "hidden") return;
      const m = pre.multiply(DOMMatrix.fromMatrix(el.getScreenCTM())), k = Math.hypot(m.a, m.b) || 1; let p;
      if (el.nodeName === "path") { const d = el.getAttribute("d"); if (!d) return; p = new Path2D(d); }
      else if (["circle", "ellipse"].includes(el.nodeName)) { p = new Path2D(); const rx = parseFloat(cs.r) || num(el, "rx"), ry = parseFloat(cs.r) || num(el, "ry"); if (!(rx > 0)) return; p.ellipse(num(el, "cx"), num(el, "cy"), rx, ry, 0, 0, 7); }
      else if (el.nodeName === "rect") { p = new Path2D(); p.rect(num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height")); }
      else if (el.nodeName === "line") { p = new Path2D(); p.moveTo(num(el, "x1"), num(el, "y1")); p.lineTo(num(el, "x2"), num(el, "y2")); }
      else if (el.nodeName !== "text") return;
      g.setTransform(m);
      const lw = parseFloat(cs.strokeWidth) * (cs.vectorEffect === "non-scaling-stroke" ? Math.hypot(base.a, base.b) / k : 1);
      const fill = () => { if (cs.fill === "none") return; g.globalAlpha = alpha * +cs.fillOpacity; g.fillStyle = paint(cs.fill, el); p ? g.fill(p, cs.fillRule) : g.fillText(el.textContent, el.x.baseVal[0]?.value || 0, el.y.baseVal[0]?.value || 0); };
      const line = () => { if (cs.stroke === "none" || !(lw > 0)) return; g.globalAlpha = alpha * +cs.strokeOpacity; g.strokeStyle = paint(cs.stroke, el); g.lineWidth = lw; g.lineJoin = cs.strokeLinejoin; g.lineCap = cs.strokeLinecap;
        const f = lw / (parseFloat(cs.strokeWidth) || 1); g.setLineDash(cs.strokeDasharray === "none" ? [] : cs.strokeDasharray.split(/[ ,]+/).map(x => parseFloat(x) * f));
        p ? g.stroke(p) : g.strokeText(el.textContent, el.x.baseVal[0]?.value || 0, el.y.baseVal[0]?.value || 0); };
      if (!p) { g.font = cs.font; g.textAlign = { middle: "center", end: "right" }[cs.textAnchor] || "left"; g.textBaseline = "alphabetic"; }
      if (cs.paintOrder.startsWith("stroke")) { line(); fill(); } else { fill(); line(); }
      if (p && el.classList.contains("selected")) chosen.push([m, p, k]);
    };
    for (const c of svg.children) walk(c, 1, base);
    g.globalAlpha = 1; g.setLineDash([]); g.lineJoin = "round"; g.strokeStyle = colour("var(--ink)");   // the open country gets a line instead of its glow
    for (const [m, p, k] of chosen) { g.setTransform(m); g.lineWidth = 2.4 * Math.hypot(base.a, base.b) / k; g.stroke(p); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.setLineDash([]); g.globalAlpha = 1;
  }
  // names that are HTML and not part of a canvas (animals, earthquakes)
  function labels(g, box, S, a) {
    for (const el of box.querySelectorAll("*")) {
      const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join("").trim(), cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (!t || +cs.opacity < .1 || !r.width || cs.visibility === "hidden" || el.closest("[hidden]")) continue;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * S}px ${cs.fontFamily}`; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round";
      const x = (r.left + (parseFloat(cs.paddingLeft) || 0) - a.x) * S, y = (r.top + r.height / 2 - a.y) * S;
      g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3 * S; g.strokeText(t, x, y); g.fillStyle = cs.color; g.fillText(t, x, y);
    }
  }
  async function snap(W, H, at) {
    APP.stopSpin(); await still();
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), a = part(W / H, at), S = W / a.w, svg = $("#map");
    // the moving maps empty their canvas after every picture: draw once more and copy it before the browser gets to that
    window.LANDSCAPE?.frame(); window.HISTDRAW?.frame(true);
    await nextFrame();
    window.LIVING?.frame(); window.NIGHT?.frame(); window.NAMES?.frame();
    backdrop(g, document.body, W, H);
    for (const el of [$(".map-wrap"), svg]) if (getComputedStyle(el).background) backdrop(g, el, W, H);
    const pic = c => {
      if (!c.width || !c.getClientRects().length) return;
      const cs = getComputedStyle(c), r = c.getBoundingClientRect(); if (+cs.opacity < .01 || cs.visibility === "hidden") return;
      g.globalAlpha = +cs.opacity; g.drawImage(c, (r.left - a.x) * S, (r.top - a.y) * S, r.width * S, r.height * S); g.globalAlpha = 1;
    };
    for (const el of $(".map-wrap").children) {
      if (el === svg) vector(g, svg, new DOMMatrix([S, 0, 0, S, -a.x * S, -a.y * S]));
      else if (el.nodeName === "CANVAS") pic(el);
      else if (el.id === "hist-view") el.querySelectorAll("canvas").forEach(pic);
      else if (["mig-names", "quake-names"].includes(el.id) && el.getClientRects().length) labels(g, el, S, a);
    }
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    return cv;
  }

  // ==== the whole picture: the map, below it the text ===========================================================================
  const load = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const colour = v => { const p = document.createElement("i"); p.style.color = v; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; };
  function lines(g, text, w) {
    const out = []; let l = "";
    for (const word of text.split(" ")) { const n = l ? l + " " + word : word; if (l && g.measureText(n).width > w) { out.push(l); l = word; } else l = n; }
    return l ? [...out, l] : out;
  }
  // o: { t title, sub, d text, flag, key: [[colour, label]], art: (W, H) => a canvas instead of the map }
  async function picture(o) {
    const W = 1080, P = 64, w = W - 2 * P, css = getComputedStyle(document.documentElement), serif = css.getPropertyValue("--serif"), sans = css.getPropertyValue("--sans");
    const m = document.createElement("canvas").getContext("2d"), C = { bg: colour("var(--panel)"), ink: colour("var(--ink)"), soft: colour("var(--muted)"), red: colour(document.documentElement.dataset.theme === "dark" ? "#ff9c8f" : "var(--red)") };
    const F = { sub: `600 29px ${sans}`, t: `400 62px ${serif}`, d: `400 34px ${sans}`, key: `400 27px ${sans}` };
    m.font = F.t; const T = lines(m, o.t, w - (o.flag ? 84 : 0));
    m.font = F.d; const D = o.d ? lines(m, o.d, w) : [];
    m.font = F.sub; const U = o.sub ? lines(m, o.sub, w) : [];
    m.font = F.key; const K = []; let x = 0, y = 0;
    for (const [c, l] of o.key || []) { const kw = m.measureText(l).width + 42; if (x && x + kw > w) { x = 0; y++; } K.push([c, l, x, y]); x += kw + 28; }
    const text = 46 + U.length * 38 + T.length * 70 + (D.length ? 16 + D.length * 48 : 0) + (K.length ? 26 + (y + 1) * 42 : 0) + 96;
    // a fact is a tall picture; the map alone keeps the shape it has on the screen
    const r = $("#map").getBoundingClientRect(), H = o.view ? Math.round(Math.max(600, Math.min(1080, W * (r.height - 70) / r.width))) : Math.max(620, 1350 - text), h = H + text;
    const flag = await load(o.flag), map = await (o.art ? o.art(W, H) : snap(W, H, o.at));
    const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = W; cv.height = h;
    g.fillStyle = C.bg; g.fillRect(0, 0, W, h); g.drawImage(map, 0, 0);
    g.textBaseline = "alphabetic"; y = H + 46;
    const put = (l, font, color, dy, base) => { g.font = font; g.fillStyle = color; for (const s of l) { g.fillText(s, P, y + base); y += dy; } };
    put(U, F.sub, C.red, 38, 27);
    if (flag) { g.save(); g.beginPath(); g.arc(P + 30, y + 40, 30, 0, 7); g.clip(); const k = 60 / Math.min(flag.naturalWidth || 4, flag.naturalHeight || 3), fw = (flag.naturalWidth || 4) * k, fh = (flag.naturalHeight || 3) * k; g.drawImage(flag, P + 30 - fw / 2, y + 40 - fh / 2, fw, fh); g.restore(); g.font = F.t; g.fillStyle = C.ink; for (const s of T) { g.fillText(s, P + 84, y + 60); y += 70; } }
    else put(T, F.t, C.ink, 70, 58);
    if (D.length) { y += 16; put(D, F.d, C.ink, 48, 34); }
    if (K.length) { y += 26; g.font = F.key; for (const [c, l, kx, ky] of K) { g.fillStyle = colour(c); g.beginPath(); g.roundRect(P + kx, y + ky * 42 + 4, 26, 26, 6); g.fill(); g.fillStyle = C.ink; g.fillText(l, P + kx + 38, y + ky * 42 + 27); } }
    g.font = `400 25px ${sans}`; g.fillStyle = C.soft; g.fillText("Travel Atlas", P, h - 40); g.textAlign = "right"; g.fillText("cestmalte.eu/explore", W - P, h - 40);
    return cv;
  }

  // ==== the window =================================================================================================================
  const APPS = [["WhatsApp", (t, u) => `https://wa.me/?text=${encodeURIComponent(t + "\n" + u)}`], ["Telegram", (t, u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`],
    ["X", (t, u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`], ["Email", (t, u) => `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(u)}`]];
  let dlg = null, turn = 0;
  // o: what picture() needs, plus url and text (the line that goes with the link)
  function open(o) {
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "share-box"; dlg.className = "x2-dialog"; dlg.setAttribute("aria-label", "Share"); document.body.append(dlg); }
    const me = ++turn, name = `travel-atlas-${slug(o.t)}.png`, text = o.text || o.t;
    const native = !!navigator.share && touch(), files = native && !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });
    const copyPic = !touch() && !!navigator.clipboard?.write && !!window.ClipboardItem;
    const b = (act, label, main, off) => `<button type="button" class="btn${main ? " primary" : ""}" data-do="${act}"${off ? " disabled" : ""}>${label}</button>`;
    dlg.innerHTML = `<button type="button" class="card-close" data-do="close" aria-label="Close">×</button><h2>Share</h2>
      <div class="sh-pic" role="status"><span>Making the picture…</span></div>
      <div class="sh-btns">${files ? b("pic", "Share picture", 1, 1) : ""}${native ? b("link", "Share link", !files) : ""}${b("copy", "Copy link", !native)}${copyPic ? b("copypic", "Copy picture", 0, 1) : ""}${b("save", "Save picture", 0, 1)}</div>
      ${native ? "" : `<p class="sh-apps">${APPS.map(([n, f]) => `<a href="${esc(f(text, o.url))}" target="_blank" rel="noopener">${n}</a>`).join("")}</p>`}
      <p class="sh-msg small" role="status"></p>`;
    const msg = t => { dlg.querySelector(".sh-msg").textContent = t; }; let blob = null, src = null;
    const drop = () => { if (src) URL.revokeObjectURL(src); src = null; };
    picture(o).then(cv => new Promise(r => cv.toBlob(r, "image/png"))).then(p => {
      if (me !== turn || !dlg.open) return;
      blob = p; src = URL.createObjectURL(p);
      const im = new Image(); im.alt = `Picture: ${o.t}`; im.src = src; dlg.querySelector(".sh-pic").replaceChildren(im);
      dlg.querySelectorAll("[disabled]").forEach(x => { x.disabled = false; });
    }).catch(e => { console.warn("picture", e); if (me === turn) { dlg.querySelector(".sh-pic").remove(); dlg.querySelectorAll("[disabled]").forEach(x => x.remove()); msg("The picture didn’t work this time, the link does."); } });
    dlg.onclose = () => { if (me === turn) turn++; drop(); };
    dlg.onclick = async ev => {
      const a = ev.target.closest("[data-do]")?.dataset.do; if (!a) return;
      if (a === "close") dlg.close();
      const send = async d => { try { await navigator.share(d); dlg.close(); } catch (e) { if (e.name !== "AbortError") msg("Sharing didn’t work. Try “Copy link”."); } };
      if (a === "pic") send({ files: [new File([blob], name, { type: "image/png" })], text: `${text}\n${o.url}` });
      if (a === "link") send({ title: text, text, url: o.url });
      if (a === "copy") try { await navigator.clipboard.writeText(o.url); msg("Link copied."); } catch { prompt("Copy this link:", o.url); }
      if (a === "copypic") try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); msg("Picture copied."); } catch { msg("This browser can’t copy pictures. Use “Save picture”."); }
      if (a === "save") { const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); }
    };
    if (!dlg.open) dlg.showModal();
  }

  // ==== what can be shared ===========================================================================================================
  function fact(id) {
    const s = SURPRISE.find(id); if (!s) return view();
    open({ t: s.t, sub: s.sub, d: s.d, url: factUrl(id), text: `${s.t} (${s.sub})` });
  }
  const nameOf = m => (m.id.startsWith("visa-p") ? "Visa" : FAMILIES.shortName(m.id));
  // the map as it is, or the country that is open on it
  function view() {
    const m = APP.state.mode, { selected: c, part: p } = APP.state; APP.writeHash();
    if (window.SURPRISE?.current) return fact(slug(SURPRISE.current.t));
    const near = document.querySelector(".hstory:not([hidden]) [data-fact]"); if (near) return fact(near.dataset.fact);
    if (c || p) return country(c, p);
    const url = HOME() + location.hash, title = plain(m.title || nameOf(m)), n = nameOf(m), one = title.toLowerCase().includes(n.toLowerCase());
    const key = m.noRows ? [] : m.legend.filter(l => l.color && l.color !== "transparent" && (m.keepEmpty || l.keep || Object.values(COUNTRIES).some(q => m.classify(q) === l.key))).slice(0, 12).map(l => [l.color, plain(l.label)]);
    open({ view: true, t: one ? title : n, sub: one ? "" : title, key, url, text: `${one ? title : `${n}: ${title}`} · Travel Atlas` });
  }
  function country(id, p) {
    const m = APP.state.mode, c = COUNTRIES[id || (p && window.TERR?.ownerOf(p))], own = p && window.TERR?.has(p) && TERR.ownerOf(p) !== p; if (!c) return;
    const n = own ? TERR.nameOf(p) : c.name, q = new URLSearchParams({ mode: m.id }); if (m.monthly) q.set("m", MONTH + 1); if (id) q.set("c", id); if (own) q.set("p", p); m.hash?.(q);
    let v = ""; if (!own) try { v = plain(m.value(c)); } catch { /* a map without figures for countries */ }
    // the country has to be in the picture, also after the map was moved away from it
    const big = d3.greatest(APP.shapes.filter(d => (own ? d.properties.part === p : d.properties.id === c.id)), d => d3.geoArea(d)), at = big && d3.geoCentroid(big);
    const q0 = at && APP.project(at), r = $("#map").getBoundingClientRect();
    if (at && !(q0 && q0[0] > 0 && q0[1] > 0 && q0[0] < r.width && q0[1] < r.height)) APP.zoomTo(c.id, own ? p : undefined);
    open({ at, t: n, sub: plain(m.title || nameOf(m)), d: v, flag: !own && c.iso2 ? `flags/${c.iso2.toLowerCase()}.svg` : null, url: `${HOME()}#${q}`, text: `${n} on Travel Atlas` });
  }
  document.addEventListener("click", ev => {
    const f = ev.target.closest?.("[data-fact]"); if (f) return fact(f.dataset.fact);
    if (ev.target.closest?.("[data-share-view]")) view();
  });
  return { open, fact, view, country, button, slug, ICON, snap, picture };
})();
