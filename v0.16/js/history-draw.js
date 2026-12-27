/* v0.14.5: draws "Borders in history" on canvases above the map (js/history.js holds the buttons, card and stories).
   Why it looks like an atlas and not like shapes glued on a map:
   - the old states are only as exact as their sources, so each one spreads to the real coastline and the sea is drawn over
     everything: no slivers, no doubled coast
   - a border between two states is one line, not two outlines, and its corners are rounded a little
   - relief, lakes and rivers lie on top of the colours
   Data: data/borders.json (Cliopatria, CC BY 4.0), coast.json, relief.webp (Natural Earth) from scripts/build_borders.py. */
window.HISTDRAW = (() => {
  const RAD = Math.PI / 180, SPREAD = 0.45;   // degrees a state may spread to reach the coast
  let D = null, loading = null, A = null;       // data, promise, arcs in degrees
  let land = null, ice = null, inner = null, todayLines = null, lakes = null, rivers = null, relief = null;
  const steps = [];                              // every year in which something on the map changes
  const opt = { names: true, cities: true, events: true, today: false };
  let year = 1650, pick = null, on = false;      // pick: Set of state numbers to bring out, the rest fades
  const phone = () => !!window.APP?.phone;

  // ---- data -------------------------------------------------------------------------------------------------------
  function load() {
    return loading ||= Promise.all(["data/borders.json", "data/coast.json", "data/world.topo.json", "data/physical.topo.json"].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }))).then(([d, coast, w, ph]) => {
      const [sx, sy] = d.scale, [tx, ty] = d.translate;
      A = d.arcs.map(a => { let x = 0, y = 0; return a.map(p => [(x += p[0]) * sx + tx, (y += p[1]) * sy + ty]); });
      d.arcs = A;
      d.recs = d.recs.map(([s, a, b, g, km, bl], i) => ({ i, s, a, b, g, km, bl }));
      d.of = d.states.map(() => []);
      d.recs.forEach(r => d.of[r.s].push(r));
      const ys = new Set([d.recs[0].a]);
      d.recs.forEach(r => { ys.add(r.a); ys.add(r.b + 1); });
      steps.push(...[...ys].sort((p, q) => p - q)); steps.pop();
      d.first = steps[0]; d.last = Math.max(...d.recs.map(r => r.b));
      const gs = w.objects.world2.geometries, isIce = g => g.properties.part === "ATA";
      land = topojson.merge(w, gs.filter(g => !isIce(g) && g.arcs)); ice = topojson.merge(w, gs.filter(isIce));
      todayLines = topojson.mesh(w, w.objects.world2, (p, q) => p !== q && (p.properties.id !== q.properties.id));
      inner = coast;
      lakes = topojson.feature(ph, ph.objects.lakes); rivers = topojson.feature(ph, ph.objects.rivers);
      D = d;
      const im = new Image(); im.onload = () => { relief = im; reliefFlat = null; frame(true); }; im.src = "data/relief.webp";
      return D;
    }).catch(e => { loading = null; throw e; });
  }

  const ringOf = ids => { const o = []; for (const i of ids) { const a = A[i < 0 ? ~i : i], n = a.length; for (let k = o.length ? 1 : 0; k < n; k++) o.push(a[i < 0 ? n - 1 - k : k]); } return o; };
  const geoms = [];
  function geom(g) {   // shape number -> { polygons, box, GeoJSON }
    if (geoms[g]) return geoms[g];
    const polys = D.shapes[g].map(po => po.map(ringOf)).filter(po => po[0].length > 3);
    let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
    for (const po of polys) for (const [x, y] of po[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    // d3 reads a ring that turns the wrong way as "everything except this"
    for (const po of polys) if (d3.geoArea({ type: "Polygon", coordinates: [po[0]] }) > 2 * Math.PI) po[0].reverse();
    return geoms[g] = { polys, box: [x0, y0, x1, y1], geo: { type: "MultiPolygon", coordinates: polys } };
  }
  const inRing = (r, x, y) => { let c = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const p = r[a], q = r[b]; if (p[1] > y !== q[1] > y && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
  const inPoly = (po, x, y) => inRing(po[0], x, y) && !po.slice(1).some(h => inRing(h, x, y));
  function inside(g, x, y) {
    const G = geom(g), b = G.box;
    return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && G.polys.some(po => inPoly(po, x, y));
  }

  // ---- one moment in time --------------------------------------------------------------------------------------------
  const stepOf = y => Math.max(0, d3.bisectRight(steps, y) - 1);
  const slices = new Map();
  function slice(y) {
    const k = stepOf(y);
    if (slices.has(k)) { const s = slices.get(k); slices.delete(k); slices.set(k, s); return s; }
    const recs = D.recs.filter(r => r.a <= steps[k] && r.b >= steps[k]).sort((p, q) => q.km - p.km);
    const mesh = topojson.mesh({ type: "Topology", arcs: A, objects: {} }, { type: "GeometryCollection", geometries: recs.map(r => ({ type: "MultiPolygon", arcs: D.shapes[r.g] })) }, (p, q) => p !== q);
    const s = { k, recs, mesh };
    slices.set(k, s);
    if (slices.size > 60) slices.delete(slices.keys().next().value);
    return s;
  }
  // which state holds this place? near a coast the old shape may miss the point by a little
  function hit(ll, y = year) {
    if (!D || !ll) return null;
    const S = slice(y), at = (x, yy) => S.recs.findLast ? S.recs.findLast(r => inside(r.g, x, yy)) : [...S.recs].reverse().find(r => inside(r.g, x, yy));
    let r = at(ll[0], ll[1]);
    if (!r && d3.geoContains(land, ll)) for (const m of [.15, .3, .45]) for (let i = 0; i < 8 && !r; i++) r = at(ll[0] + m * Math.cos(i * Math.PI / 4), ll[1] + m * Math.sin(i * Math.PI / 4));
    return r || null;
  }
  const isLand = ll => !!ll && d3.geoContains(land, ll);
  // everyone who ever held this place, oldest first
  function rulers(ll) {
    const at = [ll, ...d3.range(8).map(i => [ll[0] + .3 * Math.cos(i * Math.PI / 4), ll[1] + .3 * Math.sin(i * Math.PI / 4)])];
    const find = p => D.recs.filter(r => inside(r.g, p[0], p[1]));
    let l = find(at[0]);
    for (const p of at.slice(1)) { if (l.length > 3) break; const m = find(p); if (m.length > l.length) l = m; }
    const out = [];
    for (const r of l) {   // D.recs is sorted by year
      const q = out[out.length - 1];
      if (q && q.s === r.s && r.a <= q.b + 30) q.b = Math.max(q.b, r.b); else out.push({ s: r.s, a: r.a, b: r.b });
    }
    return out;
  }

  // ---- rounded paths ---------------------------------------------------------------------------------------------------
  // d3 writes straight lines into this "canvas"; it passes them on with every corner cut by at most r
  class Round {
    constructor(to, r) { this.to = to; this.r = r; this.p = []; }
    moveTo(x, y) { this.end(false); this.p = [[x, y]]; }
    lineTo(x, y) { const q = this.p[this.p.length - 1]; if (!q || Math.abs(q[0] - x) + Math.abs(q[1] - y) > .02) this.p.push([x, y]); }
    closePath() { this.end(true); }
    arc(x, y, r, a, b) { this.to.moveTo(x + r, y); this.to.arc(x, y, r, a, b); }
    end(closed) {
      const p = this.p, n = p.length, to = this.to, R = this.r; this.p = [];
      if (n < 2) return;
      if (closed && n > 2 && Math.abs(p[0][0] - p[n - 1][0]) + Math.abs(p[0][1] - p[n - 1][1]) < .02) { p.pop(); }
      const m = p.length, cut = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = Math.min(.5, R / l); return [a[0] + dx * t, a[1] + dy * t]; };
      if (closed) {
        if (m < 3) return;
        for (let i = 0; i < m; i++) { const a = p[(i + m - 1) % m], b = p[i], c = p[(i + 1) % m], u = cut(b, a), v = cut(b, c); i ? to.lineTo(u[0], u[1]) : to.moveTo(u[0], u[1]); to.quadraticCurveTo(b[0], b[1], v[0], v[1]); }
        to.closePath();
      } else {
        to.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < m - 1; i++) { const u = cut(p[i], p[i - 1]), v = cut(p[i], p[i + 1]); to.lineTo(u[0], u[1]); to.quadraticCurveTo(p[i][0], p[i][1], v[0], v[1]); }
        to.lineTo(p[m - 1][0], p[m - 1][1]);
      }
    }
  }
  let proj = null, projKey = "", flat = new Map(), unit = 1;   // unit: map pixels per degree
  function trace(obj, round) {
    const P = new Path2D();
    if (round) { const c = new Round(P, unit * .3); d3.geoPath(proj, c)(obj); c.end(false); } else d3.geoPath(proj, P)(obj);
    return P;
  }
  // flat map: every path is made once and then only moved and scaled; the globe draws them anew
  function shapePath(key, obj, round) {
    if (APP.globe) return trace(obj, round);
    let P = flat.get(key);
    if (!P) { P = trace(obj, round); flat.set(key, P); if (flat.size > 6000) flat.delete(flat.keys().next().value); }
    return P;
  }

  // ---- colours -----------------------------------------------------------------------------------------------------------
  const night = () => document.documentElement.dataset.theme === "dark";
  const LOOK = {
    day: { sea: "#b3cad4", sea2: "#c6d9e0", land: "#ece5d6", ice: "#f1f1ee", line: "rgba(54,38,30,.62)", band: "rgba(54,38,30,.15)", edge: "rgba(54,38,30,.42)", coast: "rgba(52,78,92,.75)", lake: "#a9c4d0", today: "rgba(255,255,255,.85)", ink: "#2b201a", halo: "rgba(255,250,240,.5)", fade: "#e6dfd0", dim: 0 },
    night: { sea: "#14222e", sea2: "#1b2d3b", land: "#3a362f", ice: "#4a4d50", line: "rgba(10,8,6,.75)", band: "rgba(10,8,6,.2)", edge: "rgba(10,8,6,.6)", coast: "rgba(8,14,20,.9)", lake: "#192a37", today: "rgba(255,255,255,.5)", ink: "#fbf4e6", halo: "rgba(20,14,10,.55)", fade: "#35312b", dim: .3 },
  };
  const look = () => LOOK[night() ? "night" : "day"];
  const mixed = new Map();
  function colour(s) {
    const L = look(), off = pick && !pick.has(s), key = s + (night() ? "n" : "d") + (off ? 1 : 0);
    if (!mixed.has(key)) { let c = d3.interpolateRgb(D.states[s][2], "#120d0a")(L.dim); if (off) c = d3.interpolateRgb(c, L.fade)(.72); mixed.set(key, c); }
    return mixed.get(key);
  }

  // ---- relief ---------------------------------------------------------------------------------------------------------------
  let reliefFlat = null, reliefPix = null, ball = null;
  function flatRelief() {   // the picture (plain longitude/latitude) bent into the map's projection, row by row
    if (reliefFlat || !relief) return reliefFlat;
    const y0 = proj([0, 83.5])[1], y1 = proj([0, -60])[1], w = phone() ? 2048 : 3600, x0 = proj([-180, 0])[0], x1 = proj([179.9999, 0])[0], s = w / (x1 - x0);
    const c = document.createElement("canvas"); c.width = w; c.height = Math.round((y1 - y0) * s);
    const g = c.getContext("2d"), mx = (x0 + x1) / 2;
    g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height);
    for (let j = 0; j < c.height; j++) {
      const lat = proj.invert([mx, y0 + (j + .5) / s])[1], sy = (90 - lat) / 180 * relief.height, a = (proj([-180, lat])[0] - x0) * s, b = (proj([179.9999, lat])[0] - x0) * s;
      g.drawImage(relief, 0, Math.min(relief.height - 1, sy), relief.width, 1, a, j, b - a, 1);
    }
    return reliefFlat = { c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function ballRelief(W, H, step) {   // the same for the globe, point by point
    if (!relief) return null;
    if (!reliefPix) { const c = document.createElement("canvas"); c.width = 1800; c.height = 900; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(relief, 0, 0, 1800, 900); const d = g.getImageData(0, 0, 1800, 900).data; reliefPix = new Uint8Array(1800 * 900); for (let i = 0; i < reliefPix.length; i++) reliefPix[i] = d[i * 4]; }
    const w = Math.ceil(W / step), h = Math.ceil(H / step);
    if (!ball || ball.width !== w || ball.height !== h) { ball = document.createElement("canvas"); ball.width = w; ball.height = h; }
    const g = ball.getContext("2d"), im = g.createImageData(w, h), px = im.data, [cx, cy] = proj.translate(), R = proj.scale(), r = proj.rotate(), l0 = -r[0], sp = Math.sin(-r[1] * RAD), cp = Math.cos(-r[1] * RAD);
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
      const x = ((i + .5) * step - cx) / R, y = -((j + .5) * step - cy) / R, q = x * x + y * y;
      let v = 128;
      if (q < 1) {
        const z = Math.sqrt(1 - q), lat = Math.asin(z * sp + y * cp) / RAD, lon = l0 + Math.atan2(x, z * cp - y * sp) / RAD;
        v = reliefPix[Math.min(899, (90 - lat) * 5 | 0) * 1800 + ((((lon + 180) * 5 | 0) % 1800) + 1800) % 1800];
      }
      px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return ball;
  }

  // ---- the picture --------------------------------------------------------------------------------------------------------------
  const box = document.createElement("div"); box.id = "hist-view"; box.hidden = true; box.setAttribute("aria-hidden", "true");
  const pages = [0, 1].map(() => { const c = document.createElement("canvas"); box.appendChild(c); return { c, g: c.getContext("2d"), v: null }; });
  const top = document.createElement("canvas"), tg = top.getContext("2d"); top.className = "hist-top"; box.appendChild(top);
  document.getElementById("map").after(box);
  let front = 0, W = 0, H = 0;

  function useProjection() {
    proj = APP.projection;
    const key = APP.globe ? "globe" : [proj.scale().toFixed(3), proj.translate().map(v => v.toFixed(2)), APP.projectionKind].join();
    unit = proj.scale() * RAD;
    if (key !== projKey) { projKey = key; flat.clear(); reliefFlat = null; }
  }

  function paint(pg, S, moving) {
    const slow = !APP.globe && (phone() || heavy), M = slow ? .12 : 0, dpr = Math.min(phone() ? 2 : 2.5, devicePixelRatio || 1), mx = Math.round(W * M), my = Math.round(H * M);
    const cw = Math.round((W + 2 * mx) * dpr), ch = Math.round((H + 2 * my) * dpr), c = pg.c, g = pg.g, L = look(), v = APP.view, globe = APP.globe;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    Object.assign(c.style, { width: W + 2 * mx + "px", height: H + 2 * my + "px", left: -mx + "px", top: -my + "px", transform: "" });
    pg.v = { ...v };
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    if (globe) g.clearRect(0, 0, cw, ch); else { g.fillStyle = L.sea; g.fillRect(0, 0, cw, ch); }
    g.lineJoin = "round"; g.lineCap = "round";
    const P = { land: shapePath("land", land), ice: shapePath("ice", ice), inner: S && shapePath("inner", inner, true) };
    const st = S ? S.recs.map(r => ({ r, p: shapePath("g" + r.g, geom(r.g).geo, true) })) : [];
    const mesh = S && shapePath("m" + S.k, S.mesh, true);
    const sea = globe ? trace({ type: "Sphere" }) : null;
    const all = new Path2D(); st.forEach(x => all.addPath(x.p));
    const today = opt.today && shapePath("today", todayLines), rv = shapePath("rivers", rivers);
    const k = v.k, copies = v.worldW ? [-1, 0, 1].filter(i => { const a = v.x + (worldX0() + i * v.worldW) * k; return a < W + mx && a + v.worldW * k > -mx; }) : [0];
    for (const i of copies) {
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (v.x + i * v.worldW * k + mx), dpr * (v.y + my));
      const px = 1 / k;
      if (globe) { g.fillStyle = L.sea; g.fill(sea); }
      g.fillStyle = L.land; g.fill(P.land);
      if (st.length) {
        // 1. spread to the coast, 2. take the spread back inland, 3. outline towards empty land, 4. the states themselves
        g.lineWidth = SPREAD * 2 * unit;
        g.lineJoin = "bevel";
        for (const x of st) { g.strokeStyle = colour(x.r.s); g.stroke(shapePath("r" + x.r.g, geom(x.r.g).geo)); }
        g.lineJoin = "round";
        g.fillStyle = L.land; g.fill(P.inner);
        g.strokeStyle = L.edge; g.lineWidth = 2.4 * px; g.stroke(all);
        for (const x of st) { g.strokeStyle = g.fillStyle = colour(x.r.s); g.lineWidth = .7 * px; g.fill(x.p); g.stroke(x.p); }
        g.strokeStyle = L.band; g.lineWidth = 4.4 * px; g.stroke(mesh);
        g.strokeStyle = L.line; g.lineWidth = Math.min(1.5, .75 + k * .06) * px; g.stroke(mesh);
      }
      if (today) { g.strokeStyle = L.today; g.lineWidth = 1.1 * px; g.setLineDash([4 * px, 3.2 * px]); g.stroke(today); g.setLineDash([]); }
      g.strokeStyle = L.lake; g.globalAlpha = .55; g.lineWidth = Math.min(1.6, .5 + k * .12) * px; g.stroke(rv); g.globalAlpha = 1;
      const rel = !globe && flatRelief();
      if (rel) { g.globalCompositeOperation = "soft-light"; g.globalAlpha = Math.max(0, Math.min(1, 1.15 - k * .09)); g.drawImage(rel.c, rel.x, rel.y, rel.w, rel.h); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
      if (globe) { const b = ballRelief(W, H, moving ? 4 : 2); if (b) { g.save(); g.clip(sea); g.globalCompositeOperation = "soft-light"; g.globalAlpha = 1; g.drawImage(b, 0, 0, b.width * (moving ? 4 : 2), b.height * (moving ? 4 : 2)); g.restore(); } }
    }
    // the sea goes over everything that sticks out
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cover(cw, ch, dpr, mx, my, copies, P, sea, L), 0, 0);
  }
  // sea, coast, ice and lakes with the land cut out: kept as a picture while the view stays the same (playing through the years)
  const lid = document.createElement("canvas"), lg = lid.getContext("2d"); let lidKey = "";
  function cover(cw, ch, dpr, mx, my, copies, P, sea, L) {
    const v = APP.view, k = v.k, px = 1 / k, globe = APP.globe, g = lg, key = [cw, ch, dpr, v.x, v.y, k, projKey, globe ? [proj.rotate(), proj.scale()] : "", night()].join();
    if (key === lidKey) return lid;
    lidKey = key;
    if (lid.width !== cw || lid.height !== ch) { lid.width = cw; lid.height = ch; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.lineJoin = "round";
    const lk = shapePath("lakes", lakes);
    if (!globe) { g.fillStyle = L.sea; g.fillRect(0, 0, cw, ch); }
    for (const i of copies) {
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (v.x + i * v.worldW * k + mx), dpr * (v.y + my));
      if (globe) { g.fillStyle = L.sea; g.fill(sea); }
      g.strokeStyle = L.sea2; g.save(); if (globe) g.clip(sea); for (const w of [9, 5]) { g.lineWidth = w * px * 1.2; g.globalAlpha = .55; g.stroke(P.land); } g.restore();
    }
    for (const i of copies) {
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (v.x + i * v.worldW * k + mx), dpr * (v.y + my));
      g.globalCompositeOperation = "destination-out"; g.fill(P.land); g.globalCompositeOperation = "source-over";
      g.fillStyle = L.ice; g.fill(P.ice); g.fillStyle = L.lake; g.fill(lk);
      g.strokeStyle = L.coast; g.lineWidth = .7 * px; g.stroke(P.land); g.lineWidth = .5 * px; g.stroke(lk);
      if (globe) { const [cx, cy] = proj.translate(), R = proj.scale(), sh = g.createRadialGradient(cx - R * .25, cy - R * .3, R * .4, cx, cy, R); sh.addColorStop(0, "rgba(255,255,255,.08)"); sh.addColorStop(.72, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(20,25,35,.28)"); g.fillStyle = sh; g.fill(sea); }
    }
    return lid;
  }
  const worldX0 = () => proj([-180, 0])[0];

  // ---- names that follow the shape of a state -------------------------------------------------------------------------------------
  // for each shape: a gently bent line through its middle (in degrees), found by sampling points inside it
  const spines = [];
  function spine(gi) {
    if (spines[gi] !== undefined) return spines[gi];
    let po = null, ba = 0;
    for (const p of geom(gi).polys) { const r = p[0]; let a = 0, m = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); m += r[i][1]; } a = Math.abs(a / 2) * Math.cos(m / r.length * RAD); if (a > ba) { ba = a; po = p; } }
    if (!po || ba < .03) return spines[gi] = null;
    const r = po[0], ys = d3.extent(r, p => p[1]), xs = d3.extent(r, p => p[0]), c = Math.max(.15, Math.cos((ys[0] + ys[1]) / 2 * RAD));
    let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; const N = 18;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = xs[0] + (i + .5) / N * (xs[1] - xs[0]), y = ys[0] + (j + .5) / N * (ys[1] - ys[0]); if (!inPoly(po, x, y)) continue; const X = x * c; n++; sx += X; sy += y; xx += X * X; yy += y * y; xy += X * y; }
    if (n < 3) return spines[gi] = null;
    const ox = sx / n, oy = sy / n, vx = xx / n - ox * ox, vy = yy / n - oy * oy, vxy = xy / n - ox * oy, l = Math.hypot((vx - vy) / 2, vxy), big = (vx + vy) / 2 + l, small = Math.max(1e-6, (vx + vy) / 2 - l);
    let th = .5 * Math.atan2(2 * vxy, vx - vy);
    const long = Math.sqrt(big / small);          // round states get level names, long ones follow their direction
    th *= Math.max(0, Math.min(1, (long - 1.3) / .9)); const lean = Math.max(0, Math.min(1, (long - 1.2) / .8)); th = Math.max(-1.25, Math.min(1.25, th));
    const co = Math.cos(th), si = Math.sin(th), un = (u, v) => [(ox + u * co - v * si) / c, oy + u * si + v * co];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of r) { const X = p[0] * c - ox, Y = p[1] - oy, u = X * co + Y * si, v = -X * si + Y * co; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const K = 13, Q = 22, cols = [];
    for (let i = 0; i < K; i++) {
      const u = u0 + (i + .5) / K * (u1 - u0); let best = 0, mid = 0, run = 0;
      for (let j = 0; j <= Q; j++) { const v = v0 + (j + .5) / Q * (v1 - v0), p = un(u, v), ok = j < Q && inPoly(po, p[0], p[1]); if (ok) run++; else { if (run > best) { best = run; mid = v0 + (j - run / 2) / Q * (v1 - v0); } run = 0; } }
      cols.push({ u, h: best / Q * (v1 - v0), m: mid });
    }
    const hm = d3.max(cols, d => d.h); if (!hm) return spines[gi] = null;
    let a = 0, b = K - 1; while (cols[a].h < hm * .3) a++; while (cols[b].h < hm * .3) b--;
    const use = cols.slice(a, b + 1).filter(d => d.h > 0);
    // parabola through the middles, tall columns count more
    const um = (cols[a].u + cols[b].u) / 2, hl = Math.max(1e-6, (cols[b].u - cols[a].u) / 2 + (u1 - u0) / K / 2), T = [0, 0, 0, 0, 0], V = [0, 0, 0];
    for (const d of use) { const t = (d.u - um) / hl, w = d.h; for (let e = 0; e < 5; e++) T[e] += w * t ** e; for (let e = 0; e < 3; e++) V[e] += w * d.m * t ** e; }
    const det = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]), m0 = [T[0], T[1], T[2], T[1], T[2], T[3], T[2], T[3], T[4]], dd = det(m0);
    let q = [V[0] / T[0], 0, 0];
    if (use.length > 3 && Math.abs(dd) > 1e-12) q = [0, 1, 2].map(i => { const m = m0.slice(); for (let j = 0; j < 3; j++) m[j * 3 + i] = V[j]; return det(m) / dd; });
    const lim = hl * .2 * (.35 + .65 * lean); q[1] = Math.max(-hl * .35, Math.min(hl * .35, q[1])) * lean; const q2 = Math.max(-lim, Math.min(lim, q[2])); q[0] += (q[2] - q2) / 3; q[2] = q2;
    const pts = d3.range(9).map(i => { const t = -1 + i / 4; return un(um + t * hl, q[0] + q[1] * t + q[2] * t * t); });
    return spines[gi] = { pts, h: Math.max(d3.median(use, d => d.h), Math.sqrt(ba / Math.cos(oy * RAD)) * .28), area: ba };
  }

  const serif = getComputedStyle(document.documentElement).getPropertyValue("--serif") || "Georgia, serif", sans = "system-ui, -apple-system, 'Segoe UI', sans-serif";
  const widths = new Map();
  function wide(t) { if (!widths.has(t)) { tg.save(); tg.font = `400 20px ${serif}`; widths.set(t, tg.measureText(t).width / 20); tg.restore(); } return widths.get(t); }
  // screen position of a place (for the flat map also on the copies left and right)
  function screens(ll) {
    if (APP.globe) { const r = proj.rotate(); if (d3.geoDistance(ll, [-r[0], -r[1]]) > 1.36) return []; return [proj(ll)]; }
    const v = APP.view, p = proj(ll), out = [];
    for (const i of [-1, 0, 1]) { const x = (p[0] + i * v.worldW) * v.k + v.x; if (x > -60 && x < W + 60) out.push([x, p[1] * v.k + v.y]); }
    return out;
  }

  let marks = [];     // what can be tapped on the top canvas: { x, y, e }
  function names() {
    const dpr = Math.min(3, devicePixelRatio || 1), L = look(), g = tg;
    if (top.width !== Math.round(W * dpr) || top.height !== Math.round(H * dpr)) { top.width = Math.round(W * dpr); top.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); marks = [];
    const S = slice(year), full = [], free = (x, y, r) => full.every(f => Math.abs(f[0] - x) > f[2] + r || Math.abs(f[1] - y) > f[3] + r), v = APP.view, small = W < 760;
    g.lineJoin = "round"; g.textBaseline = "middle";
    // events of these years: a ring with a caption
    const evs = opt.events ? HIST.eventsAt(year) : [];
    const pills = [];
    for (const e of evs) for (const [x, y] of screens(e.ll)) {
      if (x < 6 || x > W - 6 || y < 6 || y > H - 6) continue;
      g.font = `600 12px ${sans}`; const w = g.measureText(e.t).width + 18, right = x + w + 22 < W, bx = right ? x + 12 : x - 12 - w;
      if (!free(x, y, 8) || full.some(f => Math.abs(f[0] - bx - w / 2) < f[2] + w / 2 + 2 && Math.abs(f[1] - y) < f[3] + 14)) continue;
      full.push([x, y, 9, 9], [bx + w / 2, y, w / 2, 12]); marks.push({ x, y, e, x0: Math.min(x - 14, bx), x1: Math.max(x + 14, bx + w) });
      pills.push([x, y, bx, w, e]);
    }
    if (opt.names) {
      const tall = small ? 26 : 38; let n = 0;
      for (const r of S.recs) {
        const sp = spine(r.g); if (!sp) continue;
        const mid = proj(sp.pts[4]); if (!mid) continue;
        for (const m of screens(sp.pts[4])) {
          const f = APP.globe ? 1 : v.k, dx = m[0] - mid[0] * f, dy = m[1] - mid[1] * f, P = sp.pts.map(p => { const q = proj(p); return [q[0] * f + dx, q[1] * f + dy]; });
          let len = 0; const at = [0]; for (let i = 1; i < 9; i++) at.push(len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
          const hpx = sp.h * unit * f / (APP.globe ? 1 : Math.max(.4, APP.projectionKind === "mercator" ? Math.cos(sp.pts[4][1] * RAD) : 1));
          let t = HIST.short(r.s); const ask = Math.min(tall, hpx * .55, len * .86 / wide(t));
          if (ask < 7) continue;
          let size = Math.max(9.5, ask); const caps = size > 15;
          if (caps) { t = t.toUpperCase(); size = Math.min(size, Math.max(12, len * .84 / wide(t))); }
          let w = wide(t) * size, gap = caps ? Math.min(size * .75, Math.max(0, (len * .74 - w) / Math.max(1, t.length - 1))) : 0; w += gap * (t.length - 1);
          if (w > len * 1.35 && size <= 9.5 && w > len + 26) continue;
          // room? checked along the line
          const spots = d3.range(0, 1.001, size * 1.2 / Math.max(w, 1)).map(q => place(P, at, len / 2 - w / 2 + q * w));
          if (spots.some(q => q[0] < -40 || q[0] > W + 40 || q[1] < -20 || q[1] > H + 20) && w < W * .6 || spots.some(q => !free(q[0], q[1], size * .6))) continue;
          spots.forEach(q => full.push([q[0], q[1], size * .6, size * .6]));
          const off = pick && !pick.has(r.s);
          g.globalAlpha = off ? .35 : 1; g.font = `400 ${size}px ${serif}`; g.textAlign = "center"; g.strokeStyle = L.halo; g.lineWidth = Math.max(2, size * .16); g.fillStyle = L.ink;
          if (!caps) { const q = place(P, at, len / 2); g.save(); g.translate(q[0], q[1]); g.rotate(q[2]); g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); }
          else {
            const ch = [...t]; let x = len / 2 - w / 2; const pos = ch.map(l => { const cw = wide(l) * size, q = place(P, at, x + cw / 2); x += cw + gap; return q; });
            for (const pass of [0, 1]) ch.forEach((l, i) => { const q = pos[i]; g.save(); g.translate(q[0], q[1]); g.rotate(q[2]); pass ? g.fillText(l, 0, 0) : g.strokeText(l, 0, 0); g.restore(); });
          }
          g.globalAlpha = 1;
        }
        if (++n > 260) break;
      }
    }
    if (opt.cities) {
      const z = APP.k * (small ? .8 : 1);
      g.textAlign = "left";
      for (const c of HIST_CONTENT.CITIES) {
        if (z < (c.rank === 1 ? 1.9 : 3.6) || year < c.names[0][0] || year > c.end) continue;
        const nm = c.names.filter(q => q[0] <= year).pop()[1];
        for (const [x, y] of screens(c.ll)) {
          if (x < -40 || x > W || y < 0 || y > H) continue;
          g.font = `${c.rank === 1 ? 600 : 500} 11px ${sans}`; const w = g.measureText(nm).width;
          if (!free(x, y, 3)) continue;
          g.fillStyle = L.ink; g.strokeStyle = night() ? "rgba(20,14,10,.8)" : "rgba(255,252,245,.9)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.stroke(); g.fill();
          if (full.some(f => Math.abs(f[0] - x - 7 - w / 2) < f[2] + w / 2 && Math.abs(f[1] - y) < f[3] + 6)) { full.push([x, y, 4, 4]); continue; }
          full.push([x + 4 + w / 2, y, w / 2 + 6, 7]);
          g.lineWidth = 2.6; g.strokeText(nm, x + 6, y); g.fillText(nm, x + 6, y);
        }
      }
    }
    for (const [x, y, bx, w, e] of pills) {
      g.fillStyle = "#a22720"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = "rgba(162,39,32,.45)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9.5, 0, 7); g.stroke();
      g.fillStyle = night() ? "rgba(38,33,29,.95)" : "rgba(255,253,248,.95)"; g.beginPath(); g.roundRect ? g.roundRect(bx, y - 11, w, 22, 11) : g.rect(bx, y - 11, w, 22); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = 5; g.shadowOffsetY = 1; g.fill(); g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.textAlign = "left"; g.font = `600 12px ${sans}`; g.fillStyle = night() ? "#fbf4e6" : "#25211f"; g.fillText(e.t, bx + 9, y + .5);
    }
  }
  function place(P, at, s) {   // point and direction at distance s along the line (it may run on a little past the ends)
    let i = 1; while (i < 8 && at[i] < s) i++;
    const a = P[i - 1], b = P[i], l = at[i] - at[i - 1] || 1, t = (s - at[i - 1]) / l;
    // direction eased between the pieces, so letters don't jump
    const pa = P[Math.max(0, i - 2)], pb = P[Math.min(8, i + 1)], d1 = Math.atan2(b[1] - pa[1], b[0] - pa[0]), d2 = Math.atan2(pb[1] - a[1], pb[0] - a[0]), u = Math.max(0, Math.min(1, t));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, d1 + (d2 - d1) * u];
  }

  // ---- when to draw -------------------------------------------------------------------------------------------------------------------
  // a computer draws every frame of a drag afresh; if it can't keep up, it works like a phone from then on
  let heavy = false, lastTick = 0, late = 0;
  function pace() { const n = performance.now(), d = n - lastTick; lastTick = n; if (!moved || dirty || APP.globe || d > 400) return; late = d > 30 ? late + 1 : Math.max(0, late - 1); if (late > 6 && !heavy) { heavy = true; dirty = true; } }
  let want = 0, dirty = false, moved = false, settle = 0, fadeMs = 0, shown = "";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // force: something other than the position changed (year, switch, theme)
  function frame(force = false, fade = 0, moving = false) {
    if (!on || !D) return;
    dirty ||= force; moved = moving; if (fade) fadeMs = calm ? 0 : fade;
    if (moving) document.getElementById("tooltip").hidden = true;
    if (!want) want = requestAnimationFrame(tick);
  }
  function tick() {
    want = 0;
    if (!on || !D) return;
    const h = box.parentNode;
    if (W !== h.clientWidth || H !== h.clientHeight) { W = h.clientWidth; H = h.clientHeight; dirty = true; }
    if (!W || !H) return;
    useProjection(); pace();
    const pg = pages[front], v = APP.view;
    // phones: while a finger moves the flat map the finished picture moves along (cheap), and is drawn sharp once it rests
    if (!APP.globe && (phone() || heavy) && !dirty && pg.v && pg.v.worldW === v.worldW) {
      const s = v.k / pg.v.k, span = v.worldW * v.k; let dx = v.x - pg.v.x * s; const dy = v.y - pg.v.y * s;
      const c0 = W / 2 * (s - 1); if (span) dx -= Math.round((dx + c0) / span) * span;
      const off = Math.max(Math.abs(dx + c0) / W, Math.abs(dy + H / 2 * (s - 1)) / H) + (s < 1 ? (1 - s) / 2 : 0);
      if (off < .12 && s < 1.6 && s > .8) {
        for (const p of pages) p.c.style.transform = "";
        const mx = parseFloat(pg.c.style.left) || 0, my = parseFloat(pg.c.style.top) || 0;
        // the canvas starts at (mx, my) on the screen
        pg.c.style.transformOrigin = "0 0"; pg.c.style.transform = `translate(${dx + mx * s - mx}px, ${dy + my * s - my}px) scale(${s})`;
        names();
        clearTimeout(settle); settle = setTimeout(() => { dirty = true; frame(); }, 130);
        return;
      }
    }
    clearTimeout(settle);
    const S = slice(year), key = S.k + (pick ? [...pick].join() : "") + opt.today + night();
    if (fadeMs && key !== shown && pg.v) {   // a new year fades in under the old one
      const nx = pages[1 - front]; paint(nx, S, moved);
      nx.c.style.transition = "none"; nx.c.style.opacity = 1; nx.c.style.zIndex = 0; pg.c.style.zIndex = 1;
      pg.c.style.transition = "none"; pg.c.style.opacity = 1; void pg.c.offsetWidth;
      pg.c.style.transition = `opacity ${fadeMs}ms linear`; pg.c.style.opacity = 0;
      front = 1 - front;
    } else {
      if (key !== shown) { const o = pages[1 - front]; o.c.style.transition = "none"; o.c.style.opacity = 0; }
      pg.c.style.zIndex = 0; pg.c.style.transition = "none"; pg.c.style.opacity = 1;
      const o = pages[1 - front]; if (parseFloat(getComputedStyle(o.c).opacity) > 0 && APP.globe) o.c.style.opacity = 0;
      paint(pg, S, moved);
    }
    shown = key; fadeMs = 0; dirty = false;
    names();
    if (APP.globe && moved) { clearTimeout(settle); settle = setTimeout(() => frame(true), 160); }
  }

  return {
    load, slice, hit, rulers, isLand, inside, frame, steps, opt, stepOf,
    get D() { return D; }, get year() { return year; }, get marks() { return marks; }, get picked() { return pick; },
    setYear(y, fade = 0) { const k = D && stepOf(year); year = y; if (D) { if (stepOf(y) !== k) frame(true, fade); else frame(); } },
    pick(set) { pick = set && set.size ? set : null; frame(true, 220); },
    show(v) { on = v; box.hidden = !v; if (v) { pages.forEach(p => { p.v = null; }); shown = ""; frame(true); } },
    get on() { return on; },
  };
})();
