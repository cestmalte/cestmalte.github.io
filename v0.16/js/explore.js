/* v0.13: small things that belong to no other file: sharing, "Surprise me", the names and colour-blind switches in the
   ⋮ menu, and the picture of your travels. */
window.EXPLORE = (() => {
  const esc = s => Card.esc(s);
  // the phone's own share sheet, otherwise copy the link
  async function share({ title, url, text }) {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title, url, text }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText([text, url].filter(Boolean).join("\n")); V10.toast(url && !text ? "Link copied" : "Copied"); } catch { prompt("Copy this:", url || text); }
  }

  // ---- surprise me: somewhere you haven't been, and not somewhere official advice says to stay away from ----
  let last = [];
  function surprise() {
    const risk = MODES.find(m => m.id === "risk"), safe = c => !["4", "3", "1s"].includes(risk?.classify(c));
    const all = Object.values(COUNTRIES).filter(c => !c.visited && c.id !== PROFILE.data.home && !last.includes(c.id) && safe(c));
    const c = all[Math.floor(Math.random() * all.length)];
    if (!c) return V10.toast("You've seen them all. Impressive!");
    last = [c.id, ...last].slice(0, 40);
    if (window.SHEET?.state) APP.select(null);
    APP.select(c.id, { zoomIn: true });
    const b = SEASON.best(c)?.text;
    V10.toast(`How about ${c.name}?${b && b !== "No ideal month" ? ` Best months in ${c.climate.city}: ${b}.` : ""}`);
  }
  document.addEventListener("keydown", ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.key.toLowerCase() !== "r" || ev.target.closest?.("input, select, textarea, dialog") || window.MAP_CLICK) return;
    // "r" is also part of nothing else typed on the map (the hidden words are "malte" and "pride")
    if (Date.now() - typedAt < 900) return;
    surprise();
  });
  let typedAt = 0;
  document.addEventListener("keydown", ev => { if (/^[a-z]$/i.test(ev.key) && ev.key.toLowerCase() !== "r") typedAt = Date.now(); });

  // ---- colours for colour-blind visitors: blue to orange instead of green to red --------------------
  const cvd = { get on() { return document.documentElement.dataset.cvd === "1"; }, set(v) {
    if (v) document.documentElement.dataset.cvd = "1"; else delete document.documentElement.dataset.cvd;
    try { if (v) localStorage.setItem("atlas.cvd", "1"); else localStorage.removeItem("atlas.cvd"); } catch { /* private mode */ }
    APP.refresh();
  } };

  // ---- a picture of your travels ----------------------------------------------------------------------
  const LOOK = {
    paper: { name: "Paper", bg: "#f7f4ed", land: "#dcd4c5", on: "#a22720", ink: "#25211f", soft: "#75695f", line: "#f7f4ed" },
    night: { name: "Night", bg: "#12202e", land: "#2a3d50", on: "#ffb84d", ink: "#f4efe6", soft: "#9fb2c4", line: "#12202e" },
    red: { name: "Red", bg: "#a22720", land: "#b9493f", on: "#fff4df", ink: "#fffaf0", soft: "#f0c9bf", line: "#a22720" },
    blue: { name: "Blue", bg: "#eef4fc", land: "#cbd9ec", on: "#1f5fc4", ink: "#14233b", soft: "#5a6d8a", line: "#eef4fc" },
  };
  let look = window.V10?.traveller?.() === "bianka" ? "blue" : "paper";
  const flagUrl = c => (c.iso2 ? `flags/${c.iso2.toLowerCase()}.svg` : null);
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  async function paint(cv) {
    const L = LOOK[look], W = 1080, H = 1350, g = cv.getContext("2d"), all = Object.values(COUNTRIES);
    const mine = all.filter(c => c.visited).sort((a, b) => a.name.localeCompare(b.name)), seen = new Set(mine.map(c => c.id));
    const parts = window.TERR?.visitedParts() || [], own = d => !!window.TERR?.separate && d.properties.part !== d.properties.id && TERR.has(d.properties.part);   // territories ticked on their own
    const flags = await Promise.all(mine.map(c => flagUrl(c) && load(flagUrl(c))));
    cv.width = W; cv.height = H;
    const serif = "Georgia, 'Times New Roman', serif", sans = "system-ui, -apple-system, 'Segoe UI', sans-serif";
    g.fillStyle = L.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = L.ink; g.textBaseline = "alphabetic";
    g.font = `400 210px ${serif}`; g.fillText(String(mine.length), 70, 250);
    const nw = g.measureText(String(mine.length)).width;
    g.font = `400 58px ${serif}`; g.fillText(mine.length === 1 ? "country" : "countries", 70 + nw + 34, 178);
    g.fillStyle = L.soft; g.font = `400 34px ${sans}`;
    g.fillText(`of ${all.length} (${Math.round(mine.length / all.length * 100)}%)${parts.length ? ` · ${parts.length} ${parts.length === 1 ? "territory" : "territories"}` : ""}`, 70 + nw + 36, 236);
    // the map
    const land = APP.shapes.filter(d => d.properties.part !== "ATA"), top = 310, h = 480;
    const proj = d3.geoEqualEarth().fitExtent([[40, top], [W - 40, top + h]], { type: "FeatureCollection", features: land }), path = d3.geoPath(proj, g);
    for (const on of [false, true]) {
      g.beginPath(); land.filter(d => (own(d) ? parts.includes(d.properties.part) : seen.has(d.properties.id)) === on).forEach(d => path(d));
      g.fillStyle = on ? L.on : L.land; g.fill(); g.lineWidth = .9; g.strokeStyle = L.line; g.stroke();
    }
    // places too small to see get a dot
    const spots = [...mine.map(c => land.filter(d => d.properties.id === c.id && !own(d))), ...parts.map(k => land.filter(d => d.properties.part === k))];
    for (const f of spots) { if (d3.sum(f, d => d3.geoPath(proj).area(d)) > 12) continue; const p = f.length && proj(d3.geoCentroid(f[0])); if (p) { g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fillStyle = L.on; g.fill(); } }
    // continents
    const RS = ["Europe", "Asia", "Africa", "Americas", "Oceania"], cw = (W - 140) / RS.length;
    RS.forEach((r, i) => {
      const n = all.filter(c => c.region === r), k = n.filter(c => c.visited).length, x = 70 + cw * i;
      g.fillStyle = L.ink; g.font = `400 50px ${serif}`; g.fillText(String(k), x, 880); const kw = g.measureText(String(k)).width;
      g.fillStyle = L.soft; g.font = `400 24px ${sans}`; g.fillText(` / ${n.length}`, x + kw, 880); g.fillText(r, x, 914);
      g.fillStyle = L.land; g.fillRect(x, 932, cw - 26, 8); g.fillStyle = L.on; g.fillRect(x, 932, (cw - 26) * k / n.length, 8);
    });
    // round flags, as big as fit
    const area = { x: 70, y: 980, w: W - 140, h: 260 }, n = mine.length || 1;
    let s = 84; while (s > 14 && Math.floor((area.w + 12) / (s + 12)) * Math.floor((area.h + 12) / (s + 12)) < n) s--;
    const gap = 12, per = Math.floor((area.w + gap) / (s + gap));
    mine.forEach((c, i) => {
      const x = area.x + (i % per) * (s + gap), y = area.y + Math.floor(i / per) * (s + gap), im = flags[i];
      g.save(); g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, 7); g.clip();
      if (im) { const iw = im.naturalWidth || 4, ih = im.naturalHeight || 3, k = s / Math.min(iw, ih); g.drawImage(im, x + s / 2 - iw * k / 2, y + s / 2 - ih * k / 2, iw * k, ih * k); } else { g.fillStyle = L.soft; g.fillRect(x, y, s, s); }
      g.restore(); g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, 7); g.lineWidth = 1.5; g.strokeStyle = "rgba(0,0,0,.18)"; g.stroke();
    });
    g.fillStyle = L.soft; g.font = `400 26px ${sans}`; g.fillText("Travel Atlas", 70, 1306); g.textAlign = "right"; g.fillText("cestmalte.eu/explore", W - 70, 1306); g.textAlign = "left";
  }
  function poster() {
    let dlg = document.getElementById("poster");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "poster"; dlg.className = "x2-dialog"; dlg.setAttribute("aria-label", "Picture of your travels"); document.body.appendChild(dlg); }
    const canShare = !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }) && matchMedia("(pointer: coarse)").matches;
    dlg.innerHTML = `<div class="settings poster"><button type="button" class="card-close" data-close aria-label="Close">×</button><h2>Your travels as a picture</h2>
      <canvas width="1080" height="1350" role="img" aria-label="Map of the countries you've visited"></canvas>
      <div class="ps-row"><div class="lp-regs">${Object.entries(LOOK).map(([k, l]) => `<button type="button" data-look="${k}" class="${k === look ? "on" : ""}" aria-pressed="${k === look}">${esc(l.name)}</button>`).join("")}</div>
      ${canShare ? `<button type="button" class="btn" data-save>Save</button><button type="button" class="btn primary" data-send>Share</button>` : `<button type="button" class="btn primary" data-save>Download picture</button>`}</div></div>`;
    const cv = dlg.querySelector("canvas"), blob = () => new Promise(r => cv.toBlob(r, "image/png"));
    let done = paint(cv);
    dlg.onclick = async ev => {
      const b = ev.target.closest("button"); if (!b) return;
      if ("close" in b.dataset) dlg.close();
      if (b.dataset.look) { look = b.dataset.look; dlg.querySelectorAll("[data-look]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); done = paint(cv); }
      if ("send" in b.dataset) { await done; try { await navigator.share({ files: [new File([await blob()], "my-travels.png", { type: "image/png" })] }); } catch { /* cancelled */ } }
      if ("save" in b.dataset) { await done; const a = document.createElement("a"); a.href = URL.createObjectURL(await blob()); a.download = "my-travels.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    };
    if (!dlg.open) dlg.showModal();
  }
  return { share, surprise, cvd, poster };
})();
