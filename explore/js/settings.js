/* v0.14: one settings page. Everything applies at once; a new passport, home or list of countries needs the data again, so the
   map reloads when you close the page. Opened from the ⋮ menu, from [data-settings="<section>"] buttons and by search.
   The very first visit still gets the short welcome form (js/profile.js). */
window.SETTINGS = (() => {
  const esc = s => Card.esc(s);
  let dlg = null, reload = false;
  const P = () => PROFILE.data;
  const seg = (name, cur, opts) => `<div class="st-seg" role="radiogroup">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === cur}" class="${v === cur ? "on" : ""}" data-${name}="${v}">${esc(l)}</button>`).join("")}</div>`;
  const sw = (id, title, text, on) => `<label class="st-row"><span><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ""}</span><input type="checkbox" class="sw-in" data-sw="${id}" ${on ? "checked" : ""}></label>`;

  // small pictures of the two projections, drawn from the light country shapes
  const minis = {};
  function mini(kind) {
    if (minis[kind]) return minis[kind];
    const W = 150, H = 96, fs = { type: "FeatureCollection", features: APP.shapes.filter(d => d.properties.part !== "ATA" && d.lite).map(d => d.lite[0]) };
    const p = (kind === "mercator" ? d3.geoMercator() : d3.geoEqualEarth()).fitExtent([[4, 5], [W - 4, H - 5]], fs);
    return (minis[kind] = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d3.geoPath(p).digits(1)(fs)}"/></svg>`);
  }

  // ---- the sections ----------------------------------------------------------------------------------------------
  const you = () => `<label class="st-field">Your passport<select data-p="pp0">${PROFILE.options(P().passports[0])}</select></label>
    ${PROFILE.addSecond()}
    <label class="st-field" data-field="second" ${P().passports[1] ? "" : "hidden"}>Second passport <small>optional</small><select data-p="pp1">${PROFILE.options(P().passports[1], { blank: "None" })}</select></label>
    <p class="small pp-warn" data-ppwarn hidden></p>
    <label class="st-field">Home country <small>for time difference, currency and plugs</small><select data-p="home">${PROFILE.homeOptions(P().home && P().home !== P().passports[0] ? P().home : "")}</select></label>
    <label class="st-field">Your plug type<select data-p="plug"><option value="">Same as my home country</option>${PROFILE.PLUG_TYPES.map(([k, l]) => `<option value="${k}" ${P().plug === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const look = () => {
    const cur = APP.projectionKind, def = APP.projectionDefault;
    const card = (k, name, text) => `<button type="button" class="st-proj${cur === k ? " on" : ""}" data-proj="${k}" aria-pressed="${cur === k}">${mini(k)}<b>${name}</b><small>${text}${def === k ? " Standard on this device." : ""}</small></button>`;
    return `<p class="st-h">Shape of the flat map</p><div class="st-projs">${card("mercator", "Mercator", "Like Google Maps: north is always up and shapes are right. The far north looks too big.")}${card("equal", "Equal Earth", "Every country at its true size, on a curved world.")}</div>
      <p class="st-h">Appearance</p>${seg("theme", THEME.get(), [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]])}
      ${sw("names", "Names on the map", "", window.NAMES?.on)}
      ${sw("cvd", "Colour-blind friendly colours", "Blue to orange instead of green to red.", EXPLORE.cvd.on)}
      ${sw("seen", "Tick landmarks and routes", "A Visited button for them on the Landscape map.", LANDSCAPE.ticks)}
      ${APP.phone ? sw("globe", "Globe button", "Can be slow on older phones.", APP.phoneGlobe) : ""}`;
  };
  const favs = () => {
    const f = FAMILIES.favs();
    return `<p class="small">They come first in the map list${APP.phone ? "" : " and sit in the row under the search bar"}. You can also tap the star next to a map's title.</p>
      <ol class="st-favs">${f.map((id, i) => `<li><span>${esc(FAMILIES.nameOf(id))}</span>
        <button type="button" data-fup="${i}" aria-label="Move up" ${i ? "" : "disabled"}>↑</button><button type="button" data-fdown="${i}" aria-label="Move down" ${i < f.length - 1 ? "" : "disabled"}>↓</button><button type="button" data-fdel="${id}" aria-label="Remove">×</button></li>`).join("") || `<li class="none">None yet. Pick some below.</li>`}</ol>
      ${FAMILIES.groups().map(([g, es]) => { const l = es.flatMap(e => e.maps.map(([id]) => id)).filter(id => !f.includes(id)); return l.length ? `<p class="st-h">${esc(g)}</p><div class="st-add">${l.map(id => `<button type="button" data-fadd="${id}">+ ${esc(FAMILIES.shortName(id))}</button>`).join("")}</div>` : ""; }).join("")}
      <p><button type="button" class="link" data-act="favreset">Back to the standard selection</button></p>`;
  };
  const states = () => `<p class="small">The 193 UN members always count. For these places, you decide. It changes the map, the lists, the quiz and your visited count.</p>${TERR.settingsHtml()}`;
  const territories = () => `${sw("terr", "Tick territories separately", "Greenland, Réunion, Puerto Rico and others only count as visited when you tick them yourself. If off: they are visited as soon as their country is.", TERR.separate)}
    ${TERR.separate ? `<p><button type="button" class="btn" data-act="terrlist">Tick my territories</button></p>` : ""}`;
  const data = () => `<p class="small">Everything is saved on this device only. No account. <button type="button" class="link" data-act="privacy">Privacy</button></p>
    <div class="st-btns"><button type="button" class="btn" data-act="share">Copy a link to my list</button><button type="button" class="btn" data-act="backup">Save a backup file</button><button type="button" class="btn" data-act="restore">Load a backup file</button>
    <button type="button" class="btn" data-act="clear" ${P().visited.length || P().parts.length ? "" : "disabled"}>Clear visited countries</button><button type="button" class="btn danger" data-act="wipe">Delete everything</button></div>
    ${STATS.ready ? sw("count", "Count my visits", STATS.asked ? "Off, because your browser asks sites not to track." : "Anonymous: that the atlas was opened and which maps. Never your passports or countries.", STATS.on && !STATS.asked) : ""}
    <input type="file" accept="application/json,.json" data-file hidden><p class="small" data-msg role="status"></p>`;
  const SECTIONS = [["you", "Passport and home", you], ["look", "Map look", look], ["favs", "Your maps", favs], ["states", "What counts as a country", states],
    ["terr", "Territories", territories], ["regions", "States and regions", () => window.REGION_SETTINGS?.html() || ""], ["data", "Your data", data]];

  function part(key) { const s = dlg?.querySelector(`[data-part="${key}"]`), d = SECTIONS.find(x => x[0] === key); if (s) s.innerHTML = `<h3>${esc(d[1])}</h3>${d[2]()}`; if (key === "regions") REGION_SETTINGS?.bind(dlg); if (key === "you") warn(); }
  function warn() {
    const w = dlg.querySelector("[data-ppwarn]"), v = k => dlg.querySelector(`[data-p="${k}"]`).value, msg = window.X2?.dualWarning?.(v("pp0"), v("pp1"));
    w.hidden = !msg; w.innerHTML = msg || "";
  }
  const later = () => { reload = true; dlg.querySelector(".st-later").hidden = false; };

  function open(at) {
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "settings-page"; dlg.className = "x2-dialog wide st";
      document.body.appendChild(dlg);
      dlg.addEventListener("click", click); dlg.addEventListener("change", change);
      dlg.addEventListener("close", () => { if (reload) location.reload(); });
    }
    dlg.innerHTML = `<div class="st-head"><h2>Settings</h2><button type="button" class="card-close" data-close aria-label="Close">×</button>
        <nav class="st-nav">${SECTIONS.map(([k, t]) => `<button type="button" data-goto="${k}">${esc(t)}</button>`).join("")}</nav></div>
      <div class="st-body">${SECTIONS.map(([k]) => `<section data-part="${k}"></section>`).join("")}
        <p class="small st-foot">Travel Atlas v0.22.1 · <button type="button" class="link" data-act="about">About</button> · <button type="button" class="link" data-act="sources">Sources</button></p></div>
      <p class="st-later" hidden>The map updates when you close this page. <button type="button" class="btn primary" data-close>Done</button></p>`;
    SECTIONS.forEach(([k]) => part(k));
    dlg.querySelector(".st-later").hidden = !reload;
    if (!dlg.open) dlg.showModal();
    const body = dlg.querySelector(".st-body");
    body.scrollTop = 0;
    if (at) go(at, false);
    body.addEventListener("scroll", spy, { passive: true }); spy();
  }
  function go(k, smooth = true) { const b = dlg.querySelector(".st-body"), s = dlg.querySelector(`[data-part="${k}"]`); if (s) b.scrollTo({ top: s.offsetTop - b.offsetTop - 4, behavior: smooth ? "smooth" : "auto" }); }
  function spy() {
    const b = dlg.querySelector(".st-body"), ss = [...b.querySelectorAll("[data-part]")];
    const end = b.scrollTop + b.clientHeight > b.scrollHeight - 4, cur = (end ? ss.at(-1) : ss.filter(s => s.offsetTop - b.offsetTop <= b.scrollTop + 60).at(-1) || ss[0]).dataset.part;
    dlg.querySelectorAll("[data-goto]").forEach(x => { const on = x.dataset.goto === cur; if (on && !x.classList.contains("on")) { const n = x.parentNode; n.scrollLeft = x.offsetLeft - n.clientWidth / 2 + x.offsetWidth / 2; } x.classList.toggle("on", on); });
  }

  // ---- what the controls do -----------------------------------------------------------------------------------------
  function change(ev) {
    const t = ev.target, d = t.dataset;
    if (d.p) {
      const v = k => dlg.querySelector(`[data-p="${k}"]`).value, pp = [v("pp0"), v("pp1") !== v("pp0") && v("pp1")].filter(Boolean);
      if (!pp[0]) return;
      if (JSON.stringify(pp) !== JSON.stringify(P().passports)) delete P().riskSrc;   // advice follows the new passport
      Object.assign(P(), { passports: pp, home: v("home") || (COUNTRIES[pp[0]] ? pp[0] : "CHN"), plug: v("plug") || null });
      PROFILE.save(); warn(); later();
    }
    if (d.sw === "names") NAMES.set(t.checked);
    if (d.sw === "cvd") EXPLORE.cvd.set(t.checked);
    if (d.sw === "terr") { TERR.setSeparate(t.checked); part("terr"); dlg.querySelector('[data-sw="terr"]').focus(); }
    if (d.sw === "seen") LANDSCAPE.ticks = t.checked;
    if (d.sw === "count") { STATS.set(t.checked); part("data"); dlg.querySelector('[data-sw="count"]').focus(); }
    if (d.sw === "globe") APP.setPhoneGlobe(t.checked);
    if (d.state) { TERR.setCounts(d.state, t.checked); t.checked = TERR.counts(d.state); later(); }
    if ("file" in d && t.files[0]) restore(t.files[0]);
  }
  const say = t => { dlg.querySelector("[data-msg]").textContent = t; };
  const KEYS = /^(worldmap|explore2|atlas)\./;
  async function restore(file) {
    try {
      const x = JSON.parse(await file.text());
      if (x.app !== "travel-atlas" || !x.data) throw 0;
      const ks = Object.keys(x.data).filter(k => KEYS.test(k) && typeof x.data[k] === "string");
      if (!ks.length) throw 0;
      if (!confirm("Replace what is saved on this device with the backup?")) return;
      Object.keys(localStorage).filter(k => KEYS.test(k)).forEach(k => localStorage.removeItem(k));
      ks.forEach(k => localStorage.setItem(k, x.data[k]));
      location.reload();
    } catch { say("This isn't a Travel Atlas backup file."); }
  }
  function click(ev) {
    const b = ev.target.closest("button"); if (!b) return;
    const d = b.dataset, f = FAMILIES.favs();
    if ("close" in d) return dlg.close();
    if (d.goto) return go(d.goto);
    if (d.proj) { APP.setProjection(d.proj === APP.projectionDefault ? "auto" : d.proj); return part("look"); }
    if (d.theme) { THEME.set(d.theme); return part("look"); }
    const swap = (i, j) => { [f[i], f[j]] = [f[j], f[i]]; };
    if (d.fup || d.fdown) { const i = +(d.fup ?? d.fdown); swap(i, i + (d.fup ? -1 : 1)); FAMILIES.setFavs(f); return part("favs"); }
    if (d.fdel) { FAMILIES.setFavs(f.filter(x => x !== d.fdel)); return part("favs"); }
    if (d.fadd) { FAMILIES.setFavs([...f, d.fadd]); return part("favs"); }
    const act = d.act;
    if (act === "terrlist") { dlg.close(); X2.tickTerritories(); }
    if (act === "favreset") { FAMILIES.setFavs(FAMILIES.START); part("favs"); }
    if (["privacy", "about", "sources"].includes(act)) X2.about(act);
    if (act === "share") { const url = location.origin + location.pathname + X2.listHash(); navigator.clipboard?.writeText(url).then(() => say("Link copied. Whoever opens it can add your list to theirs."), () => say(url)); }
    if (act === "backup") {
      const o = {}; Object.keys(localStorage).filter(k => KEYS.test(k)).forEach(k => { o[k] = localStorage.getItem(k); });
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "travel-atlas", saved: new Date().toISOString(), data: o })], { type: "application/json" }));
      a.download = "travel-atlas-backup.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); say("Saved. Load the file on another phone or computer to move everything there.");
    }
    if (act === "restore") dlg.querySelector("[data-file]").click();
    if (act === "clear" && confirm("Clear your visited list on this device?")) { P().parts = []; PROFILE.setVisited([]); part("data"); say("Your list is empty now."); }
    if (act === "wipe" && confirm("Delete your passports, visited list, quiz scores and settings from this device?")) { Object.keys(localStorage).filter(k => KEYS.test(k)).forEach(k => localStorage.removeItem(k)); reload = false; location.reload(); }
  }
  document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-settings]"); if (b) open(b.dataset.settings); });
  return { open };
})();
