/* v0.16: the Landscape map. js/terrain.js draws the ground (paper sheets, one per step in height); this file draws what lies on it:
   borders and rivers, the great routes as a sewn thread, the landmarks (js/landglyphs.js) and the names. A tap on a route or a
   landmark opens a strip with a cut through the ground, in the same paper and colours as the map.
   Data: data/landscape.json (scripts/build_landscape.js), data/physical.topo.json (rivers), both loaded when the map is first opened. */
window.LANDSCAPE = (() => {
  const esc = s => Card.esc(s), RAD = Math.PI / 180, SERIF = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, small = () => matchMedia("(max-width: 760px)").matches, night = () => document.documentElement.dataset.theme === "dark";
  // climates, in the order of scripts/build_landscape.py (one digit per point in the cuts)
  const LIFE = [["Rainforest", "#1f6b52"], ["Savanna", "#a9a23c"], ["Hot desert", "#eda75c"], ["Cold desert", "#dcb98a"], ["Steppe", "#cfb35f"], ["Mediterranean", "#9c9a48"], ["Mild and green", "#6fa055"], ["Cold winters, warm summers", "#4f8a5f"], ["Northern forest", "#2f6b68"], ["Tundra and high mountains", "#a3ab97"], ["Ice", "#e3eff2"]];
  const SHORT = ["Rainforest", "Savanna", "Hot desert", "Cold desert", "Steppe", "Mediterranean", "Temperate", "Continental", "Taiga", "Tundra", "Ice"];
  const SEAS = ["#8bc1b9", "#5fadb0", "#3c8e9c", "#2a748a", "#1e5e79", "#164c69", "#103b58", "#0b2a44", "#0b2a44"];
  const opt = Object.assign({ marks: true, routes: true, borders: true, seen: true }, (() => { try { return JSON.parse(localStorage.getItem("atlas.land")); } catch { return null; } })());
  let D = null, rivers = null, borders = null, loading = null, pick = null, prog = 1, cursor = null, on = false, paused = false, W = 0, H = 0, want = 0, hits = [], line = [];

  // ---- colours of the sheets (the same sums as in js/terrain.js) ------------------------------------------------------------------
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = c => { if (night()) { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; c = mix([l, l, l], c, .82); c = [c[0] ** 1.55 * .74, c[1] ** 1.45 * .77, c[2] ** 1.32 * .84]; } return `rgb(${c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)).join()})`; };
  function sheet(n, life) {   // n = step (-9 ... 8)
    if (n < 0) return css(hex(SEAS[Math.min(8, -n - 1)]));
    const l = life === 10 ? [.957, .969, .965] : hex(LIFE[life][1]);
    return css(life === 10 ? mix([.8, .89, .93], [1, 1, 1], Math.min(1, n / 7)) : mix(l.map(v => v * (.93 + .05 * (n % 2))), [1, .955, .885], (Math.min(1, n / 8)) ** .8 * .86));
  }

  // ---- data ---------------------------------------------------------------------------------------------------------------------------
  function load() {
    return loading ||= Promise.all([fetch("data/landscape.json").then(r => r.json()), fetch("data/physical.topo.json").then(r => r.json()), fetch("data/world.topo.json").then(r => r.json())]).then(([d, ph, w]) => {
      const pairs = a => d3.range(a.length / 2).map(i => [a[i * 2], a[i * 2 + 1]]);
      d.names = d.names.map(([n, k, r, h, p]) => ({ n, k, r, h, pts: pairs(p) }));
      d.routes.forEach(r => { r.pts = pairs(r.pts); r.geo = { type: "LineString", coordinates: r.pts }; r.l = [...r.l].map(c => parseInt(c, 16)); r.top = d3.maxIndex(r.e); r.kind = "route"; });
      d.marks.forEach(m => { m.kind = "mark"; if (m.cut) m.cut.l = [...m.cut.l].map(c => parseInt(c, 16)); });
      rivers = topojson.feature(ph, ph.objects.rivers).features;
      const seen = new Map();   // the longest piece of a river carries its name
      for (const f of rivers) { const n = f.properties.n, len = d3.geoLength(f); if (n && !(seen.get(n)?.len > len)) seen.set(n, { len, f }); }
      for (const [n, { len, f }] of seen) { const l = f.geometry.type === "LineString" ? f.geometry.coordinates : d3.greatest(f.geometry.coordinates, c => c.length); if (len > .05) d.names.push({ n, k: "r", r: len > .35 ? 2 : len > .18 ? 3 : 4, h: 1, pts: d3.range(9).map(i => l[Math.round((.3 + .4 * i / 8) * (l.length - 1))]) }); }
      d.names.forEach(q => { if (q.pts[0][0] > q.pts[8][0]) q.pts.reverse(); });
      borders = topojson.mesh(w, w.objects.world2, (p, q) => p !== q && p.properties.id !== q.properties.id);
      return D = d;
    }).catch(e => { loading = null; throw e; });
  }
  // height of any place, read from the picture of heights (only for the info box)
  let hp = null;
  const HW = 2048, HH = 1024;
  function readHeights() { if (hp) return; hp = []; const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = HW; c.height = HH; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, HW, HH); const d = g.getImageData(0, 0, HW, HH).data; hp = new Uint8Array(HW * HH); for (let i = 0; i < hp.length; i++) hp[i] = d[i * 4]; }; im.src = "data/land/height4k.webp"; }
  function heightAt(ll) { if (!hp?.length || !ll) return null; const v = hp[Math.min(HH - 1, Math.floor((90 - ll[1]) / 180 * HH)) * HW + ((Math.floor((ll[0] + 180) / 360 * HW) % HW) + HW) % HW]; return TERRAIN.metres((v - 128) / 14); }
  const round = m => { const a = Math.abs(m), s = a < 100 ? 10 : a < 1000 ? 50 : 100; return (Math.round(a / s) * s).toLocaleString("en-US"); };

  // ---- the picture above the ground -------------------------------------------------------------------------------------------------------
  const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.id = "land-ink"; cv.hidden = true; cv.setAttribute("aria-hidden", "true");
  document.getElementById("map").after(cv);
  let proj = null, key = "", flat = new Map(), unit = 1;
  function useProjection() {
    proj = APP.projection; unit = proj.scale() * RAD;
    const k = APP.globe ? "globe" : [proj.scale().toFixed(3), proj.translate(), APP.projectionKind].join();
    if (k !== key) { key = k; flat.clear(); for (const q of D.names) q.p = q.w = null; }
  }
  // flat map: every line is made once in map units and then only moved and scaled; the globe draws them anew
  function shape(k, geo) { if (!APP.globe && flat.has(k)) return flat.get(k); const P = new Path2D(); d3.geoPath(proj, P)(geo); if (!APP.globe) flat.set(k, P); return P; }
  const front = (ll, lim = 1.35) => { if (!APP.globe) return true; const r = proj.rotate(); return d3.geoDistance(ll, [-r[0], -r[1]]) < lim; };
  // places on the screen: on the flat map also on the copies of the world left and right
  function spots(ll) {
    if (APP.globe) return front(ll) ? [proj(ll)] : [];
    const v = APP.view, p = proj(ll), out = [];
    for (const i of [-1, 0, 1]) { const x = (p[0] + i * v.worldW) * v.k + v.x, y = p[1] * v.k + v.y; if (x > -80 && x < W + 80 && y > -80 && y < H + 80) out.push([x, y]); }
    return out;
  }
  const lettersOf = new Map();
  function measure(font, t) { const k = font + t; let m = lettersOf.get(k); if (!m) { g.font = font; m = [...t].map(c => g.measureText(c).width); m.sum = d3.sum(m); lettersOf.set(k, m); } return m; }

  function ink(moving) {
    const dpr = Math.min(APP.phone ? 2 : 3, devicePixelRatio || 1), v = APP.view, k = v.k, globe = APP.globe, dark = night(), scale = globe ? APP.k * 2.2 : unit * k / 3.6;   // scale 1 = the whole world on a computer screen
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round";
    const copies = v.worldW ? [-1, 0, 1].filter(i => { const a = v.x + (proj([-180, 0])[0] + i * v.worldW) * k; return a < W && a + v.worldW * k > 0; }) : [0], px = 1 / k;
    const R = opt.routes ? D.routes : pick?.kind === "route" ? [pick] : [];
    for (const i of copies) {
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (v.x + i * v.worldW * k), dpr * v.y);
      // rivers: a cut in the paper, dark on the side of the light
      g.lineCap = "round";
      for (const rank of [2, 3, 4]) {
        if (rank === 4 && scale < 1.6) continue;
        const P = globe ? new Path2D() : flat.get("rv" + rank) || new Path2D();
        if (globe || !flat.has("rv" + rank)) { const dr = d3.geoPath(proj, P); rivers.filter(f => Math.min(4, Math.max(2, f.properties.scalerank)) === rank).forEach(f => dr(f)); if (!globe) flat.set("rv" + rank, P); }
        const w = ({ 2: 1.5, 3: 1.1, 4: .8 })[rank] * Math.min(2, .72 + scale * .16) * px;
        g.strokeStyle = dark ? "rgba(4,10,16,.55)" : "rgba(24,62,74,.5)"; g.lineWidth = w + .9 * px; g.stroke(P);
        g.strokeStyle = dark ? "#3f7f93" : "#8fd0d6"; g.lineWidth = w; g.stroke(P);
      }
      if (opt.borders) { g.strokeStyle = dark ? "rgba(255,244,222,.30)" : "rgba(50,32,22,.36)"; g.lineWidth = Math.min(1.1, .55 + scale * .07) * px; g.setLineDash([.1 * px, 2.6 * px]); g.lineWidth *= 1.5; g.stroke(shape("borders", borders)); g.setLineDash([]); }
      for (const r of R) if (r !== pick) thread(shape("r" + r.id, r.geo), px, pick?.kind === "route" ? .3 : .85, false, r.sea);
      if (pick?.kind === "route") {
        const n = Math.max(2, Math.ceil(prog * pick.pts.length));
        thread(prog < 1 || globe ? shape("p" + n, { type: "LineString", coordinates: pick.pts.slice(0, n) }) : shape("r" + pick.id, pick.geo), px, 1, true, pick.sea);
        if (prog < 1) flat.delete("p" + n);
      }
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const full = [], free = (x, y, w, h) => !full.some(b => Math.abs(b[0] - x) < b[2] + w && Math.abs(b[1] - y) < b[3] + h);
    hits = [];
    if (pick) stops(full, free, dark);
    if (opt.marks || pick?.kind === "mark") marks(full, free, scale, dpr, dark);
    names(full, free, scale, dark, k, copies, v);
    if (cursor) for (const [x, y] of spots(cursor)) { g.fillStyle = "#fffdf6"; g.strokeStyle = "#a22720"; g.lineWidth = 3; g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.shadowBlur = 0; g.stroke(); }
  }
  // a thread sewn into the paper: shadow, stitches, and a light on top of each stitch
  function thread(P, px, alpha, strong, sea) {
    const w = (strong ? 3.2 : 1.7) * px, dash = strong ? [8 * px, 5.500 * px] : [4.500 * px, 4 * px];
    g.globalAlpha = alpha; g.setLineDash(dash);
    g.save(); g.translate(.7 * px, 1.3 * px); g.strokeStyle = "rgba(25,12,8,.42)"; g.lineWidth = w; g.stroke(P); g.restore();
    if (strong) { g.strokeStyle = "#fffaf0"; g.lineWidth = w + 2.2 * px; g.stroke(P); }
    g.strokeStyle = night() ? "#ff7b66" : sea ? "#ffe9d8" : "#b3261c"; if (strong && sea) g.strokeStyle = "#b3261c"; g.lineWidth = w; g.stroke(P);
    if (strong) { g.strokeStyle = "rgba(255,225,210,.5)"; g.lineWidth = w * .28; g.stroke(P); }
    g.setLineDash([]); g.globalAlpha = 1;
  }
  function pill(t, x, y, dark, bold) {
    g.font = `${bold ? 650 : 550} 11.5px ${SANS}`; g.textAlign = "left"; g.textBaseline = "middle";
    const w = g.measureText(t).width + 12; g.fillStyle = dark ? "rgba(30,26,23,.92)" : "rgba(255,253,246,.94)"; g.shadowColor = "rgba(25,18,12,.35)"; g.shadowBlur = 3; g.shadowOffsetY = 1;
    g.beginPath(); g.roundRect ? g.roundRect(x, y - 9, w, 18, 5) : g.rect(x, y - 9, w, 18); g.fill(); g.shadowColor = "transparent"; g.shadowBlur = g.shadowOffsetY = 0; g.fillStyle = dark ? "#fbf1e0" : "#2a1d16"; g.fillText(t, x + 6, y + .5); return w;
  }
  function stops(full, free, dark) {
    if (pick.kind !== "route") return;
    const done = prog * pick.pts.length, order = pick.stops.map((s, i) => [s, i]).sort((a, b) => (b[1] === 0 || b[1] === pick.stops.length - 1 ? 1 : 0) - (a[1] === 0 || a[1] === pick.stops.length - 1 ? 1 : 0));
    for (const [, at] of pick.stops) if (at <= done) for (const [x, y] of spots(pick.pts[at])) full.push([x, y, 5, 5]);
    for (const [[t, at]] of order) {
      if (at > done) continue;
      for (const [x, y] of spots(pick.pts[at])) {
        g.fillStyle = "#fffdf6"; g.strokeStyle = "#8f1d15"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.stroke();
        g.font = `550 11.5px ${SANS}`; const w = g.measureText(t).width + 12;
        for (const [dx, dy] of [[9, 0], [-9 - w, 0], [-w / 2, -17], [-w / 2, 17]]) if (free(x + dx + w / 2, y + dy, w / 2, 9)) { pill(t, x + dx, y + dy, dark); full.push([x + dx + w / 2, y + dy, w / 2 + 2, 10]); break; }
      }
    }
  }
  function marks(full, free, scale, dpr, dark) {
    const list = pick?.kind === "mark" ? [pick, ...D.marks.filter(m => m !== pick)] : D.marks, texts = [];
    for (const m of list) {
      const me = m === pick; if (!me && (!opt.marks || m.r > (scale < 1.5 ? 1 : scale < 3.6 ? 2 : 3))) continue;
      const s = me ? 46 : Math.round((m.r === 1 ? 29 : 26) * Math.min(1.25, .92 + scale * .035)), sp = LANDGLYPHS.sprite(m.k, s, dpr, dark);
      for (const [x, y] of spots(m.ll)) {
        const cy = y - s * .36; if (!me && !free(x, cy, s * .42, s * .42)) continue;
        g.globalAlpha = pick && !me ? (pick.kind === "route" ? .55 : .8) : 1;
        g.drawImage(sp, x - s / 2 - sp.pad, cy - s / 2 - sp.pad, s + sp.pad * 2, s + sp.pad * 2); if (seen(m.id)) tickMark(x + s * .4, cy - s * .32); g.globalAlpha = 1;
        full.push([x, cy, s * .46, s * .46]); hits.push({ x, y: cy, r: Math.max(16, s * .55), m }); texts.push([m, x, cy + s * .5 + 7, me]);
      }
    }
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const [m, x, y, me] of texts) {
      if (me) { g.font = `650 11.5px ${SANS}`; const w = g.measureText(m.n).width + 12; pill(m.n, x - w / 2, y + 3, dark, true); full.push([x, y + 3, w / 2, 10]); continue; }
      if (pick?.kind === "route") continue;
      const f = `600 ${m.r === 1 ? 11 : 10.5}px ${SANS}`, w = measure(f, m.n).sum; if (!free(x, y, w / 2, 6)) continue;
      full.push([x, y, w / 2 + 3, 7]); g.font = f; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = dark ? "rgba(18,16,14,.75)" : "rgba(255,251,240,.82)"; g.strokeText(m.n, x, y); g.fillStyle = dark ? "#fbf1e0" : "#2a1d16"; g.fillText(m.n, x, y);
    }
  }
  // names follow the shape of what they name. Water: white italics; mountains: spaced capitals; deserts and plains: brown italics
  const STYLE = {
    o: { f: "italic 400", s: [15, 34], col: ["rgba(255,255,255,.62)", "rgba(190,220,235,.42)"], fill: .92, caps: true, gap: 1.3 },
    s: { f: "italic 400", s: [11.5, 20], col: ["rgba(255,255,255,.86)", "rgba(190,220,235,.65)"], fill: .7, gap: .28, sh: true },
    r: { f: "italic 400", s: [11, 12.5], col: ["#0f4d5c", "#a5dbe6"], halo: ["rgba(240,250,245,.6)", "rgba(10,20,26,.7)"], fill: .5, gap: .06 },
    m: { f: "600", s: [9.5, 15], col: ["#2d1b13", "#fff1da"], halo: ["rgba(255,248,235,.62)", "rgba(16,12,10,.6)"], fill: .86, caps: true, gap: .9 },
    d: { f: "italic 400", s: [12, 24], col: ["#5c2a0c", "#ffd9a6"], halo: ["rgba(255,236,205,.5)", "rgba(16,12,10,.5)"], fill: .8, gap: .8 },
    p: { f: "italic 400", s: [11, 19], col: ["#33301c", "#e9e2c8"], halo: ["rgba(255,250,232,.42)", "rgba(16,12,10,.5)"], fill: .72, gap: .4 },
    g: { f: "400", s: [12, 24], col: ["rgba(45,30,20,.72)", "rgba(250,240,220,.6)"], halo: ["rgba(255,250,232,.35)", "rgba(16,12,10,.4)"], fill: .8, caps: true, gap: 1.1 },
  };
  function names(full, free, scale, dark, k, copies, v) {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; const nt = dark ? 1 : 0;
    const fade = pick?.kind === "route" ? .55 : 1;
    for (const q of D.names) {
      const S = STYLE[q.k];
      if (q.r + (q.k === "r" ? .5 : 0) > (scale < 1.6 ? 2 : scale < 3 ? 3 : 4.5)) continue;
      if (APP.globe && !(front(q.pts[4], 1.15) && front(q.pts[0], 1.35) && front(q.pts[8], 1.35))) continue;
      const base = !APP.globe && q.p || (q.p = q.pts.map(p => proj(p))); if (base.some(p => !p)) continue;
      for (const i of copies) {
        const P = APP.globe ? base : base.map(p => [(p[0] + i * v.worldW) * k + v.x, p[1] * k + v.y]);
        if (P[4][0] < -200 || P[4][0] > W + 200 || P[4][1] < -60 || P[4][1] > H + 60) continue;
        const at = [0]; for (let j = 1; j < 9; j++) at.push(at[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
        const len = at[8], t = S.caps ? q.n.toUpperCase() : q.n, m20 = measure(`${S.f} 20px ${SERIF}`, t), tall = q.k === "r" ? 99 : Math.max(8, q.h * unit * k * .62);
        const need = m20.sum / 20; let size = Math.min(S.s[1], tall, len * S.fill / need / (S.caps ? 1.25 : 1.05));
        if (size < S.s[0]) { if (len * 1.12 < need * S.s[0] || tall < S.s[0] * .55) continue; size = S.s[0]; }
        size = Math.round(size * 2) / 2;
        const n = m20.length, gap = Math.min(size * S.gap, Math.max(0, (len * S.fill - need * size) / Math.max(1, n - 1))), w = need * size + gap * (n - 1);
        // the letters along the line
        let s = len / 2 - w / 2; const L = [...t].map((c, j) => { const cw = m20[j] / 20 * size, p = place(P, at, s + cw / 2); s += cw + gap; return [c, p]; });
        const probe = L.filter((_, j) => j % 2 === 0 || j === n - 1); if (probe.some(([, p]) => !free(p[0], p[1], size * .5, size * .5))) continue;
        probe.forEach(([, p]) => full.push([p[0], p[1], size * .62, size * .62]));
        g.font = `${S.f} ${size}px ${SERIF}`; g.fillStyle = TERRAIN.failed && !nt && "os".includes(q.k) ? "#4d7186" : S.col[nt]; g.globalAlpha = fade;
        if (S.halo) { g.strokeStyle = S.halo[nt]; g.lineWidth = Math.max(2.4, size * .2); }
        const straight = Math.abs(L[0][1][2] - L[n - 1][1][2]) < .02 && gap < .6;
        if (straight) { const p = place(P, at, len / 2); g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); if (S.halo) g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); continue; }
        const T = g.getTransform();
        for (const pass of S.halo ? [0, 1] : [1]) for (const [c, p] of L) { if (c === " ") continue; g.translate(p[0], p[1]); g.rotate(p[2]); pass ? g.fillText(c, 0, 0) : g.strokeText(c, 0, 0); g.setTransform(T); }
      }
    }
    g.globalAlpha = 1;
    // close up: countries, quietly, so you know where you are
    const pl = scale > 3.2 && window.NAMES?.on && NAMES.places;
    if (pl) for (const [id, [x, y, w]] of Object.entries(pl.labels)) {
      const c = COUNTRIES[id]; if (!c || w * unit * k / 57 < 46) continue; const t = (NAMES.short(id) || c.name).toUpperCase(), f = `600 10px ${SANS}`, tw = measure(f, t).sum + t.length * 1.2;
      for (const [X, Y] of spots([x, y])) { if (!free(X, Y, tw / 2, 7)) continue; full.push([X, Y, tw / 2, 8]); g.font = f; if ("letterSpacing" in g) g.letterSpacing = "1.2px"; g.lineWidth = 3; g.strokeStyle = dark ? "rgba(18,16,14,.6)" : "rgba(255,251,240,.7)"; g.fillStyle = dark ? "rgba(255,245,225,.7)" : "rgba(42,29,22,.72)"; g.strokeText(t, X, Y); g.fillText(t, X, Y); if ("letterSpacing" in g) g.letterSpacing = "0px"; }
    }
  }
  function place(P, at, s) {   // point and direction at distance s along the line (it may run on a little past the ends)
    let i = 1; while (i < 8 && at[i] < s) i++;
    const a = P[i - 1], b = P[i], l = at[i] - at[i - 1] || 1, t = (s - at[i - 1]) / l, pa = P[Math.max(0, i - 2)], pb = P[Math.min(8, i + 1)], d1 = Math.atan2(b[1] - pa[1], b[0] - pa[0]); let d2 = Math.atan2(pb[1] - a[1], pb[0] - a[0]); const u = Math.max(0, Math.min(1, t));
    if (d2 - d1 > Math.PI) d2 -= 2 * Math.PI; if (d1 - d2 > Math.PI) d2 += 2 * Math.PI;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, d1 + (d2 - d1) * u];
  }

  // ---- been there: landmarks and routes ticked by the visitor. They live in the profile (field "seen"), so Malte's and Bianka's maps keep their own
  // Switched off in Settings, the button and the ticks are gone, but what was ticked is kept.
  const seen = id => opt.seen && !!window.PROFILE?.data.seen?.includes(id);
  function toggleSeen(id) { const d = PROFILE.data, l = d.seen || []; d.seen = l.includes(id) ? l.filter(x => x !== id) : [...l, id]; PROFILE.save(); }
  const TICK = "M5 12.5l4.5 4.5L19 7.5", icon = (d, n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const seenButton = id => { if (!opt.seen) return ""; const y = seen(id); return `<button type="button" class="lc-seen${y ? " on" : ""}" data-lc="seen" aria-pressed="${y}" title="${y ? "Been there. Tap to undo" : "Mark as visited"}">${icon(y ? TICK : "M12 5.5v13M5.5 12h13", 17)}Visited</button>`; };
  function tickMark(x, y) {   // the small tick on the picture of a visited landmark
    g.fillStyle = "#a22720"; g.strokeStyle = "#fffdf6"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 1.7; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(x - 2.8, y + .2); g.lineTo(x - .8, y + 2.2); g.lineTo(x + 2.9, y - 2); g.stroke();
  }

  // ---- when to draw ---------------------------------------------------------------------------------------------------------------------------
  function frame() { if (on && !paused && !want) want = requestAnimationFrame(tick); }
  function tick() {
    want = 0; if (!on || paused) return;
    const h = cv.parentNode; W = h.clientWidth; H = h.clientHeight; if (!W || !H) return;
    const ok = TERRAIN.draw(W, H); TERRAIN.cv.hidden = !ok; ground(ok);
    if (D) { useProjection(); ink(); }
  }
  const ground = v => { document.body.classList.toggle("terrain-on", v); document.getElementById("world")?.classList.toggle("ground", v); };
  let rising = 0;
  function rise() {   // the sheets are laid down one after the other, from the shore to the highest peaks
    cancelAnimationFrame(rising); if (calm) { TERRAIN.rise = 1; return frame(); }
    const t0 = performance.now(); TERRAIN.rise = .001;
    const go = t => { const u = Math.min(1, (t - t0) / 1500); TERRAIN.rise = d3.easeQuadInOut(u) + .001; frame(); if (u < 1 && on) rising = requestAnimationFrame(go); else { TERRAIN.rise = 1; frame(); } };
    rising = requestAnimationFrame(go);
  }
  let shown = false;
  async function show(v) {
    if (v === on) return; on = v; cv.hidden = !v;
    if (!v) { TERRAIN.cv.hidden = true; ground(false); close(false); shown = false; return; }
    readHeights();
    const [ok] = await Promise.all([TERRAIN.load(), load().catch(() => null)]);
    if (!on) return; if (ok && !shown) { shown = true; if (!paused) rise(); } frame(); fromHash();
  }
  // while the globe unrolls into the flat map the plain land shows; then the sheets are laid down again
  function pause() { if (!on) return; paused = true; cv.hidden = TERRAIN.cv.hidden = true; ground(false); }
  function redrawn() { if (paused && on) { paused = false; cv.hidden = false; rise(); } frame(); }
  document.addEventListener("atlas:terrain", frame);
  new MutationObserver(() => { frame(); if (pick) cutPicture(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ---- what is under the pointer ---------------------------------------------------------------------------------------------------------------
  function under(e) {
    const b = document.getElementById("map").getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, touch = matchMedia("(pointer: coarse)").matches;
    let best = null; for (const h of hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < h.r + (touch ? 6 : 0) && (!best || d < best.d)) best = { d, o: h.m }; }
    if (best) return best.o; if (!D || !opt.routes && pick?.kind !== "route") return null;
    const lim = touch ? 16 : 8, v = APP.view;
    for (const r of D.routes) {
      let last = null;
      for (let i = 0; i < r.pts.length; i += 3) {
        const p = front(r.pts[i]) ? proj(r.pts[i]) : null; let q = null;
        if (p) { q = [p[0] * v.k + v.x, p[1] * v.k + v.y]; if (v.worldW) { const s = v.worldW * v.k; q[0] += Math.round((x - q[0]) / s) * s; } }
        if (q && last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 300) { const dx = q[0] - last[0], dy = q[1] - last[1], t = Math.max(0, Math.min(1, ((x - last[0]) * dx + (y - last[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - last[0] - t * dx, y - last[1] - t * dy); if (d < lim && (!best || d < best.d)) best = { d, o: r }; }
        last = q;
      }
    }
    return best?.o || null;
  }
  let pointer = null;
  const mapEl = document.getElementById("map");
  mapEl.addEventListener("mousemove", e => { pointer = e; if (on) mapEl.classList.toggle("on-mark", !!under(e)); }, true);
  function hover(ll, c, part) {
    const o = pointer && under(pointer);
    if (o) return `<strong>${esc(o.n)}</strong><br><span class="tt-value">${o.kind === "route" ? esc(`${o.how} · ${o.len}`) : o.h != null ? `${o.h.toLocaleString("en-US").replace("-", "−")} m` : "Landmark"}${seen(o.id) ? " · Visited" : ""}</span>`;
    const h = heightAt(ll), ice = part === "GRL" || ll?.[1] < -62;
    if (c) return `<strong>${esc(c.name)}</strong>${part ? ` <span class="tt-value">(${esc(TERR.nameOf(part))})</span>` : ""}<br><span class="tt-value">${h == null || ice ? esc((!part && c.subregion) || "Height unknown") : h < 0 ? "At sea level" : `about ${round(h)} m above the sea`}</span>`;
    return h != null && h < -30 && ll ? `<strong>Sea</strong><br><span class="tt-value">about ${round(h)} m deep</span>` : null;
  }
  function click(ll, e) { const o = under(e); if (o) { document.getElementById("tooltip").hidden = true; open(o); return true; } if (pick) close(); return false; }

  // ---- the strip with the cut through the ground --------------------------------------------------------------------------------------------------
  const card = document.createElement("section"); card.id = "land-card"; card.hidden = true; card.setAttribute("aria-label", "Route or landmark");
  document.getElementById("map").parentNode.append(card);
  const visaMode = () => APP.modeById("visa-p0");
  function chips(ids, withVisa) {
    const v = withVisa && visaMode();
    return `<div class="lc-chips">${ids.filter(id => COUNTRIES[id]).map(id => { const c = COUNTRIES[id], k = v ? v.classify(c) : null, l = k != null && v.legend.find(q => q.key === k)?.label; return `<button type="button" data-lc="${id}" title="${esc(l || c.name)}"><span>${window.PROFILE?.flagOf(id) || ""}</span>${esc(c.name)}${l && k !== "home" ? `<i style="background:${APP.colorOf(v, c)}"></i>` : ""}</button>`; }).join("")}</div>`;
  }
  function open(o, { fly = true, write = true } = {}) {
    if (!D) return; if (APP.state.selected || APP.state.part) APP.select(null);
    APP.stopSpin(); pick = o; cursor = null; const route = o.kind === "route", prof = route ? o.e : o.cut?.e, need = route && visaMode() ? o.c.filter(id => COUNTRIES[id]).length : 0;
    document.body.classList.add("land-open"); card.hidden = false;
    const hi = route ? o.e[o.top] : null;
    card.className = route ? "route" : prof ? "mark" : "mark plain";
    card.innerHTML = `<button type="button" class="card-close" data-lc="close" aria-label="Close">×</button>
      <header>${route ? `<i class="lc-thread" aria-hidden="true"></i>` : `<i class="lc-pic">${LANDGLYPHS.svg(o.k)}</i>`}<div><h2>${esc(o.n)}</h2><p>${esc(route ? o.sub : o.h != null ? `${o.h.toLocaleString("en-US").replace("-", "−")} m ${o.h < 0 ? "below" : "above"} the sea`.replace("−", "") : "")}</p></div>${seenButton(o.id)}</header>
      ${prof ? `<figure><img alt="" draggable="false"><div class="lc-cursor" hidden><b></b></div><figcaption></figcaption></figure>` : ""}
      <div class="lc-text"><p>${esc(o.t)}</p>${route ? `<dl><div><dt>Length</dt><dd>${esc(o.len)}</dd></div><div><dt>How</dt><dd>${esc(o.how)}</dd></div>${o.sea ? "" : `<div><dt>Highest point</dt><dd>about ${round(hi)} m</dd></div>`}<div><dt>Countries</dt><dd>${need}</dd></div></dl>` : ""}</div>
      ${o.c.length ? `<div class="lc-where">${route ? `<h3>Along the way${visaMode() ? ", with your visa colours" : ""}</h3>` : ""}${chips(o.c, route)}</div>` : ""}
      ${route ? "" : `<p class="lc-links"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.h != null && o.h < -1000 || o.k === "deep" ? o.ll[1] + "," + o.ll[0] : o.n)}" target="_blank" rel="noopener">Open in Google Maps</a><button type="button" data-lc="next">Next landmark</button></p>`}`;
    cutPicture();
    if (write) APP.writeHash();
    if (fly) goTo(o);
    if (route && !calm && fly) { const t0 = performance.now(); prog = 0; const sew = t => { if (pick !== o) return; prog = Math.min(1, Math.max(0, (t - t0 - 500) / 2400)); cursor = prog < 1 ? o.pts[Math.floor(prog * (o.pts.length - 1))] : null; follow(prog < 1 ? prog : null); frame(); if (prog < 1) requestAnimationFrame(sew); }; requestAnimationFrame(sew); } else prog = 1;
    window.PANEL?.set(false); frame();
  }
  function close(write = true) { if (!pick && card.hidden) return; pick = null; cursor = null; prog = 1; card.hidden = true; document.body.classList.remove("land-open"); if (write && on) APP.writeHash(); frame(); }
  // the whole route, or the surroundings of the landmark, in the part of the map that the strip leaves free
  function goTo(o) {
    const cardH = card.offsetHeight + 24, seen = Math.max(.35, 1 - cardH / H), pts = o.kind === "route" ? o.pts : [o.ll];
    if (APP.globe) { const c = d3.geoCentroid({ type: "MultiPoint", coordinates: pts }), r = d3.max(pts, p => d3.geoDistance(c, p)) || .2; APP.flyTo([c[0], c[1] - 14 * Math.max(.25, Math.min(1, r))], Math.max(1, Math.min(3, .62 / Math.sin(Math.min(1.4, r + .12))))); return; }
    const P = pts.map(p => APP.projection(p)), x = d3.extent(P, p => p[0]), y = d3.extent(P, p => p[1]), left = small() ? 0 : 316, top = small() ? 74 : 70, w = W - left - (small() ? 0 : 70), h = H * seen - top;
    const k = o.kind === "route" ? Math.max(1, Math.min(9, .8 * Math.min(w / (x[1] - x[0] + 1), h / (y[1] - y[0] + 1)))) : Math.max(APP.k, Math.min(9, 5.5 / unit * 3.6));
    const m = [(x[0] + x[1]) / 2 - (left + w / 2 - W / 2) / k, (y[0] + y[1]) / 2 - (top + h / 2 - H / 2) / k], ll = APP.projection.invert(m); if (ll?.every(Number.isFinite)) APP.flyTo(ll, k);
  }

  let geo = null;   // how the cut is laid out: { x0, w, y(m), e, at(i) }
  function cutPicture() {
    // drawn off screen and shown as a picture: a canvas inside the scrolling strip can make the browser drop the ground behind it
    const c = document.createElement("canvas"), pic = card.querySelector("figure img"); if (!pic || !pick) return;
    const route = pick.kind === "route", e = route ? pick.e : pick.cut.e, life = route ? pick.l : pick.cut.l, w = pic.parentNode.clientWidth, h = pic.parentNode.clientHeight, dpr = Math.min(3, devicePixelRatio || 1), n = e.length;
    if (!w || !h) return; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); 
    const x = c.getContext("2d"); x.scale(dpr, dpr);
    const hi = d3.max(e), lo = d3.min(e), span = Math.max(route ? 1200 : 300, hi - lo), top = 30, foot = route ? 20 : 8, m0 = lo < 0 ? lo - span * .06 : Math.max(route ? 0 : lo - span * .35, 0), m1 = Math.max(hi, lo + span), Y = m => top + (m1 - m) / (m1 - m0) * (h - top - foot), X = i => i / (n - 1) * w;
    geo = { w, h, Y, X, n, e }; const ground = i => { const a = Math.floor(i), t = i - a; return e[a] + ((e[a + 1] ?? e[a]) - e[a]) * t; };
    const dark = night(); x.fillStyle = dark ? "#1b2330" : "#e9eff0"; x.fillRect(0, 0, w, h);
    if (lo < 0) { const s = x.createLinearGradient(0, Y(0), 0, h); s.addColorStop(0, dark ? "#2b5564" : "#9fd3cd"); s.addColorStop(1, dark ? "#0f2434" : "#2d7d92"); x.fillStyle = s; x.fillRect(0, Y(0), w, h - Y(0)); }
    // sheet by sheet from the bottom; every sheet has the colour of the climate at that spot and throws a thin shadow on the one below
    const steps = [...TERRAIN.SEA.slice(1, 9).map((m, i) => [-m, -(i + 2)]).reverse(), [0, -1], ...TERRAIN.LAND.slice(1, 9).map((m, i) => [m, i])];   // upper edge, step
    const run = [...steps, [99999, 8]];
    let from = -20000;
    for (const [upper, step] of run) {
      if (upper > m0 && from < hi) for (let q = 0; q < w; q += 1) {
        const gm = ground(q / w * (n - 1)), t = Math.min(gm, upper), b = Math.max(from, m0); if (t <= b) continue;
        x.fillStyle = sheet(step, life[Math.min(n - 1, Math.round(q / w * (n - 1)))]); const y0 = Y(t), y1 = b <= m0 ? h : Y(b); x.fillRect(q, y0, 1.2, y1 - y0 + .4);
        if (gm > upper) { x.fillStyle = dark ? "rgba(0,0,0,.35)" : "rgba(40,24,14,.26)"; x.fillRect(q, y0, 1.2, Math.min(1.4, y1 - y0)); }
      }
      from = upper;
    }
    x.beginPath(); for (let i = 0; i < n; i++) x.lineTo(X(i), Y(e[i])); x.lineJoin = "round"; x.strokeStyle = dark ? "#f3e3c8" : "#38241a"; x.lineWidth = 1.4; x.stroke();
    if (lo < 0) { x.strokeStyle = dark ? "rgba(190,230,240,.6)" : "rgba(255,255,255,.9)"; x.lineWidth = 1; x.beginPath(); x.moveTo(0, Y(0)); x.lineTo(w, Y(0)); x.stroke(); }
    // names: the ends, the highest point, then whatever fits
    x.textBaseline = "middle"; const used = [], ink1 = dark ? "#fbf1e0" : "#2a1d16", mute = dark ? "#b8ab99" : "#6a5a4d", room = (a, b) => !used.some(u => a < u[1] && b > u[0]);
    const flag = (i, t, bold) => { x.font = `${bold ? 650 : 500} 11px ${SANS}`; const tw = x.measureText(t).width, px = X(i), a = Math.max(6, Math.min(w - tw - 6, px - tw / 2)); if (!room(a - 7, a + tw + 7)) return; used.push([a - 7, a + tw + 7]); const y = Y(e[i]); x.strokeStyle = mute; x.globalAlpha = .7; x.lineWidth = .8; x.beginPath(); x.moveTo(px, 18); x.lineTo(px, y - 2); x.stroke(); x.globalAlpha = 1; x.textAlign = "left"; x.fillStyle = ink1; x.fillText(t, a, 10); };
    if (route) {
      const s = pick.stops; flag(s[0][1], s[0][0], true); flag(s[s.length - 1][1], s[s.length - 1][0], true); const high = s.filter(q => /\d m$/.test(q[0])); high.forEach(q => flag(q[1], q[0], true)); if (!high.length && !pick.sea) flag(pick.top, `${round(e[pick.top])} m`, true); s.slice(1, -1).forEach(q => flag(q[1], q[0]));
    } else { const deep = pick.k === "deep", i = deep ? d3.minIndex(e) : /peak|horn|volcano|fire|kili|uluru|mesa|dome|towers/.test(pick.k) && pick.h != null ? d3.minIndex(e, v => Math.abs(v - pick.h)) : (n - 1) / 2; flag(i, pick.n, true); x.font = `600 11px ${SANS}`; x.fillStyle = mute; for (const [i2, t] of [[0, pick.cut.ns ? "North" : "West"], [n - 1, pick.cut.ns ? "South" : "East"]]) { x.textAlign = i2 ? "right" : "left"; if (room(i2 ? w - 50 : 0, i2 ? w : 50)) x.fillText(t, i2 ? w - 8 : 8, 10); } }
    // height marks at the edge
    const tick = d3.ticks(m0, m1, 4).filter(m => Y(m) > top + 6 && Y(m) < h - 6); x.font = `500 10px ${SANS}`; x.textAlign = "right";
    for (const m of tick) { const t = m === 0 ? "sea level" : m.toLocaleString("en-US").replace("-", "−") + " m", y = Y(m); x.lineWidth = 3; x.strokeStyle = dark ? "rgba(20,18,16,.7)" : "rgba(255,252,244,.75)"; x.strokeText(t, w - 6, y); x.fillStyle = ink1; x.fillText(t, w - 6, y); }
    const kmW = route ? pick.km : pick.cut.s * 2, steep = (Y(0) - Y(1000)) / (w / kmW), cap = card.querySelector("figcaption"); cap.textContent = (route ? "" : `${kmW.toLocaleString("en-US")} km from ${pick.cut.ns ? "north to south" : "west to east"}. `) + (steep > 1.5 ? `Heights drawn ${Math.round(steep) > 30 ? Math.round(steep / 10) * 10 : Math.round(steep)} times too steep.` : "Heights to scale.");
    pic.src = c.toDataURL();
  }
  function follow(t) {   // t = 0..1 along the cut
    const m = card.querySelector(".lc-cursor"); if (!m || !geo) return; m.hidden = t == null; if (t == null) return;
    const i = Math.round(t * (geo.n - 1)), x = t * geo.w; m.style.transform = `translateX(${x}px)`; m.style.setProperty("--y", geo.Y(geo.e[i]) + "px"); const b = m.firstChild; b.textContent = `${round(geo.e[i])} m${geo.e[i] < 0 ? " deep" : ""}`; b.classList.toggle("left", x > geo.w - 80);
  }
  card.addEventListener("pointermove", e => {
    const f = e.target.closest("figure"); if (!f || !pick) return; const b = f.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); if (prog < 1) prog = 1; follow(t);
    if (pick.kind === "route") cursor = pick.pts[Math.round(t * (pick.pts.length - 1))]; else { const d = (t * 2 - 1) * pick.cut.s / 111.32; cursor = pick.cut.ns ? [pick.ll[0], pick.ll[1] - d] : [pick.ll[0] + d / Math.cos(pick.ll[1] * RAD), pick.ll[1]]; } frame();
  });
  card.addEventListener("pointerleave", () => { cursor = null; follow(null); frame(); });
  card.addEventListener("click", e => { const b = e.target.closest("[data-lc]"); if (!b) return; const v = b.dataset.lc; if (v === "close") close(); else if (v === "seen") { toggleSeen(pick.id); b.outerHTML = seenButton(pick.id); card.querySelector(".lc-seen").focus({ preventScroll: true }); if (listOpen) APP.legend(); frame(); } else if (v === "next") { const l = D.marks, i = l.indexOf(pick); open(l[(i + 1) % l.length]); } else { close(false); APP.select(v, { zoomIn: true }); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && pick) close(); });
  addEventListener("resize", () => { cutPicture(); frame(); });

  // ---- the key --------------------------------------------------------------------------------------------------------------------------------------
  let listOpen = false;
  function header() {
    // a cut through the pile of sheets, from the deepest trench to the highest peaks
    const w = 250, h = 92, y0 = 46, sw = 10, L0 = sw * 8, lw = (w - L0) / 9; let s = "";
    for (let n = 8; n > 0; n--) s += `<path d="M${(8 - n) * sw} ${h}V${y0 + n * 4.6 - 2}H${w}V${h}z" fill="${sheet(-n)}"/>`;
    s += `<path d="M0 ${y0}H${L0}" stroke="var(--muted)" stroke-opacity=".6" stroke-dasharray="2 3"/>`;
    for (let n = 0; n < 9; n++) { const X = L0 + n * lw, y = y0 - 2 - n * 4.6; s += `<path d="M${X} ${h}V${y}H${w}V${h}z" fill="${sheet(n, 6)}"/><path d="M${X + .5} ${h}V${y + .5}H${w}" fill="none" stroke="#24160e" stroke-opacity=".25"/>`; }
    const lab = (X, t, a = "middle") => `<text x="${X}" y="${h + 13}" text-anchor="${a}">${t}</text>`;
    return `<div class="land-key"><svg viewBox="0 0 ${w} ${h + 17}" role="img" aria-label="Every sheet of paper is one step in height, from 9,000 metres below the sea to more than 5,000 metres above it">${s}${lab(0, "−9,000 m", "start")}${lab(L0, "0")}${lab(L0 + lw * 3, "1,000")}${lab(L0 + lw * 6, "3,000")}${lab(w, "5,000", "end")}</svg>
      <ul>${LIFE.map(([n, c], i) => `<li><i style="background:${i === 10 ? sheet(5, 10) : sheet(0, i)}"></i>${SHORT[i]}</li>`).join("")}</ul></div>
      <div class="land-see"><button type="button" data-land="list" aria-expanded="${listOpen}">Great routes<b>${listOpen ? "−" : "+"}</b></button><button type="button" data-land="any">Take me somewhere</button></div>
      ${listOpen && D ? `<ul class="land-routes">${D.routes.map(r => `<li><button type="button" data-land="r:${r.id}"${r === pick ? ' class="on"' : ""}><span>${esc(r.n)}${seen(r.id) ? icon(TICK, 14) : ""}</span><small>${esc(r.len.replace(/ to .* km/, " km").replace("about ", ""))}</small></button></li>`).join("")}</ul>` : ""}
      <div class="land-opts">${[["marks", "Landmarks"], ["routes", "Routes"], ["borders", "Borders"]].map(([k, t]) => `<label><input type="checkbox" data-land-opt="${k}"${opt[k] ? " checked" : ""}>${t}</label>`).join("")}</div>`;
  }
  function setOpt(k, v) { opt[k] = v; try { localStorage.setItem("atlas.land", JSON.stringify(opt)); } catch { /* private mode */ } frame(); }
  let been = [];
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-land]"); if (!b) return; const v = b.dataset.land;
    if (v === "list") { listOpen = !listOpen; load().then(() => APP.legend()); }
    else if (v === "any") load().then(() => { let l = D.marks.filter(m => !been.includes(m.id) && m.id !== "pole"); if (!l.length) { been = []; l = D.marks; } const m = l[Math.floor(Math.random() * l.length)]; been.push(m.id); open(m); });
    else open(D.routes.find(r => r.id === v.slice(2)));
  });
  document.addEventListener("change", e => { const k = e.target.dataset?.landOpt; if (!k) return; setOpt(k, e.target.checked); });
  function fromHash() { const id = new URLSearchParams(location.hash.slice(1)).get("at") || start; start = null; if (!id || !D || pick?.id === id) return; const o = [...D.routes, ...D.marks].find(q => q.id === id); if (o) open(o, { write: false }); }
  let start = new URLSearchParams(location.hash.slice(1)).get("at");   // app.js rewrites the address before the data is here

  MODES.push({
    id: "physical", noRows: true, start: true, label: "Landscape", title: "Every sheet of paper is a step in height", anywhere: true,
    legend: [{ key: "l", label: "Land", color: "var(--phys-land)" }], classify: c => (c ? "l" : null), value: c => c.subregion || c.region || null,
    keyRows: SHORT.map((t, i) => ({ key: "c" + i, label: t, color: LIFE[i][1], n: 20 - i })),
    get header() { return header(); }, hover, click, hash: p => { if (pick) p.set("at", pick.id); },
    note: "Heights and depths are real, the climate colours are worked out from temperature and rain. Tap a landmark or a red thread for a cut through the ground.",
  });
  if (window.MAP_INFO) MAP_INFO.physical = { what: "Mountains, sea floor, climates, rivers, 74 landmarks and 13 great routes. The ice sheets of Greenland and Antarctica are modelled, and a route is drawn from town to town, not along every bend.",
    src: "Heights: ETOPO1 (NOAA) through the Terrain Tiles on AWS; climate: Köppen-Geiger groups by Beck et al. 2018 (CC BY 4.0), split further with NASA POWER (MERRA-2, 2001–2020); rivers and names: Natural Earth. Cross-sections of landmarks also use GMTED2010 and SRTM (USGS), EU-DEM (Copernicus, funded by the European Union), 3DEP (USGS), © Geoscience Australia 2017, © Kartverket, © LINZ (New Zealand)", url: "https://github.com/tilezen/joerd/blob/master/docs/attribution.md", ed: "", taken: "2026-12-27" };
  const ready = () => { if (!window.APP) return setTimeout(ready, 60); APP.addLayer(redrawn); show(APP.state.mode.id === "physical"); };
  ready();
  document.addEventListener("atlas:mode", e => show(e.detail === "physical"));
  return { frame, pause, open: id => load().then(() => { const o = [...D.routes, ...D.marks].find(o => o.id === id); if (o) open(o); }), close, get open_() { return pick; }, get on() { return on; }, get data() { return D; }, load,
    get ticks() { return opt.seen; }, set ticks(v) { setOpt("seen", v); if (pick) { card.querySelector(".lc-seen")?.remove(); card.querySelector("header").insertAdjacentHTML("beforeend", seenButton(pick.id)); } if (on && listOpen) APP.legend(); } };
})();
