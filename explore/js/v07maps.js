/* v0.7 new maps (data/v07.json, built by scripts/build_v07.py). Loaded after x2.js, before app.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const V = {};
  const v = c => V[c.id] || {};
  const band = (x, cuts) => { let i = 0; while (i < cuts.length && x >= cuts[i]) i++; return String(i); };
  const fmt$ = n => "$" + Math.round(n).toLocaleString("en-US");
  const est = `<span class="estimate">Estimate</span>`;
  const add = [];
  const mode = m => { MODES.push(m); add.push(m); return m; };

  // ---- Economy: GDP per person, PPP ----
  mode({ id: "gdpppp", label: "Wealth per person (PPP)", title: "GDP per person, adjusted for prices (PPP)", filterable: true, greyNoData: true,
    legend: [["0", "Under $5,000", "#e9e2f3"], ["1", "$5,000–15,000", "#c3b2e0"], ["2", "$15,000–30,000", "#9479c7"], ["3", "$30,000–50,000", "#6447a5"], ["4", "Over $50,000", "#3a2470"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => (v(c).gdpppp == null ? null : band(v(c).gdpppp, [5000, 15000, 30000, 50000])),
    value: c => (v(c).gdpppp == null ? null : `${fmt$(v(c).gdpppp)} (${v(c).gdpppp_y})`),
    note: "In international dollars: what the money buys locally, so poorer countries look less poor than at market rates." });

  // ---- Population: how much of the country lives in the capital ----
  mode({ id: "capital", label: "Urban population in the capital", title: "Urban population", listTitle: "Urban population in the capital", filterable: true, greyNoData: true,
    legend: [["0", "Under 5%", "#eef3e6"], ["1", "5–15%", "#c6dba6"], ["2", "15–25%", "#93bf6b"], ["3", "25–40%", "#5a9a3c"], ["4", "Over 40%", "#2d6a1f"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => (v(c).capshare == null ? null : band(v(c).capshare, [5, 15, 25, 40])),
    value: c => (v(c).capshare == null ? null : `${v(c).capshare}% live in ${v(c).capcity}`),
    note: "City area (metro) population of the capital divided by the whole population. Every country counts its city limits differently: treat as rough." });

  // ---- Safety: homicides ----
  mode({ id: "safety", label: "Crime (homicides)", title: "Homicides per 100,000 people", filterable: true, greyNoData: true,
    legend: [["0", "Under 1 · very low", "var(--hom-1)"], ["1", "1–3 · low", "var(--hom-2)"], ["2", "3–10 · medium", "var(--hom-3)"], ["3", "10–20 · high", "var(--hom-4)"], ["4", "Over 20 · very high", "var(--hom-5)"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => (v(c).homicide == null ? null : band(v(c).homicide, [1, 3, 10, 20])),
    value: c => (v(c).homicide == null ? null : `${v(c).homicide} per 100,000 (${v(c).homicide_y})`),
    note: "Homicides are the crime counted most alike everywhere. Most crimes against visitors are theft and scams, which this doesn't show. Some figures are old (year shown)." });

  // ---- Health: tap water ----
  const WATER = { safe: "Safe to drink", mostly: "Usually safe in cities, ask locally", no: "Drink bottled or filtered water" };
  mode({ id: "water", label: "Tap water", title: "Can you drink the tap water?", filterable: true,
    legend: [["safe", WATER.safe, "#2f7fb8"], ["mostly", WATER.mostly, "#9cc6e3"], ["no", WATER.no, "#c9894b"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => v(c).water || null, value: c => (v(c).water ? WATER[v(c).water] : null),
    note: "Our summary of travel health advice. Even where water is safe, old pipes in some buildings can make it taste of chlorine or metal." });

  // ---- Getting around: ride apps ----
  const RIDE_COL = { Grab: "#00b14f", Uber: "var(--uber)", Bolt: "#34d186", DiDi: "#ff7a2f", Careem: "#1b9aaa", "Yandex Go": "#f5c400", Yango: "#e8a800",
    inDrive: "#a4d65e", Gojek: "#5b3f8f", "Kakao T": "#f7e600", Pathao: "#e02b2b" };
  mode({ id: "rides", label: "Ride apps", title: "Main ride-hailing app", filterable: true,
    legend: [...Object.entries(RIDE_COL).map(([key, color]) => ({ key, label: key, color })), { key: "other", label: "Other local app", color: "#9a8f80" }, { key: "none", label: "No app, use taxis", color: "var(--land-empty)" }],
    classify: c => { const r = v(c).ride; return !r ? null : r === "none" ? "none" : RIDE_COL[r] ? r : "other"; },
    value: c => (v(c).ride ? (v(c).ride === "none" ? "No ride app: use taxis" : v(c).ride) : null),
    note: "The app most visitors use. Others often work too (see the card). Our research; covers about 120 countries." });

  // ---- Money: payment apps ----
  const PAYV = { cards: "Cards and phone wallets work", yes: "Local app, visitors can use it", partly: "Local QR app, some foreign wallets work", no: "Local app, for residents only" };
  mode({ id: "pay", label: "Payment apps", title: "How people pay, and can visitors join in?", filterable: true,
    legend: [["cards", PAYV.cards, "#2f7fb8"], ["yes", PAYV.yes, "#1a7a5c"], ["partly", PAYV.partly, "#f1b84e"], ["no", PAYV.no, "#c0573a"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => v(c).pay_v || null, value: c => (v(c).pay ? `${v(c).pay} · ${PAYV[v(c).pay_v]}` : null),
    note: "Main mobile or QR payment system. Our research for about 75 countries; check the card for the details." });

  // ---- Getting in: shared visa areas ----
  const UNION = { schengen: ["Schengen Area", "#2c5aa0"], "schengen-open": ["Open border with Schengen", "#8fb0e0"], ca4: ["CA-4 (Central America)", "#d08b1e"],
    cta: ["Common Travel Area (UK, Ireland)", "#7a3e9d"], eatv: ["East Africa Tourist Visa", "#2f8f5b"], kaza: ["KAZA UNIVISA", "#a0522d"], "union-state": ["Russia–Belarus mutual visas", "#8a8a8a"] };
  const UNOTE = { schengen: "One Schengen visa or visa-free stay (90 days in any 180) covers all 29 countries.", "schengen-open": "No border controls with the Schengen Area; Schengen rules apply in practice.",
    ca4: "One entry covers Guatemala, El Salvador, Honduras and Nicaragua (90 days in total).", cta: "No passport control between the UK and Ireland for their citizens; visitors still need entry for each.",
    eatv: "One USD 100 visa covers Kenya, Uganda and Rwanda for 90 days.", kaza: "One visa covers Zambia and Zimbabwe (and day trips to Botswana).",
    "union-state": "Russia and Belarus recognise each other's visas for most foreigners." };
  mode({ id: "unions", label: "Visa areas", title: "Countries that share one visa or border area", filterable: true, noDataLabel: "Own visa rules", noDataFill: "var(--land-empty)",
    legend: Object.entries(UNION).map(([key, [label, color]]) => ({ key, label, color })),
    classify: c => v(c).union || null, value: c => (v(c).union ? UNION[v(c).union][0] : "Own visa rules"),
    note: "Shared visa or border arrangements that matter to tourists. Countries without colour have their own rules." });

  // ---- Money: shared currencies and pegs ----
  const CUR = { euro: ["Euro area", "#2c5aa0"], "euro-other": ["Uses the euro (outside the euro area)", "#6f93d0"], "eur-peg": ["Tied to the euro", "#a9c1ea"],
    cfa: ["CFA franc (tied to the euro)", "#c6d6f2"], usd: ["Uses the US dollar", "#2f7a3e"], "usd-peg": ["Tied to the US dollar", "#8cc59a"],
    steady: ["Kept steady, not fixed", "#d3e3a4"], basket: ["Tied to a mix of currencies", "#5fa8ad"],
    aud: ["Uses the Australian dollar", "#d08b1e"], "inr-peg": ["Tied to the Indian rupee", "#e1a1c4"], "zar-peg": ["Tied to the South African rand", "#c98b55"],
    "sgd-peg": ["Tied to the Singapore dollar", "#d35f5f"], "gbp-peg": ["Tied to the British pound", "#8a3b52"], other: ["Uses another country's money", "#9d5cc4"],
    own: ["Own currency, floating or managed", "var(--land-empty)"] };
  // whose money it is, where the row alone doesn't say; also for the states a visitor can switch on (js/territories.js)
  const USES = { LIE: "Swiss franc", PSE: "Israeli shekel", CYN: "Turkish lira", ESH: "Moroccan dirham", ABK: "Russian rouble", OSS: "Russian rouble" };
  const curOf = c => v(c).cur || (USES[c.id] ? "other" : c.id === "SOL" || c.id === "TRN" ? "own" : null);
  const curText = c => { const k = curOf(c);
    return USES[c.id] ? `Uses the ${USES[c.id]}` : k === "steady" ? `Kept steady against the ${c.id === "MKD" || c.id === "SRB" ? "euro" : "US dollar"}, not fixed` : k ? CUR[k][0] : null; };
  // v0.22.1, v0.22.2: territories whose money differs from their country's
  const PARTS = {};
  const parts = (key, text, ids) => ids.split(" ").forEach(id => { PARTS[id] = [key, text]; });
  parts("usd-peg", "Tied to the US dollar (about 7.80 per dollar)", "HKG");                       // 7.75-7.85, HKMA
  parts("usd-peg", "Tied to the US dollar, through the Hong Kong dollar", "MAC");                  // 1.03 patacas per Hong Kong dollar, AMCM
  parts("usd-peg", CUR["usd-peg"][0], "BMU CYM ABW CUW SXM AIA MSR");                             // 1, 0.83, 1.79, 1.79, 1.79, 2.70, 2.70 per dollar
  parts("usd", CUR.usd[0], "TCA VGB BES");
  parts("eur-peg", "Pacific franc (tied to the euro)", "PYF NCL WLF");                            // 119.33 per euro
  parts("gbp-peg", "Own pound, always worth one British pound", "FLK SHN GIB JEY GGY IMN");
  parts("other", "Uses the New Zealand dollar", "PCN COK NIU TKL");
  parts("euro-other", "Uses the euro", "XKX"); parts("other", "Uses the Turkish lira", "CYN");     // when the visitor doesn't count them as countries
  mode({ id: "currency", label: "Shared currencies", title: "Shared currencies and currencies tied to another", filterable: true,
    legend: Object.entries(CUR).map(([key, [label, color]]) => ({ key, label, color, keep: key === "gbp-peg" })),   // keep: only territories
    classify: curOf, value: curText, parts: PARTS,
    note: "Tied (pegged) currencies keep a fixed rate, so prices move with the anchor: Denmark's krone follows the euro, the Gulf currencies and the Hong Kong dollar follow the US dollar. Kept steady: no fixed rate is promised, but the rate hardly moved in 2026, so this can change. A mix of currencies: the rate follows several at once, such as the euro and the dollar in Morocco." });

  // ---- Money: USD / EUR accepted ----
  mode({ id: "usdeur", label: "Dollars or euros accepted", title: "Where US dollars or euros are widely accepted", filterable: true, noDataLabel: "Local money only", noDataFill: "var(--land-empty)",
    legend: [["usd", "US dollars widely accepted", "#2f7a3e"], ["usd-t", "US dollars in tourist areas", "#9fd0a8"], ["eur", "Euros widely accepted", "#2c5aa0"],
      ["eur-t", "Euros in tourist areas", "#a9c1ea"], ["both", "Both widely accepted", "#5b4a9e"], ["official", "Official currency is USD or EUR", "#d8d2c8"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => { const x = v(c); if (["usd", "euro", "euro-other"].includes(x.cur)) return "official";
      if (x.usd_ok === "widely" && x.eur_ok === "widely") return "both"; if (x.usd_ok === "widely") return "usd"; if (x.eur_ok === "widely") return "eur";
      if (x.usd_ok) return "usd-t"; if (x.eur_ok) return "eur-t"; return null; },
    value: c => { const x = v(c); return [x.usd_ok && `US dollars: ${x.usd_ok}`, x.eur_ok && `euros: ${x.eur_ok}`].filter(Boolean).join(" · ") || null; },
    note: "Where shops, hotels or tours take dollars or euros. You usually get a poor rate; local money is cheaper. Our research." });

  const fr = MODES.find(m => m.id === "friendly");
  if (fr) {
    const L = ["1 · Cold or wary of visitors", "2 · Reserved", "3 · Polite", "4 · Friendly", "5 · Very warm"];
    fr.legend = fr.legend.map((l, i) => ({ ...l, label: L[i] || l.label }));
    fr.note = "Our estimate of how warmly locals treat foreign visitors, from expat surveys (friendliness of locals) and traveller reports. Not about safety.";
  }
  window.X2_EXTRA_MODES = { ...(window.X2_EXTRA_MODES || {}), Economy: ["gdpppp"], Population: ["capital"], Safety: ["safety"], Health: ["water"],
    "On the ground": ["rides"], Money: ["pay", "currency", "usdeur"], Entry: ["unions"] };

  // ---- card rows ----
  const wrap = (title, fn) => { const s = Card.SECTIONS.find(x => x.title === title); if (s) { const b = s.rows; s.rows = c => fn(c, b(c)); } };
  wrap("Entry", (c, r) => (v(c).union ? [...r, ["Visa area", `${esc(UNION[v(c).union][0])}<br><span class="small">${esc(UNOTE[v(c).union])}</span>`]] : r));
  wrap("Safety", (c, r) => (v(c).homicide != null ? [...r, ["Homicides", `${v(c).homicide} per 100,000 <span class="small">(${v(c).homicide_y}; Germany 0.9)</span>`]] : r));
  wrap("Health", (c, r) => (v(c).water ? [["Tap water", esc(WATER[v(c).water]) + est], ...r] : r));
  wrap("Money", (c, r) => {
    const x = v(c), add = [];
    if (x.pay) add.push(["Paying", `${esc(x.pay)}<br><span class="small">${esc(PAYV[x.pay_v])}</span>`]);
    if (x.cur && x.cur !== "own") add.push(["Currency", esc(CUR[x.cur][0])]);
    if (x.usd_ok || x.eur_ok) add.push(["Dollars / euros", esc([x.usd_ok && `US dollars ${x.usd_ok}`, x.eur_ok && `euros ${x.eur_ok}`].filter(Boolean).join(", ")) + `<br><span class="small">Local money usually gets you a better price.</span>`]);
    return [...r, ...add];
  });
  wrap("Economy & population", (c, r) => [...r,
    ...(v(c).gdpppp != null ? [["GDP per person (PPP)", `${fmt$(v(c).gdpppp)} <span class="small">(${v(c).gdpppp_y}, adjusted for prices)</span>`]] : []),
    ...(v(c).capshare != null ? [["Life in the capital", `${v(c).capshare}% live in ${esc(v(c).capcity)}${est}`]] : [])]);

  fetch("data/v07.json").then(r => r.json()).then(d => {
    Object.assign(V, d);
    // friendliness re-rated on the full 1-5 scale (v0.7)
    const go1 = () => { if (!window.COUNTRIES) return setTimeout(go1, 100); for (const [id, x] of Object.entries(d)) if (x.friendly && COUNTRIES[id]) COUNTRIES[id].friendly = x.friendly; };
    go1();
    const go = () => (window.APP ? APP.refresh() : setTimeout(go, 200));
    go();
  }).catch(() => {});
  window.V07 = V;
})();
