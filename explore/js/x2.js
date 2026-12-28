/* Explore 2 (cestmalte.eu/explore2): features on top of the /explore code.
   Quick survey, trip planner with reminders, exchange calculator, emergency numbers, guides
   (payments, cash, apps, rides, booking, airport, events), dual-passport warning, About/Privacy,
   header "More" menu, language subgroups.
   Loaded after profile.js and before app.js. Data: data/extra.json and data/fx.json (this folder). */
window.X2 = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const P = () => PROFILE.data;
  let EXTRA = {}, META = {}, FXR = null, RISKS = null, DE_ADV = {}, DE_LEVELS = {}, DE_DATE = null, REGIONS = {}, POL = {};
  const applyPol = c => { const v = POL[c.id]; c.lean = v?.lean || null; c.ruling = v?.party || null; c.ruling_src = v?.src || null; };
  const ready = Promise.all([
    fetch("data/extra.json").then(r => r.json()).catch(() => ({})),
    fetch("data/fx.json").then(r => r.json()).catch(() => null),
    fetch("data/risk.json").then(r => r.json()).catch(() => null),
    fetch("data/regions.json").then(r => r.json()).catch(() => null),
    fetch("data/politics.json").then(r => r.json()).catch(() => ({})),
    fetch("data/tz.json").then(r => r.json()).catch(() => ({})),
    fetch("data/advice-de.json").then(r => r.json()).catch(() => null),
  ]).then(([x, fx, rk, rg, pol, tz, adv]) => {
    DE_ADV = adv?.advice || {};
    if (adv?.levels) { DE_LEVELS = adv.levels; DE_DATE = adv.meta.asOf; }
    TZS = tz;
    if (window.TZ_SUMMER) for (const k in TZS) TZS[k] = TZS[k].map(([j, jl, ...r]) => [jl, j, ...r]);   // v0.10: today's offsets
    setupTz();
    POL = pol;
    for (const c of Object.values(window.COUNTRIES || {})) applyPol(c);
    EXTRA = x.countries || {}; META = x.meta || {}; FXR = fx; RISKS = rk; REGIONS = rg?.regions || {};
    setupRisk();
    window.APP?.refresh();
  });
  const X = id => EXTRA[id] || {};
  let TZS = {};
  const wrapRowsLater = [];
  const C = id => window.COUNTRIES?.[id];
  // dates in the order people from the first passport's country expect
  const MDY = ["USA", "PHL", "FSM", "MHL", "PLW", "BLZ"], YMD = ["CHN", "JPN", "KOR", "PRK", "TWN", "HUN", "LTU", "MNG", "IRN", "SWE", "CAN", "BTN"];
  const DOT = ["DEU", "AUT", "CHE", "LIE", "POL", "CZE", "SVK", "RUS", "UKR", "BLR", "NOR", "DNK", "FIN", "EST", "LVA", "TUR", "ROU", "BGR", "HRV", "SVN", "SRB", "MNE", "BIH", "MKD", "ALB", "ISL", "KAZ", "KGZ", "UZB", "TJK", "TKM", "AZE", "ARM", "GEO", "MDA"];
  function fmtDate(d, withDay = true) {
    const pp = P().passports?.[0], p2 = n => String(n).padStart(2, "0");
    const D = p2(d.getDate()), M = p2(d.getMonth() + 1), Y = d.getFullYear();
    const s = MDY.includes(pp) ? `${M}/${D}/${Y}` : YMD.includes(pp) ? `${Y}-${M}-${D}` : DOT.includes(pp) ? `${D}.${M}.${Y}` : `${D}/${M}/${Y}`;
    return withDay ? d.toLocaleDateString("en-GB", { weekday: "short" }) + " " + s : s;
  }
  const fmtDay = d => fmtDate(d, false);   // v0.10: same format as the card's rate row (no weekday)
  window.FMT_DATE = iso => fmtDate(new Date(iso + "T12:00:00"), false);
  const fmtShort = d => fmtDate(d, false);
  const est = `<span class="estimate">Estimate</span>`;

  // ---- pop-ups close when you click outside them ----------------------------------------
  document.addEventListener("click", ev => {
    const d = ev.target;
    if (!(d instanceof HTMLDialogElement) || !d.open || d.dataset.required) return;
    const r = d.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) d.close();
  });

  // ---- clearer names for some maps --------------------------------------------------
  const RENAME = { hdi: "Quality of life (HDI)", gini: "Income inequality", friendly: "Friendliness to visitors",
    age: "Median age", life: "Life expectancy", corruption: "Corruption", fx: "Good time to exchange money?", budget: "Daily budget",
    tipping: "Tipping", vaccines: "Vaccines", malaria: "Malaria", drive: "Driving side", langfamily: "Language family", sun: "Sunshine",
    weather: "Temperature and rain", timezone: "Time difference", english: "English spoken", air: "Air quality", risk: "Travel warnings" };
  for (const m of MODES) if (RENAME[m.id]) m.label = RENAME[m.id];
  // plain grey instead of hatching where "no data" is common and not a warning sign
  for (const m of MODES) if (["corruption", "democracy", "hdi", "gini", "air", "english", "lgbt"].includes(m.id)) m.greyNoData = true;

  // ---- language families: expandable into branches (like religion) -------------------
  const lf = MODES.find(m => m.id === "langfamily");
  if (lf) {
    lf.expandable = true;
    lf.children = parent => {
      const counts = {};
      for (const c of Object.values(window.COUNTRIES || {})) {
        if (c.lang_family !== parent) continue;
        const b = c.lang_branch && c.lang_branch !== parent ? c.lang_branch : "Not specified";
        counts[b] = (counts[b] || 0) + 1;
      }
      const keys = Object.keys(counts);
      if (keys.length < 2 && keys[0] === "Not specified") return [];
      return keys.sort((a, b) => counts[b] - counts[a]).map(k => ({ key: `${parent}/${k}`, label: k, count: counts[k] }));
    };
    const classify = lf.classify;
    lf.matches = (c, key) => {
      const [parent, sub] = key.split("/");
      if (sub == null) return classify(c) === parent;
      if (c.lang_family !== parent) return false;
      return (c.lang_branch && c.lang_branch !== parent ? c.lang_branch : "Not specified") === sub;
    };
    lf.note = (lf.note || "") + " Click ▸ to split a family into its branches.";
  }

  // ---- v0.7: big branches get a shade of their family's colour (religion, language family) --
  function shadeBranches(m, branchOf) {
    if (!m?.children) return;
    const css = v => (v.startsWith("var(") ? getComputedStyle(document.documentElement).getPropertyValue(v.slice(4, -1)).trim() : v);
    const STEP = [0, 0.16, -0.13, 0.3, -0.24];
    const children = m.children;
    const tone = (parentKey, sub) => {
      const base = m.legend.find(l => l.key === parentKey)?.color;
      if (!base || sub === "Not specified" || sub === "Mixed branches") return null;
      const kids = children(parentKey).filter(k => !/Not specified|Mixed branches/.test(k.label));
      const i = kids.findIndex(k => k.label === sub);
      if (i < 0 || kids.length < 2 || kids[i].count < 2) return null;   // only big branches get their own shade
      const h = d3.hsl(css(base)), st = STEP[i % STEP.length]; h.l = Math.max(0.15, Math.min(0.85, h.l + st)); if (st > 0) h.s *= 0.7; return h.formatHex();
    };
    m.children = parent => children(parent).map(k => ({ ...k, color: tone(parent, k.label) || undefined }));
    m.shade = c => { const k = m.classify(c); if (k == null) return null; const b = branchOf(c); return (b && tone(k, b)) || m.legend.find(l => l.key === k)?.color; };
  }
  shadeBranches(MODES.find(m => m.id === "religion"), c => window.mainBranch?.(c));
  shadeBranches(lf, c => (c.lang_branch && c.lang_branch !== c.lang_family ? c.lang_branch : null));

  // ---- v0.7: religion as a small pie on the card -----------------------------------------
  function piePaths(parts, r = 34) {
    let a0 = -Math.PI / 2, out = "";
    const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
    for (const [, v, col] of parts) {
      const a1 = a0 + v / tot * 2 * Math.PI, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a) => `${(r + r * Math.cos(a)).toFixed(2)} ${(r + r * Math.sin(a)).toFixed(2)}`;
      out += v / tot > 0.999 ? `<circle cx="${r}" cy="${r}" r="${r}" fill="${col}"/>` : `<path d="M${r} ${r} L${p(a0)} A${r} ${r} 0 ${big} 1 ${p(a1)} Z" fill="${col}"/>`;
      a0 = a1;
    }
    return `<svg class="pie" viewBox="0 0 ${2 * r} ${2 * r}" width="${2 * r}" height="${2 * r}" aria-hidden="true">${out}<circle cx="${r}" cy="${r}" r="${r * 0.45}" fill="var(--panel, #fff)"/></svg>`;
  }
  wrapRows("People & culture", (c, rows) => {
    const mix = c.religion_mix;
    if (!mix?.length) return rows;
    const rel = MODES.find(m => m.id === "religion");
    const col = k => (k === "No answer" ? "#d8d2c8" : null) || rel?.legend.find(l => l.key === k)?.color || "var(--cat-other)";
    const rest = Math.max(0, 100 - mix.reduce((s, x) => s + x[1], 0));
    const parts = [...mix.map(([k, v]) => [k, v, col(k)]), ...(rest >= 1 ? [["Other", rest, "#d8d2c8"]] : [])];
    const b = window.mainBranch?.(c);
    const html = `<div class="pie-row">${piePaths(parts)}<ul class="pie-key">${parts.map(([k, v, cl]) => `<li><span class="sw" style="background:${cl}"></span>${esc(k)} <span class="small">${Math.round(v)}%</span></li>`).join("")}</ul></div>` +
      (b && b !== "Mixed branches" ? `<span class="small">Largest branch: ${esc(b)}</span>` : "") + (c.religion_note ? `${b ? "<br>" : ""}<span class="small">${esc(c.religion_note)}</span>` : "");
    return rows.map(r => (r && r[0] === "Religion" ? ["Religion", html] : r));
  });

  // ---- politics: leaning of the party that leads the government (data/politics.json) -------
  const LEAN = [["far-left", "Far left", "#8e1b1b"], ["left", "Left", "#d0453a"], ["centre-left", "Centre-left", "#f0a08f"],
    ["centre", "Centre", "#e6d9b8"], ["centre-right", "Centre-right", "#93b5e1"], ["right", "Right", "#3b6fb6"], ["far-right", "Far right", "#1b356a"],
    ["none", "No ruling party (monarchy, military, non-partisan)", "#b9b0a4"]];
  const LEAN_LABEL = Object.fromEntries(LEAN.map(([k, l]) => [k, l]));
  MODES.push({
    id: "politics", label: "Who governs: left or right?", title: "Leaning of the governing party", filterable: true,
    legend: LEAN.map(([key, label, color]) => ({ key, label, color })),
    classify: c => c.lean, value: c => (c.lean ? `${LEAN_LABEL[c.lean]} · ${c.ruling}` : null),
    note: "Party of the head of government and its position on the left-right scale, from Wikidata (CC0), checked and completed by Travel Atlas, December 2026. Coalitions are shown by the leading party. Governments change: check the news.",
  });
  window.X2_EXTRA_MODES = { Politics: ["politics"] };
  wrapRowsLater.push(["Politics & society", (c, rows) => {
    if (c.lean) rows.unshift(["Governing party", `${esc(c.ruling)}<br><span class="small">${esc(LEAN_LABEL[c.lean])}${c.ruling_src === "own" ? " · Travel Atlas classification" : " · Wikidata"}</span>`]);
    return rows;
  }]);

  // ---- dual passports ---------------------------------------------------------------
  function dualWarning(a, b) {
    if (!a || !b || a === b) return null;
    const msgs = [];
    for (const [x, y] of [[a, b], [b, a]]) {
      const d = X(x).dual;
      if (!d || (META.dual_ok?.[x] || []).includes(y)) continue;
      msgs.push(`<strong>${esc(PROFILE.nameOf(x))}</strong> ${d.rule === "no" ? "normally doesn't allow" : "only allows in some cases"} a second citizenship: ${esc(d.note)}.`);
    }
    return msgs.length ? `⚠ These two passports usually can't be held together. ${msgs.join(" ")} There are exceptions (for example citizenship by birth), so you can still save.` : null;
  }

  // ---- interests of earlier versions: v0.14 turns them into the first favourites (js/families.js) -----
  // internal topic keys stay the same, so older saved answers keep working
  const TOPICS = [
    ["entry", "Visas and entry rules", ["visa-p0", "visa-p1"]],
    ["safety", "Safety", ["risk", "lgbt"]],
    ["money", "Costs and money", ["budget", "fx", "tipping"]],
    ["weather", "Weather", ["weather", "sun"]],
    ["health", "Health", ["vaccines", "malaria", "air", "water"]],
    ["ground", "Practical stuff (plugs, driving, time)", ["plugs", "rides", "pay", "drive", "timezone", "english"]],
    ["culture", "People, languages and religion", ["langfamily", "religion", "friendly"]],
    ["events", "Festivals and nightlife", []],
    ["politics", "Politics and society", ["politics", "democracy", "corruption", "gini"]],
    ["economy", "Economy and population", ["hdi", "gdp", "gdpppp", "population", "age"]],
    ["travels", "Tracking where I've been", ["visited"]],
  ];
  const interested = k => (P().interests || []).includes(k);
  function recommended() {
    const have = new Set(MODES.map(m => m.id));
    const ids = TOPICS.filter(t => interested(t[0])).flatMap(t => t[2]).filter(i => have.has(i));
    return [...new Set(ids)].slice(0, 8);
  }
  function countryOptions(sel) {
    return Object.values(window.COUNTRIES || {}).sort((a, b) => a.name.localeCompare(b.name))
      .map(c => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }
  // after the survey: open the visa map on the next destination
  function gotoNext() {
    let id = null;
    try { id = sessionStorage.getItem("x2.goto"); sessionStorage.removeItem("x2.goto"); } catch { /* ignore */ }
    if (!id || !C(id)) return;
    APP.setMode("visa-p0"); APP.select(id, { zoomIn: true });
  }

  // ---- money: exchange calculator --------------------------------------------------
  const rateOf = code => (code === "EUR" ? 1 : FXR?.rates?.[code] ?? null);
  function homeCode() { const h = C(P().home); return h?.currencies?.[0]?.code || null; }
  const num = (v, code) => {
    const a = Math.abs(v), d = a >= 1000 ? 0 : a >= 10 ? 1 : 2;
    return v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }) + (code ? " " + code : "");
  };
  function calcHtml(c) {
    const code = c.currencies?.[0]?.code, hc = homeCode() && rateOf(homeCode()) ? homeCode() : "EUR";
    if (!code || code === hc || !rateOf(code) || window.NO_VISITOR_FX?.[c.id]) return null;
    // local money against the visitor's own money (EUR only for euro homes)
    const r = rateOf(code) / rateOf(hc);
    const start = Math.pow(10, Math.max(0, Math.round(Math.log10(rateOf(code) * 10))));   // a round local amount worth ~€10
    const dp = x => +x.toFixed(rateOf(hc) > 100 ? 0 : 2);
    return `<div class="calc" data-code="${code}">
      <label><input type="number" inputmode="decimal" min="0" step="any" data-cur="${code}" value="${start}"> ${code}</label>
      <span>=</span>
      <label><input type="number" inputmode="decimal" min="0" step="any" data-cur="${hc}" value="${dp(start / r)}"> ${hc}</label>
      <span class="small calc-date">Rate of ${esc(fmtDay(new Date(FXR.date + "T12:00:00")))}, updated every few days. Banks add 1–3%.</span></div>`;
  }
  document.addEventListener("input", ev => {
    const inp = ev.target.closest(".calc input");
    if (!inp) return;
    const box = inp.closest(".calc"), v = parseFloat(inp.value);
    if (!isFinite(v)) return;
    const eur = v / rateOf(inp.dataset.cur);
    box.querySelectorAll("input").forEach(o => { if (o !== inp) o.value = +(eur * rateOf(o.dataset.cur)).toFixed(rateOf(o.dataset.cur) > 100 ? 0 : 2); });
  });

  // ---- extra card sections ------------------------------------------------------------
  const CASH = { high: "Bring cash", medium: "Cash and cards", low: "Cards almost everywhere" };
  const REGION_STAY = c => {
    const r = c.region, s = c.subregion || "";
    if (r === "Asia" && /South-Eastern|Southern|Eastern/.test(s)) return "Agoda usually has the most rooms and the lowest prices in Asia; compare with Booking.";
    if (r === "Europe") return "Booking has the most rooms in Europe; Airbnb for apartments.";
    if (r === "Americas") return "Booking, Expedia (Hotels.com) and Airbnb all have good coverage.";
    return "Booking has the widest coverage; Agoda can be cheaper in Asia and the Middle East.";
  };
  for (const [t, f] of wrapRowsLater) wrapRows(t, f);
  function wrapRows(title, fn) {
    const s = Card.SECTIONS.find(x => x.title === title);
    if (!s) return;
    const base = s.rows;
    s.rows = c => fn(c, base(c));
  }
  // Entry: online forms before arrival
  wrapRows("Entry", (c, rows) => {
    const forms = X(c.id).forms || [];
    const free = (window.PASSPORT_ROWS || []).some(([pp]) => ["free", "easy"].includes(VISA.key(c[`visa_${pp}`])));
    for (const f of forms) {
      if (f.kind === "eta" && !free) continue;
      rows.push([f.kind === "eta" ? "Before you fly" : "Arrival form", `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)} ↗</a><br><span class="small">${esc(f.note)}</span>`]);
    }
    return rows;
  });
  // v0.14.12: how old the visa rules are, next to the rules
  wrapRows("Entry", (c, rows) => {
    const d = topicDate("visa");
    if (d && rows.length) rows.push(["Checked", `<span class="small">Visa rules as of ${esc(niceDate(d))}, from Wikipedia. Ask the embassy before you book.</span>`]);
    return rows;
  });
  // v0.19.2: the code to call a number in the country from abroad
  wrapRows("Practical", (c, rows) => {
    const code = X(c.id).call; if (!code) return rows;
    const i = rows.findIndex(r => r && /^Time zone/.test(r[0])), row = ["Calling code", `+${esc(code)}`];
    if (i < 0) rows.push(row); else rows.splice(i, 0, row);
    return rows;
  });
  // Safety: emergency numbers
  wrapRows("Safety", (c, rows) => {
    const s = X(c.id).sos;
    if (s) {
      // v0.19.2: one number for everything says so, and phones can call a number with a tap
      const one = s.police && !s.ambulance && !s.fire && !/depend/.test(s.note || "");
      const tel = t => (matchMedia("(pointer: coarse)").matches ? esc(t).replace(/\d[\d-]+/g, n => `<a class="tel" href="tel:${n.replace(/-/g, "")}">${n}</a>`) : esc(t));
      const big = [s.police && `${one ? "All emergencies" : "Police"} <strong>${tel(s.police)}</strong>`, s.ambulance && `Ambulance <strong>${tel(s.ambulance)}</strong>`, s.fire && `Fire <strong>${tel(s.fire)}</strong>`].filter(Boolean).join(" · ");
      rows.unshift(["Emergency numbers", `${big || esc(s.note)}${big && s.note ? `<br><span class="small">${tel(s.note)}</span>` : ""}${c.region === "Europe" ? `<br><span class="small">112 works from any phone across Europe.</span>` : ""}`]);
    }
    return rows;
  });
  // Money: calculator, cash, ATMs, QR
  wrapRows("Money", (c, rows) => {
    const x = X(c.id), calc = FXR && calcHtml(c);
    if (calc) rows.splice(1, 0, ["Converter", calc]);
    if (x.cash) rows.push(["Cash or card?", `${esc(CASH[x.cash[0]])}${est}<br><span class="small">${esc(x.cash[1])}</span>`]);
    if (x.atm) rows.push(["ATMs", `${esc(x.atm)}<br><span class="small">Always choose to be charged in the local currency (decline “conversion”).</span>`]);
    if (x.qr) rows.push(["QR and phone pay", esc(x.qr)]);
    return rows;
  });
  // New: getting around and apps
  const around = {
    title: "Apps & getting around", optional: true, rows: c => {
      const x = X(c.id), r = [];
      if (x.airport) r.push([`From the airport (${esc(x.airport[0])})`, esc(x.airport[1])]);
      if (x.ride) r.push(["Ride apps", esc(x.ride)]);
      if (x.apps) r.push(["Useful apps", esc(x.apps)]);
      if (x.ride || x.apps || x.stay) r.push(["Booking a stay", esc(x.stay || REGION_STAY(c))]);
      if (r.length) r.push(["", `<span class="small">Travel Atlas guide, December 2026. Apps and prices change: check before you go.</span>`]);
      return r;
    },
  };
  const events = {
    title: "Festivals & events", optional: true, rows: c => {
      const ev = X(c.id).events;
      if (!ev) return [];
      return ev.map(([m, n]) => [m, esc(n)]);
    },
  };
  const iMoney = Card.SECTIONS.findIndex(s => s.title === "Money");
  Card.SECTIONS.splice(iMoney + 1, 0, around, events);

  // ---- every time zone (v0.7): big countries list all their zones -------------------------
  const zonesOf = c => { const z = TZS[c.id]; return z && new Set(z.map(r => r[0])).size > 1 ? z : null; };
  function setupTz() {
    const m = MODES.find(x => x.id === "timezone");
    if (!m || m._x2) return;
    m._x2 = true;
    const ref = () => (window.TZ_REFS || [[1, "Germany"]])[0];
    // v0.9: multi-zone countries show their whole range ("2–11 h ahead"), not only the capital
    const offs = c => { const z = zonesOf(c); return z ? [...new Set(z.map(r => r[0]))].sort((a, b) => a - b) : null; };
    const span = (a, b, name) => {
      const f = h => TZ.fmt(Math.abs(h)).slice(1), side = h => (h > 0 ? `${f(h)} h ahead of` : h < 0 ? `${f(h)} h behind` : "same time as");
      if (a > 0) return `${f(a)}–${f(b)} h ahead of ${name}`;
      if (b < 0) return `${f(b)}–${f(a)} h behind ${name}`;
      return `from ${side(a)} to ${side(b)} ${name}`.replace(" as to ", " to ").replace(/ (ahead of|behind) to /, " $1 to ");
    };
    m.rangeText = c => { const o = offs(c), [h, n] = ref(); return o ? `UTC${TZ.fmt(o[0])} to UTC${TZ.fmt(o[o.length - 1])} · ${span(o[0] - h, o[o.length - 1] - h, n)}` : null; };
    // a getter/setter, so the wrapper survives when profile.js later swaps in its own value() for the home country
    let val = m.value;
    const wrapped = c => { const o = offs(c); return o ? `${m.rangeText(c)} · ${o.length} time zones` : val(c); };
    Object.defineProperty(m, "value", { configurable: true, get: () => wrapped, set: f => { val = f; } });
    // v0.9: clearly different colours. Cool hues behind, warm hues ahead, and every second hour
    // light/dark so two neighbouring zones never look alike.
    // v0.9 (Malte picked): "Calm" = light-to-dark ramp, blue behind and yellow-red ahead (default);
    // "Clearer zones" = wider warm range with every other hour light/dark, so neighbouring zones stand apart.
    const PAL = {
      calm: d => (d === 0 ? "#f2efe6" : d < 0 ? d3.interpolateBlues(0.2 + 0.8 * Math.min(1, -d / 12)) : d3.interpolateYlOrRd(0.15 + 0.85 * Math.min(1, d / 12))),
      clear: d => {
        if (d === 0) return "#52a86b";
        const a = Math.abs(d), odd = Math.floor(a) % 2 === 1;
        const hue = d < 0 ? 185 + (a - 1) * 9.5 : 50 - (d - 1) * 13;
        return d3.hsl((hue + 360) % 360, d < 0 ? 0.55 : 0.72, odd ? 0.68 : 0.45).formatHex();
      },
    };
    let pal = (() => { try { return localStorage.getItem("atlas.tzpal") === "clear" ? "clear" : "calm"; } catch { return "calm"; } })();
    const shadeOf = d => PAL[pal](d);
    m.shadeOf = shadeOf;
    m.shade = c => (c.utc_jan == null ? null : shadeOf(c.utc_jan - ref()[0]));
    // legend rows keep the groups; each swatch shows the hours inside the group as stripes
    const GROUP_H = { 0: [-12, -9], 1: [-8, -4], 2: [-3, -1], 3: [0, 0], 4: [1, 4], 5: [5, 7], 6: [8, 14] };
    const paintLegend = () => {
      for (const l of m.legend) {
        const [a, b] = GROUP_H[l.key] || [0, 0], hs = d3.range(a, b + 1), w = 100 / hs.length;
        l.color = hs.length === 1 ? shadeOf(a) : `linear-gradient(90deg,${hs.map((h, i) => `${shadeOf(h)} ${i * w}% ${(i + 1) * w}%`).join(",")})`;
      }
      m.header = `<div class="seg" role="group" aria-label="Colours">${[["calm", "Calm"], ["clear", "Clearer zones"]].map(([k, t]) =>
        `<button type="button" data-tzpal="${k}" class="${k === pal ? "on" : ""}" aria-pressed="${k === pal}">${t}</button>`).join("")}</div>`;
    };
    paintLegend();
    document.addEventListener("click", ev => {
      const b = ev.target.closest?.("[data-tzpal]");
      if (!b || b.dataset.tzpal === pal) return;
      pal = b.dataset.tzpal;
      try { localStorage.setItem("atlas.tzpal", pal); } catch { /* private mode */ }
      paintLegend();
      window.APP?.refresh();
    });
    m.note = "Every time zone in use, in January. Countries with several zones are split along the real zone borders; hover an area to see its own time. Summer time shifts some by an hour (see the card). Zone borders: timezone-boundary-builder (ODbL).";
  }
  wrapRows("Practical", (c, rows) => {
    const z = zonesOf(c);
    if (!z) return rows;
    const ref = (window.TZ_REFS || [[1, "Germany"]])[0];
    // v0.15.5: one line per zone, details below it. The home country is named once, in the summary above the list.
    const list = z.map(([j, jl, , share]) => {
      const more = [share >= 0.01 ? `${Math.round(share * 100)}% of the land` : "", jl !== j ? `${window.TZ_SUMMER ? "Nov–Mar" : "Apr–Oct"}:\u00a0${TZ.utc(jl)}` : ""].filter(Boolean).join(" · ");
      return `<li>${TZ.utc(j)} · ${TZ.diff(j, ref[0], "").replace(/( of| as)? $/, "")}${more ? `<span class="small">${more}</span>` : ""}</li>`;
    }).join("");
    return rows.map(r => (r && r[0] === "Time zone" ? ["Time zones", `${new Set(z.map(r => r[0])).size} zones · ${esc(MODES.find(x => x.id === "timezone").rangeText?.(c) || "").replace(" · ", "<br>")}<br><span class="small">Capital ${TZ.utc(c.utc_jan)}</span><ul class="zones">${list}</ul>`] : r));
  });

  // ---- travel advice by nationality ------------------------------------------------------
  // One 4-level scale for every government (data/risk.json, built by scripts/build_risk.py).
  // Germany's Auswärtiges Amt: formal warnings and "advised against" from data/advice-de.json, refreshed every day (scripts/update_advice_de.py).
  const LV = {
    1: { label: "Normal precautions", color: "var(--visa-free)" },
    2: { label: "Increased caution, or avoid some areas", color: "#f2c14e" },
    3: { label: "Avoid non-essential travel", color: "#e8823a" },
    4: { label: "Do not travel", color: "var(--visa-req)" },
  };
  const SRC_OF = { DEU: "de", GBR: "uk", USA: "us", CAN: "ca", AUS: "au", NLD: "nl" };
  const DE_META = { name: "German Foreign Office (Auswärtiges Amt)", flag: "🇩🇪", url: "https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/10.2.8Reisewarnungen" };
  const srcMeta = s => (s === "de" ? DE_META : RISKS?.meta?.[s]);
  const sources = () => ["de", ...Object.keys(RISKS?.risk || {})];
  function autoSrc() {
    for (const pp of P().passports || []) if (SRC_OF[pp] && (SRC_OF[pp] === "de" || RISKS?.risk?.[SRC_OF[pp]])) return SRC_OF[pp];
    return "de";
  }
  const curSrc = () => (sources().includes(P().riskSrc) ? P().riskSrc : autoSrc());
  const DE_LV = { none: [1, 0], partial: [2, 1], warning: [4, 0] };
  function adviceOf(c, s = curSrc()) {
    if (s === "de") return !c.risk_de ? null : c.risk_de !== "warning" && DE_ADV[c.id] ? [3, c.risk_de === "partial" ? 1 : 0] : DE_LV[c.risk_de] || null;
    return RISKS?.risk?.[s]?.[c.id] || null;
  }
  const DE_TEXT = { strong: "Travel strongly advised against", all: "Travel advised against", some: "Non-essential travel advised against" };
  // what Germany says, in words: level 3 is not a formal warning, and can come on top of a partial one
  function deText(c, a = adviceOf(c, "de")) {
    if (a[0] !== 3) return a[0] === 4 ? "Travel warning" : a[0] === 2 ? "Partial travel warning for some regions" : "No formal travel warning";
    const t = DE_TEXT[DE_ADV[c.id][0]];
    return a[1] ? `Partial travel warning for some regions, ${t[0].toLowerCase() + t.slice(1)} in the rest` : t;
  }
  const niceDate = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const topicDate = t => (window.DATA_META?.sources || []).find(x => x.topic === t)?.asOf;
  const adviceDate = (c, s) => (s === "de" ? (adviceOf(c, s)?.[0] === 3 && DE_ADV[c.id]?.[1]) || DE_DATE || topicDate("risk") : RISKS?.meta?.asOf);
  const homeOf = s => Object.keys(SRC_OF).find(k => SRC_OF[k] === s);
  // v0.10: the strictest level any other government gives (for "no German warning, but ..." hints)
  const stricter = (c, s = curSrc()) => Math.max(0, ...sources().filter(x => x !== s && x !== "de").map(x => adviceOf(c, x)?.[0] || 0));
  function setupRisk() {
    const m = MODES.find(x => x.id === "risk");
    if (!m || !window.COUNTRIES) return;
    for (const c of Object.values(COUNTRIES)) c.risk_de = DE_LEVELS[c.id] ?? c.risk_de ?? c.risk ?? null;   // the daily file wins over countries.json
    const s = curSrc(), meta = srcMeta(s), home = homeOf(s);
    const fallback = !Object.values(SRC_OF).includes(SRC_OF[P().passports?.[0]]) && !P().riskSrc;
    m.title = `Travel advice · ${meta.flag} ${meta.name}`;
    if (s === "de") {
      // v0.10: Germany says warning / partial warning / advised against / nothing. "Nothing" is not "normal precautions":
      // some countries have no German advice against travel while others say "do not travel".
      m.legend = [{ key: "4", label: "Travel warning", color: LV[4].color }, { key: "3", label: "Travel, or non-essential travel, advised against", color: LV[3].color }, { key: "2", label: "Partial travel warning (some regions)", color: LV[2].color },
        { key: "1s", label: "No German warning, but other governments advise against travel", color: "#f0c3a6" },
        { key: "1", label: "No formal travel warning", color: LV[1].color }, { key: "home", label: "Their own country", color: "var(--land-empty)" }];
      m.classify = c => { if (c.id === home) return "home"; const a = adviceOf(c); if (!a) return null; return a[0] === 1 && stricter(c) >= 3 ? "1s" : String(a[0]); };
      m.value = c => { const a = adviceOf(c); if (c.id === home) return "Home country"; if (!a) return null;
        const st = a[0] === 1 ? stricter(c) : 0;
        return deText(c, a) + (st >= 3 ? ` · others: level ${st}` : ""); };
    } else {
      m.legend = [4, 3, 2, 1].map(l => ({ key: String(l), label: LV[l].label, color: LV[l].color }))
        .concat([{ key: "home", label: "Their own country", color: "var(--land-empty)" }]);
      m.classify = c => (c.id === home ? "home" : adviceOf(c) ? String(adviceOf(c)[0]) : null);
      m.value = c => { const a = adviceOf(c); return c.id === home ? "Home country" : a ? LV[a[0]].label + (a[1] ? " (some regions worse)" : "") : null; };
    }
    m.note = `Advice for travellers from ${meta.flag} ${esc(meta.name.replace(/ \(.*/, ""))}${fallback ? " (your passport's government publishes no open data, so this is shown instead)" : ""}. ` +
      `Hatched areas: regions where the UK Foreign Office advises against all (red) or all but essential (orange) travel. Change the government below. Other governments: ${sources().filter(x => x !== s).map(x => srcMeta(x).flag).join(" ")}. ` +
      `${s === "de" ? "" : `Source: ${esc(meta.name)}, ${esc(RISKS.meta.licence || meta.licence || "")} ${esc(RISKS.meta.asOf)}.`}`.trim();
    m.footer = `<label class="risk-src small">Advice from <select data-risksrc>${sources().map(x => `<option value="${x}" ${x === s ? "selected" : ""}>${srcMeta(x).flag} ${esc(srcMeta(x).name.replace(/ \(.*/, ""))}</option>`).join("")}</select></label>`;
    m.short = s === "de" ? c => adviceOf(c)?.[0] === 3 && [DE_ADV[c.id][0] === "some" ? "Only if needed" : "Advised against", adviceOf(c)[1] ? "warning for some regions" : ""] : () => null;
    // badges and trip checklist use c.risk (none / partial / essential / advised / warning)
    for (const c of Object.values(COUNTRIES)) {
      const a = adviceOf(c);
      c.risk = c.id === home ? "home" : !a ? null : a[0] === 1 ? "none" : a[0] === 2 ? "partial" : a[0] === 3 ? (s === "de" && DE_ADV[c.id][0] !== "some" ? "advised" : "essential") : "warning";
    }
  }
  document.addEventListener("change", ev => {
    const sel = ev.target.closest("[data-risksrc]");
    if (!sel) return;
    P().riskSrc = sel.value; PROFILE.save(); setupRisk(); APP.refresh();
  });
  const asOf = d => (d ? `<br><span class="small">As of ${esc(niceDate(d))}. Advice can change any day.</span>` : "");
  wrapRows("Safety", (c, rows) => {
    if (!RISKS) return rows;
    rows = rows.filter(r => !r || !["Auswärtiges Amt", "Details"].includes(r[0]));
    const s = curSrc(), meta = srcMeta(s), a = adviceOf(c);
    const i = rows.findIndex(r => r && r[0] === "Emergency numbers") + 1;
    const others = sources().filter(x => x !== s).map(x => { const o = adviceOf(c, x); return o ? `<span title="${esc(srcMeta(x).name)}: ${esc(LV[o[0]].label)}">${srcMeta(x).flag} <span class="lv lv${o[0]}">${o[0]}</span></span>` : ""; }).filter(Boolean).join(" ");
    rows.splice(i, 0,
      [`${meta.flag} Travel advice`, c.id === homeOf(s) ? "Home country of this advice" : a ? (s === "de"
        // v0.10: German advice has no numbers, only warning / partial warning / none
        ? `${a[0] > 1 ? `<span class="lv lv${a[0]}">!</span> ` : ""}${esc(deText(c, a))}${a[0] === 3 && DE_ADV[c.id][2] ? `<br><span class="small">${esc(DE_ADV[c.id][2])}</span>` : ""}` +
          (a[0] === 1 && stricter(c) >= 3 ? `<br><span class="small warn-hint">Other governments are much stricter here (up to level ${stricter(c)}, “${esc(LV[stricter(c)].label.toLowerCase())}”). Germany advises against travel less often: read the safety notes before you go.</span>` : "")
        : `<span class="lv lv${a[0]}">${a[0]}</span> ${esc(LV[a[0]].label)}${a[1] ? `<br><span class="small">Some regions have stricter advice. Read which ones before you go.</span>` : ""}`) +
        `<br><a href="${esc(meta.url)}" target="_blank" rel="noopener">${esc(meta.name)} ↗</a>` + asOf(adviceDate(c, s)) : "No data"],
      ["Areas to avoid", REGIONS[c.id] ? `<ul class="areas">${REGIONS[c.id].map(([lv, t]) => `<li><span class="lv lv${lv}">${lv}</span> ${esc(t)}</li>`).join("")}</ul>` +
        `<span class="small">UK Foreign Office (FCDO), summarised. 4 = no travel, 3 = essential travel only. Shaded on the travel-warnings map where the area is a whole province.</span>` : null],
      ["Other governments", others ? `${others}<br><span class="small">1 normal · 2 caution or some areas · 3 avoid non-essential travel · 4 do not travel</span>` : null]);
    return rows;
  });

  // v0.15: one set of line icons for the ⋮ menu and the card
  const ico = d => `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICO = {
    share: ico('<circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
    more: ico('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>'),
    compare: ico('<rect x="4" y="5" width="6.5" height="14" rx="1.5"/><rect x="13.5" y="5" width="6.5" height="14" rx="1.5"/>'),
    size: ico('<path d="M4 9V4h5M20 15v5h-5M4 4l6.5 6.5M20 20l-6.5-6.5"/>'),
    check: ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    map: ico('<path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>'),
    quiz: ico('<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.5a2.4 2.4 0 1 1 3.5 2.2c-.8.4-1.2.9-1.2 1.8"/><path d="M12 16.5v.1"/>'),
    dice: ico('<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M9 9v.1M15 15v.1M15 9v.1M9 15v.1"/>'),
    sun: ico('<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>'),
    edit: ico('<path d="M5 19l1-4L16 5l3 3L9 18z"/>'),
    picture: ico('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.7" cy="9.6" r="1.6"/><path d="M4 17l4.6-4 3.2 2.7 4.2-4.2 4.3 4"/>'),
    download: ico('<path d="M12 4v11M7.5 10.8L12 15.3l4.5-4.5M4.5 19.8h15"/>'),
    gear: ico('<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2"/><circle cx="9" cy="16.5" r="2"/>'),
    info: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.1"/>'),
  };
  // the card's … menu closes when you tap elsewhere or pick something
  document.addEventListener("click", ev => document.querySelectorAll(".c-more[open]").forEach(d => { if (!ev.target.closest?.(".c-more > summary")) d.open = false; }));
  document.addEventListener("toggle", ev => { if (ev.target.matches?.(".c-more[open]") && ["mini", "peek"].includes(window.SHEET?.state)) SHEET.snap("half"); }, true);

  // ---- card actions: plan a trip, share this country -----------------------------------
  // v0.9: the "Next visits" feature is hidden for now (Malte); the code stays for a later version
  const TRIPS_ON = false;
  const trips = () => (P().trips ||= []);
  const tripOf = id => trips().find(t => t.id === id);
  function actions(c) {
    const t = tripOf(c.id);
    return `<div class="c-acts">
      ${TRIPS_ON ? `<button type="button" class="btn ${t ? "on" : ""}" data-x2="trip" data-id="${c.id}">${t ? "★ On your list" : "☆ I'm going here"}</button>
      ${t ? `<button type="button" class="btn" data-x2="trips">What to know</button>` : ""}` : ""}
      ${PROFILE.badge(c)}
      <button type="button" class="c-ico" data-x2="share" data-id="${c.id}" title="Share this country" aria-label="Share this country">${ICO.share}</button>
      <details class="c-more"><summary class="c-ico" title="More" aria-label="More">${ICO.more}</summary><div>
        ${window.COMPARE ? `<button type="button" data-compare="${c.id}">${ICO.compare}Compare</button>` : ""}
        <button type="button" data-truesize="${c.id}" title="Drag it over the map and compare">${ICO.size}True size</button>
        <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.name)}" target="_blank" rel="noopener">${ICO.map}Google Maps ↗</a></div></details></div>`;
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-x2]");
    if (!b) return;
    const act = b.dataset.x2, id = b.dataset.id;
    if (act === "trip") {
      if (tripOf(id)) P().trips = trips().filter(t => t.id !== id); else trips().push({ id, date: "" });
      PROFILE.save(); updateTripsBtn(); APP.refresh();
      if (tripOf(id)) openTrips(id);
    }
    if (act === "trips") openTrips(id);
    if (act === "share") {
      const c = C(id), url = location.origin + location.pathname + `#mode=${APP.state.mode.id}&c=${id}`;
      const text = `${c.flag || ""} ${c.name} on Travel Atlas`;
      if (navigator.share) { try { await navigator.share({ title: text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(url); window.V10?.toast("Link copied"); } catch { prompt("Copy this link:", url); }
    }
  });

  // ---- trip planner ---------------------------------------------------------------------
  function checklist(c, date) {
    const x = X(c.id), items = [], when = date ? new Date(date + "T12:00:00") : null;
    const before = d => (when ? fmtDay(new Date(when.getTime() - d * 864e5)) : null);
    const pps = window.PASSPORT_ROWS || [];
    const keys = pps.map(([pp]) => VISA.key(c[`visa_${pp}`]));
    const best = pps.length ? pps[keys.findIndex(k => k === "free")] || pps[keys.findIndex(k => k === "easy")] || pps[0] : null;
    if (best) {
      const v = c[`visa_${best[0]}`], k = VISA.key(v);
      const txt = `${best[1]} passport: ${VISA.text(v)}`;
      if (k === "home") items.push(["ok", "Entry", "Your own passport's country."]);
      else if (k === "free") items.push(["ok", "Visa", txt]);
      else if (k === "easy") items.push(["todo", "Visa", txt + (v.status === "eta" ? ". Apply online before you fly." : ". Have cash for the fee.")]);
      else if (k === "evisa") items.push(["todo", "Visa", txt + `. Apply online, ideally 2–3 weeks before${when ? ` (by ${before(21)})` : ""}.`]);
      else if (k === "required") items.push(["warn", "Visa", txt + `. Contact the embassy early${when ? ` (start by ${before(42)})` : ""}.`]);
    }
    const free = keys.some(k => k === "free" || k === "easy");
    for (const f of x.forms || []) {
      if (f.kind === "eta" && !free) continue;
      const due = f.days ? (when ? `Fill in from ${before(f.days)}` : `Opens ${f.days} days before arrival`) : (when ? `Do it by ${before(7)}` : "Do it before you fly");
      let note = f.note;
      if (f.kind === "eta" && c.visited) note += " You've been here before: if your last authorisation is still valid, you may not need a new one.";
      items.push(["todo", f.kind === "eta" ? "Before you fly" : "Arrival form", `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)} ↗</a> · ${esc(due)}. <span class="small">${esc(note)}</span>`]);
    }
    const a = RISKS && adviceOf(c);
    if (a && a[0] > 1) items.push(["warn", "Safety", `${esc(srcMeta(curSrc()).name)}: ${curSrc() === "de" ? esc(deText(c, a)) : esc(LV[a[0]].label) + (a[1] ? " (stricter in some regions)" : "")}. Read the advice before you go.`]);
    else if (!RISKS && c.risk && c.risk !== "none") items.push(["warn", "Safety", `${esc(RISK.info[c.risk].long)}. Read the advice and avoid the regions it names.`]);
    if (c.plug_fit_de && c.plug_fit_de !== "yes") items.push([c.plug_fit_de === "adapter" ? "warn" : "todo", "Plugs", `${esc(PLUG.text[c.plug_fit_de])} (sockets: ${esc((c.plugs || []).join(", "))}).`]);
    if (c.voltage && c.voltage < 200) items.push(["todo", "Voltage", `${c.voltage} V: check your chargers say 100–240 V.`]);
    if (c.vax_required?.length) items.push(["warn", "Vaccines", `Certificate needed: ${esc(c.vax_required.join(", "))}.`]);
    if (c.vax_high?.length) items.push(["todo", "Vaccines", `Highly recommended: ${esc(c.vax_high.join(", "))}. See a travel doctor 4–8 weeks before${when ? ` (by ${before(42)})` : ""}.`]);
    if (c.malaria) items.push(["todo", "Malaria", c.malaria === "all" ? "Preventive medicine advised throughout." : "Preventive medicine advised in some areas."]);
    if (x.cash) items.push([x.cash[0] === "high" ? "todo" : "ok", "Money", `${esc(CASH[x.cash[0]])}. ${esc(x.cash[1])}${x.atm ? " " + esc(x.atm) : ""}`]);
    if (x.sos) items.push(["ok", "Emergency", ["police", "ambulance", "fire"].filter(k => x.sos[k]).map(k => `${k} ${esc(x.sos[k])}`).join(" · ") || esc(x.sos.note)]);
    if (c.drive === "left") items.push(["ok", "Driving", "Traffic drives on the left."]);
    return items;
  }
  function ics(c, date) {
    const when = new Date(date + "T12:00:00");
    const day = d => { const t = new Date(when.getTime() - d * 864e5); return t.toISOString().slice(0, 10).replace(/-/g, ""); };
    const ev = [[0, `Arrival in ${c.name}`, "Have a great time!"]];
    for (const f of X(c.id).forms || []) ev.push([f.days || 7, `${c.name}: ${f.name}`, `${f.note} ${f.url}`]);
    const k = (window.PASSPORT_ROWS || []).map(([pp]) => VISA.key(c[`visa_${pp}`]));
    if (k.length && !k.some(x => x === "free" || x === "easy" || x === "home")) ev.push([21, `${c.name}: apply for your visa`, "Check the visa rules for your passport."]);
    if (c.vax_high?.length || c.vax_required?.length) ev.push([42, `${c.name}: see a travel doctor`, `Vaccines: ${[...(c.vax_required || []), ...(c.vax_high || [])].join(", ")}`]);
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Travel Atlas//Explore 2//EN"];
    ev.forEach(([d, s, desc], i) => {
      const a = day(d), b = new Date(when.getTime() - (d - 1) * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
      lines.push("BEGIN:VEVENT", `UID:${c.id}-${date}-${i}@travel-atlas`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
        `DTSTART;VALUE=DATE:${a}`, `DTEND;VALUE=DATE:${b}`, `SUMMARY:${s.replace(/[,;]/g, "\\$&")}`, `DESCRIPTION:${desc.replace(/[,;]/g, "\\$&")}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT9H", `DESCRIPTION:${s.replace(/[,;]/g, "\\$&")}`, "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    a.download = `visit-${c.name.toLowerCase().replace(/[^a-z]+/g, "-")}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function openTrips(focus) {
    let dlg = document.getElementById("trips");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "trips"; dlg.className = "x2-dialog wide"; document.body.appendChild(dlg); }
    const list = trips().filter(t => C(t.id)).sort((a, b) => (a.date || "9") < (b.date || "9") ? -1 : 1);
    const ICON = { ok: "✓", todo: "○", warn: "⚠" };
    dlg.innerHTML = `<div class="settings trips">
      <button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2>Your next visits</h2>
      ${list.length ? "" : `<p class="small">Open a country and tap “☆ I'm going here” to add it. You'll get a checklist with visa, arrival forms, plugs, vaccines and reminders.</p>`}
      ${list.map(t => { const c = C(t.id); return `<section class="trip ${t.id === focus ? "focus" : ""}" data-id="${t.id}">
        <header><h3>${c.flag || ""} ${esc(c.name)}</h3>
          <div class="when"><label class="small">Arrival <input type="date" value="${esc(t.date)}" min="${new Date().toISOString().slice(0, 10)}" data-date></label>
            ${t.date ? `<strong class="small">${esc(fmtDay(new Date(t.date + "T12:00:00")))}</strong>` : ""}
            <span class="quick">${[[7, "In a week"], [14, "In 2 weeks"], [30, "In a month"], [90, "In 3 months"]].map(([d, l]) => `<button type="button" class="chip" data-in="${d}">${l}</button>`).join("")}</span></div>
          <button type="button" class="btn" data-ics ${t.date ? "" : "disabled title='Set a date first'"}>Add reminders to calendar</button>
          <button type="button" class="link" data-remove>Remove</button></header>
        <div class="visit-tiles">${checklist(c, t.date).map(([k, h, txt]) => `<div class="vt ${k}"><b>${esc(h)}</b><div>${txt}</div></div>`).join("")}</div>
      </section>`; }).join("")}
      <p class="small">Saved only on this device. The calendar file goes straight to your calendar app; nothing is sent to us.</p></div>`;
    dlg.querySelector("[data-close]").onclick = () => dlg.close();
    dlg.querySelectorAll(".trip").forEach(sec => {
      const t = tripOf(sec.dataset.id);
      sec.querySelector("[data-date]").onchange = e => { t.date = e.target.value; PROFILE.save(); openTrips(t.id); };
      sec.querySelectorAll("[data-in]").forEach(b => b.onclick = () => {
        const d = new Date(Date.now() + b.dataset.in * 864e5);
        t.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        PROFILE.save(); openTrips(t.id);
      });
      sec.querySelector("[data-ics]").onclick = () => t.date && ics(C(t.id), t.date);
      sec.querySelector("[data-remove]").onclick = () => { P().trips = trips().filter(x => x !== t); PROFILE.save(); updateTripsBtn(); APP.refresh(); openTrips(); };
    });
    if (!dlg.open) dlg.showModal();
    dlg.querySelector(".trip.focus")?.scrollIntoView({ block: "nearest" });
  }
  function updateTripsBtn() {
    const b = document.getElementById("trips-btn");
    if (b) b.innerHTML = `Next visits${trips().length ? ` <span class="count-pill">${trips().length}</span>` : ""}`;
  }

  // ---- Visited (v0.7): your travels as a page of its own -----------------------------------
  const CONTINENTS = ["Europe", "Asia", "Africa", "Americas", "Oceania"];
  function visitedSummary() {
    const all = Object.values(window.COUNTRIES || {}), mine = new Set(P().visited || []);
    const by = CONTINENTS.map(r => {
      const cs = all.filter(c => c.region === r);
      return { r, total: cs.length, seen: cs.filter(c => mine.has(c.id)).sort((a, b) => a.name.localeCompare(b.name)) };
    });
    return { total: all.length, n: [...mine].filter(id => C(id)).length, by };
  }
  // v0.16: territories ticked on their own (Settings) come after the countries and don't change their number
  const terrs = () => window.TERR?.visitedParts() || [];
  const terrCount = n => `${n} ${n === 1 ? "territory" : "territories"}`;
  const listHash = () => "#visited=" + (P().visited || []).join(".") + (terrs().length ? "&territories=" + terrs().join(".") : "");
  function visitedText() {
    const v = visitedSummary(), url = location.origin + location.pathname + listHash(), t = terrs();
    return `I've visited ${v.n} of ${v.total} countries (${Math.round(v.n / v.total * 100)}%).\n\n` +
      v.by.filter(b => b.seen.length).map(b => `${b.r} (${b.seen.length} of ${b.total}): ${b.seen.map(c => c.name).join(", ")}`).join("\n") +
      (t.length ? `\nTerritories (${t.length}): ${t.map(TERR.nameOf).join(", ")}` : "") +
      `\n\nSee them on the map: ${url}`;
  }
  // v0.13: tick countries off in one list instead of opening every card
  let editing = false;
  function tickList(dlg) {
    const mine = new Set(P().visited || []);
    const by = CONTINENTS.map(r => [r, Object.values(COUNTRIES).filter(c => c.region === r).sort((a, b) => a.name.localeCompare(b.name))]);
    dlg.innerHTML = `<div class="settings visited-page">
      <button type="button" class="card-close" data-close aria-label="Close">×</button>
      <h2>Where have you been?</h2>
      <div class="vt-bar"><input type="search" placeholder="Find a country…" aria-label="Find a country"><span class="vt-n"><b>${mine.size}</b> ticked</span><button type="button" class="btn primary" data-done>Done</button></div>
      ${by.map(([r, cs]) => `<section class="vp-cont"><h3>${r}</h3><div class="vt-list">${cs.map(c => `<label data-n="${esc(c.name.toLowerCase())}"><input type="checkbox" value="${c.id}" ${mine.has(c.id) ? "checked" : ""}><span>${c.flag || ""} ${esc(c.name)}</span></label>`).join("")}</div></section>`).join("")}
      ${window.TERR?.separate ? `<section class="vp-cont" data-terr><h3>Territories</h3><div class="vt-list">${TERR.markable().map(k => `<label data-n="${esc(`${TERR.nameOf(k)} ${C(TERR.ownerOf(k)).name}`.toLowerCase())}"><input type="checkbox" data-part="${k}" ${TERR.been(k) ? "checked" : ""}><span>${TERR.flagHtml(k)} ${esc(TERR.nameOf(k))}</span></label>`).join("")}</div></section>` : ""}</div>`;
    const done = () => { editing = false; visited(); };
    dlg.querySelector("[data-done]").onclick = done;
    dlg.querySelector("[data-close]").onclick = () => { editing = false; dlg.close(); };
    const box = dlg.querySelector("input[type=search]");
    box.oninput = () => { const q = box.value.trim().toLowerCase();
      dlg.querySelectorAll(".vt-list label").forEach(l => { l.hidden = !!q && !l.dataset.n.includes(q); });
      dlg.querySelectorAll(".vp-cont").forEach(s => { s.hidden = !s.querySelector("label:not([hidden])"); }); };
    box.onkeydown = ev => {   // type, Enter, next country
      if (ev.key !== "Enter") return;
      const first = box.value.trim() && dlg.querySelector(".vt-list label:not([hidden]) input");
      if (first) { first.click(); box.select(); }
    };
    dlg.querySelectorAll(".vt-list input").forEach(i => i.onchange = () => {
      if (i.dataset.part) { PROFILE.setParts(i.checked ? [...P().parts, i.dataset.part] : P().parts.filter(x => x !== i.dataset.part)); return; }
      i.checked ? mine.add(i.value) : mine.delete(i.value);
      dlg.querySelector(".vt-n b").textContent = mine.size;
      PROFILE.setVisited([...mine]);
    });
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    if (matchMedia("(hover: hover)").matches) box.focus();
  }
  function visited() {
    let dlg = document.getElementById("visited-dlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "visited-dlg"; dlg.className = "x2-dialog wide"; dlg.addEventListener("close", () => { editing = false; }); document.body.appendChild(dlg); }
    if (editing) return tickList(dlg);
    const v = visitedSummary(), pct = Math.round(v.n / v.total * 100), t = terrs(), any = v.n || t.length;
    dlg.innerHTML = `<div class="settings visited-page">
      <button type="button" class="card-close" data-close aria-label="Close">×</button>
      <div class="vp-head">
        <svg class="vp-ring" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" fill="none" stroke="var(--line, #e3ddd2)" stroke-width="12"/>
          <circle cx="60" cy="60" r="50" fill="none" stroke="var(--red, #b8322a)" stroke-width="12" stroke-linecap="round"
            stroke-dasharray="${(pct / 100 * 314.2).toFixed(1)} 314.2" transform="rotate(-90 60 60)"/>
          <text x="60" y="58" text-anchor="middle" font-size="26" font-weight="700">${v.n}</text>
          <text x="60" y="80" text-anchor="middle" font-size="12">of ${v.total}</text></svg>
        <div><h2>You've been to ${v.n} ${v.n === 1 ? "country" : "countries"}${t.length ? ` and ${terrCount(t.length)}` : ""}</h2>
          <p class="small">${pct}% of the world's ${v.total} countries. ${v.n ? "Tap a country to open it on the map." : "Tick the countries you know, or tap “Mark as visited” on any country's card."}</p></div>
      </div>
      <div class="vp-actions">
        <button type="button" class="${v.n ? "" : "main"}" data-vedit>${v.n ? `${ICO.edit}<span>Add or remove</span>` : `${ICO.check}<span>Tick my countries</span>`}</button>
        <button type="button" class="${v.n ? "main" : ""}" data-vpic ${any ? "" : "disabled"}>${ICO.picture}<span>Make a picture</span></button>
        <button type="button" data-vshare ${any ? "" : "disabled"}>${ICO.share}<span>Share my list</span></button>
        <button type="button" data-vdown ${any ? "" : "disabled"}>${ICO.download}<span>Download as text</span></button>
        <button type="button" data-vmap>${ICO.map}<span>Show on the map</span></button>
      </div>
      <p class="small vp-msg" data-vmsg role="status"></p>
      ${v.by.map(b => `<section class="vp-cont"><h3>${b.r} <span class="small">${b.seen.length} of ${b.total}</span></h3>
        <div class="vp-bar"><span style="width:${(b.seen.length / b.total * 100).toFixed(1)}%"></span></div>
        <div class="vp-chips">${b.seen.map(c => `<button type="button" class="chip" data-go="${c.id}">${c.flag || ""} ${esc(c.name)}</button>`).join("") || `<span class="small">None yet</span>`}</div></section>`).join("")}
      ${t.length ? `<section class="vp-cont"><h3>Territories <span class="small">${t.length}</span></h3><div class="vp-chips">${t.map(k => `<button type="button" class="chip" data-gopart="${k}">${TERR.flagHtml(k)} ${esc(TERR.nameOf(k))}</button>`).join("")}</div></section>` : ""}
      <p class="small">Saved only on this device. <button type="button" class="link" data-vclear ${any ? "" : "hidden"}>Clear my list</button></p></div>`;
    const msg = dlg.querySelector("[data-vmsg]");
    dlg.querySelector("[data-close]").onclick = () => dlg.close();
    dlg.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { dlg.close(); APP.select(b.dataset.go, { zoomIn: true }); });
    dlg.querySelectorAll("[data-gopart]").forEach(b => b.onclick = () => { dlg.close(); APP.select(TERR.ownerOf(b.dataset.gopart), { zoomIn: true, part: b.dataset.gopart }); });
    dlg.querySelector("[data-vedit]").onclick = () => { editing = true; visited(); };
    dlg.querySelector("[data-vpic]").onclick = () => { dlg.close(); EXPLORE.poster(); };
    dlg.querySelector("[data-vshare]").onclick = async () => {
      const text = visitedText();
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "My travels", text }); return; } catch (e) { if (e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text); msg.textContent = "Copied: your list, the count and a link."; } catch { msg.textContent = "Copy failed. Use Download instead."; }
    };
    dlg.querySelector("[data-vdown]").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([visitedText()], { type: "text/plain" }));
      a.download = "my-countries.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    dlg.querySelector("[data-vmap]").onclick = () => { dlg.close(); APP.setMode("visited"); };
    dlg.querySelector("[data-vclear]").onclick = () => { if (confirm("Clear your visited list on this device?")) { P().parts = []; PROFILE.setVisited([]); visited(); } };
    if (!dlg.open) dlg.showModal();
  }

  // from Settings: the list of ticks, at its last section
  function tickTerritories() {
    editing = true; visited();
    document.querySelector("#visited-dlg [data-terr]")?.scrollIntoView();
  }

  // ---- About / Privacy / Sources ---------------------------------------------------------
  function about(tab = "about") {
    let dlg = document.getElementById("about");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "about"; dlg.className = "x2-dialog wide"; document.body.appendChild(dlg); }
    const src = [...(window.DATA_META?.sources || []).map(s => (DE_DATE && s.topic === "risk" ? { ...s, asOf: DE_DATE } : s)).map(s => `${esc(s.source)}${s.asOf ? ` (${esc(s.asOf)})` : ""}`),
      ...Object.values(META.sources || {}).map(esc), FXR ? `Exchange rates: ${esc(FXR.source)}, ${esc(FXR.date)}` : ""].filter(Boolean);
    dlg.innerHTML = `<div class="settings about">
      <button type="button" class="card-close" data-close aria-label="Close">×</button>
      <nav class="tabs">${["about", "privacy", "sources"].map(t => `<button type="button" data-tab="${t}" class="${t === tab ? "on" : ""}">${{ about: "About", privacy: "Privacy", sources: "Sources" }[t]}</button>`).join("")}</nav>
      <section data-pane="about" ${tab === "about" ? "" : "hidden"}>
        <h2>Travel Atlas</h2>
        <p>Colour the world by what matters for your next visit: visa rules for your passport, safety, budget, weather, plugs and more. Tap any country for its card.</p>
        <p class="small">Values marked <span class="estimate">Estimate</span> are researched, not official. Always check official sources before you travel.</p>
        <p>Questions or ideas? Write to me on <a href="https://www.instagram.com/cestmalte/" target="_blank" rel="noopener">Instagram</a> or <a href="https://wa.me/4915771808717" target="_blank" rel="noopener">WhatsApp</a>.</p>
        <p class="small"><a href="/impressum/">Legal notice (Impressum)</a></p>
        <p class="small"><button type="button" class="link" data-malte>${V10.isMalte() ? "Leave Malte's map" : "Malte's map"}</button></p>
      </section>
      <section data-pane="privacy" ${tab === "privacy" ? "" : "hidden"}>
        <h2>Your data stays with you</h2>
        <ul class="plain">
          <li>No account, no cookies, no ads.</li>
          <li>Visits are counted anonymously with GoatCounter: that the atlas was opened, which site linked here, which maps were looked at, and the country, language, browser and system. There is no profile of you, and your passports, visited countries and searches are never part of it. You can switch it off under ⋯ → Settings → Your data.</li>
          <li>Your passports, home country, plug type, visited countries, favourite maps and settings are stored only in this browser (localStorage). They are never sent to us or anyone else.</li>
          <li>All data, including exchange rates, is downloaded together with the page. Apart from the visitor count, no outside service is asked anything.</li>
          <li>The site is hosted on GitHub Pages. Like any web host, GitHub receives your IP address when the page loads (see GitHub's privacy statement).</li>
          <li>A shared link contains only what you chose to share (a map view, a country or your visited list).</li>
          <li>Your location is only used if you tap the locate button and allow it. It puts a pin on the map, and the site opens there next time. For that, the place is saved on this device only, rounded to about 10 km, and never sent anywhere. Tap the button again to switch it off and delete it.</li>
        </ul>
        <p class="small"><a href="/privacy/">Full privacy policy (Datenschutzerklärung)</a></p>
        <p><button type="button" class="btn" data-wipe>Delete everything stored on this device</button> <span class="small" data-wiped></span></p>
      </section>
      <section data-pane="sources" ${tab === "sources" ? "" : "hidden"}>
        <h2>Sources</h2><p class="small">Map shapes, place names and physical features: Natural Earth (public domain)<br>City lights: NASA's Scientific Visualization Studio and NASA Earth Observatory<br>The Moon: NASA's Scientific Visualization Studio<br>${src.join("<br>")}</p>
        <p class="small">Licences: visa rules, English speakers and LGBTQ+ laws come from Wikipedia, and democracy scores from V-Dem, both under CC BY-SA 4.0. The data files built from them (in <code>data/</code>) are shared under the same licence, with credit to those sources. World Bank data is CC BY 4.0. Who buys the exports: CEPII, BACI (Etalab Open Licence 2.0). Where people live in every time zone: towns from GeoNames (CC BY 4.0). Exports, favourite drinks, highest points and military spending: CIA World Factbook (public domain). Population since 1950 and its forecast to 2100: United Nations, World Population Prospects 2024 (CC BY 3.0 IGO). National sports: Wikipedia (CC BY-SA 4.0). Historical borders come from <a href="https://github.com/Seshat-Global-History-Databank/cliopatria" target="_blank" rel="noopener">Cliopatria</a> by the Seshat Global History Databank (<a href="https://doi.org/10.1038/s41597-025-04516-9" target="_blank" rel="noopener">Bennett et al. 2025</a>, CC BY 4.0; simplified, with small corrections by us), and climate zones from the Köppen-Geiger map by Beck et al. 2018 (CC BY 4.0). Values marked “Estimate” are our own.</p>
        <p class="small">Capitals, currencies, areas and languages: <a href="https://github.com/mledoze/countries" target="_blank" rel="noopener">mledoze/countries</a>, and time zone borders: <a href="https://github.com/evansiroky/timezone-boundary-builder" target="_blank" rel="noopener">timezone-boundary-builder</a> with data from OpenStreetMap contributors, both under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>. What we made from them is in <code>data/core/countries.json</code> and <code>data/tz.topo.json</code>, free to use under the same licence.</p>
        <p class="small">Travel advice: Auswärtiges Amt; US State Department (public domain); Dutch Foreign Ministry (CC0); Department of Foreign Affairs and Trade’s Smartraveller website, www.smartraveller.gov.au (CC BY 4.0, put on our own scale). Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener">Open Government Licence v3.0</a>. Contains information licensed under the <a href="https://open.canada.ca/en/open-government-licence-canada" target="_blank" rel="noopener">Open Government Licence – Canada</a>.</p>
        <p class="small">Human Development Index: UNDP (CC BY 3.0 IGO). Corruption: Source: Transparency International (CC BY 4.0). Religion: Pew Research Center, which bears no responsibility for the analyses or interpretations of the data presented here. Wind: contains modified Copernicus Climate Change Service information; neither the European Commission nor ECMWF is responsible for any use of it. States and regions: US Census Bureau, BEA, CDC and FBI; © Statistisches Bundesamt (Destatis) and the statistical offices of the German states; Insee (Licence Ouverte 2.0); Eurostat (CC BY 4.0); ONS, Scottish Government and PSNI (OGL v3.0); House of Commons Library (Open Parliament Licence); statistics offices of China and India; rounded and converted by us. Descriptions of historical states: written by us, facts checked with Wikipedia.</p>
        <p class="small">Flags: <a href="flags/LICENSE-flag-icons.txt" target="_blank" rel="noopener">flag-icons</a> (MIT). Code: <a href="vendor/LICENSES.txt" target="_blank" rel="noopener">D3 and TopoJSON</a> (ISC).</p>
      </section></div>`;
    dlg.querySelector("[data-close]").onclick = () => dlg.close();
    dlg.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => {
      dlg.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x === b));
      dlg.querySelectorAll("[data-pane]").forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
    });
    dlg.querySelector("[data-malte]").onclick = () => V10.setMalte(!V10.isMalte());
    dlg.querySelector("[data-wipe]").onclick = () => {
      if (!confirm("Delete your passports, visited list, quiz scores and settings from this device?")) return;
      try { Object.keys(localStorage).filter(k => /^(worldmap|explore2|atlas)\./.test(k)).forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
      location.reload();
    };
    if (!dlg.open) dlg.showModal();
  }

  // ---- header: Trips button and a "More" menu for the rarely used controls ----------------
  function header() {
    const bar = document.querySelector(".topbar");
    if (TRIPS_ON) {
      const tb = document.createElement("button");
      tb.id = "trips-btn"; tb.type = "button"; tb.className = "btn"; tb.onclick = () => openTrips();
      bar.appendChild(tb);
      updateTripsBtn();
    }
    const more = document.createElement("div");
    more.className = "more";
    more.innerHTML = `<button type="button" class="btn more-btn" aria-haspopup="true" aria-expanded="false" title="More" aria-label="More"><svg class="dots" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button>
      <div class="more-menu" hidden>
        <button type="button" id="you" data-m="visited">${ICO.check}<span></span><em aria-hidden="true">›</em></button>
        <label id="visited-toggle-wrap">${ICO.map}<span>Show visited</span><input type="checkbox" class="sw-in" id="visited-toggle"></label>
        <hr>
        <button type="button" data-m="compare">${ICO.compare}Compare countries</button>
        <button type="button" data-m="quiz">${ICO.quiz}Quiz</button>
        <button type="button" data-m="surprise">${ICO.dice}Surprise me</button>
        <button type="button" data-m="share">${ICO.share}Share this view</button>
        <hr>
        <div class="more-look" role="group" aria-label="Appearance">${ICO.sun}<span>Appearance</span><div class="more-seg">${[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([k, t]) => `<button type="button" data-look="${k}">${t}</button>`).join("")}</div></div>
        <button type="button" data-m="settings">${ICO.gear}Settings</button>
        <button type="button" data-m="about">${ICO.info}About, privacy and sources</button>
      </div>`;
    bar.appendChild(more);
    const menu = more.querySelector(".more-menu"), btn = more.querySelector(".more-btn");
    const look = () => menu.querySelectorAll("[data-look]").forEach(b => { const on = b.dataset.look === window.THEME?.get(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    const open = o => { if (o) look(); menu.hidden = !o; btn.setAttribute("aria-expanded", o); };
    btn.onclick = ev => {
      ev.stopPropagation();
      // v0.10: only one menu at a time: opening ⋯ closes the map list
      const mp = document.querySelector(".mode-panel"); if (mp && !mp.hidden) document.querySelector(".mode-btn")?.click();
      open(menu.hidden);
    };
    document.addEventListener("click", ev => { if (!more.contains(ev.target)) open(false); });
    document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
    menu.onclick = ev => {
      const l = ev.target.closest("[data-look]")?.dataset.look;
      if (l) { THEME.set(l); look(); return; }
      const m = ev.target.closest("[data-m]")?.dataset.m;
      if (!m) return;
      open(false);
      if (m === "compare") COMPARE.open();
      if (m === "quiz") QUIZ.open();
      if (m === "surprise") EXPLORE.surprise();
      if (m === "share") APP.share();
      if (m === "settings") PROFILE.openSettings();
      if (m === "about") about();
    };
  }

  // ---- after the map is drawn ---------------------------------------------------------------
  function start() {
    for (const c of Object.values(COUNTRIES)) applyPol(c);
    if (RISKS) setupRisk();
    APP.refresh();
    const p = P();
    gotoNext();   // v0.9: no survey at the start any more; interests live in the ⋯ menu
    const warn = dualWarning(p.passports?.[0], p.passports?.[1]);
    if (warn && !sessionStorage.getItem("x2.dualseen")) {
      const bar = document.createElement("div");
      bar.className = "import-bar";
      bar.innerHTML = `<span class="small">${warn}</span><button class="btn" data-a="ok">OK</button>`;
      bar.querySelector("button").onclick = () => { bar.remove(); sessionStorage.setItem("x2.dualseen", "1"); };
      document.body.appendChild(bar);
    }
  }

  header();   // v0.15: at once, because app.js looks for the "Show visited" switch in it

  return { fmtShort: d => fmtDate(d, false), visited, listHash, tickTerritories, ready, dualWarning, recommended, actions, about, openTrips, start, rateOf, homeCode, num, zones: id => TZS[id] || [], get extra() { return EXTRA; } };
})();
