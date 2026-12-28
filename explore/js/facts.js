/* v0.18: many simple maps, one figure or one category per country (data/facts.json, built by scripts/build_facts.py).
   Every map is one entry in the tables below. Loaded after mapinfo.js, before list.js and families.js. */
(() => {
  let D = {};
  const of = (c, k) => D[c.id]?.[k];
  const num = (n, d = 1) => n.toLocaleString("en-US", { maximumFractionDigits: d });
  const ramp = (name, n = 5) => Array.from({ length: n }, (_, i) => `var(--${name}-${i + 1})`);
  const year = r => (r[1] ? ` (${r[1]})` : "");
  const WB = (code, ed, key = "World Bank") => ({ src: `${key}, ${code} (CC BY 4.0)`, url: `https://data.worldbank.org/indicator/${code}`, ed });
  const CIA = (page, ed) => ({ src: "CIA World Factbook (public domain)", url: `https://github.com/factbook/factbook.json`, ed: `${page}. ${ed}` });
  const WIKI = (page, ed) => ({ src: `Wikipedia, “${page}” (CC BY-SA 4.0)`, url: `https://en.wikipedia.org/wiki/${page.replace(/ /g, "_")}`, ed });
  const FACT_IDS = new Set();
  const add = (id, m, info) => {
    FACT_IDS.add(id);
    MODES.push({ id, filterable: true, greyNoData: true, ...m });
    MAP_INFO[id] = { taken: "2026-12-28", ...info };
  };

  // ---- figures: five colours from little to a lot ------------------------------------------------------------------------
  // id, name in the list, title, colours, the limits between them, [before, unit] in the legend, sentence for one country
  function figure(id, label, title, colors, cuts, [pre, unit], say, info, more = {}) {
    const f = x => pre + num(x) + unit;
    const old = c => more.since && of(c, id)?.[1] < more.since;   // figures too old to be compared get one colour of their own
    const names = cuts.map((x, i) => (i ? `${pre}${num(cuts[i - 1])}–${num(x)}${unit}` : `Under ${f(x)}`)).concat(`Over ${f(cuts.at(-1))}`);
    add(id, {
      label, title, legend: (more.names || names).map((l, i) => ({ key: String(i), label: l, color: (typeof colors === "string" ? ramp(colors, cuts.length + 1) : colors)[i] })).concat(more.since ? [{ key: "old", label: `Only a figure from before ${more.since}`, color: "#aab4be" }] : []),
      classify: c => { const r = of(c, id); return old(c) ? "old" : r ? String(cuts.filter(x => r[0] >= x).length) : null; },
      value: c => { const r = of(c, id); return r ? say(r, c) + year(r) : null; },
      num: c => (old(c) ? null : of(c, id)?.[0]), dir: more.dir || 1, listText: more.list || ((c, v) => pre + num(v) + unit),
      note: more.note,
    }, info);
  }
  const DOWN = ["var(--dev-5)", "var(--dev-3)", "var(--dev-1)", "var(--cost-2)", "var(--cost-4)"];   // little is good, a lot is bad
  const pct = ["", "%"];

  figure("crowd", "Crowded or empty", "Foreign visitors for every 100 inhabitants", ["var(--dev-3)", "var(--dev-1)", "var(--div-mid)", "var(--cost-2)", "var(--cost-4)"], [5, 25, 75, 200], ["", ""],
    r => `${num(r[0], r[0] < 10 ? 1 : 0)} visitors for every 100 inhabitants · ${num(r[2], r[2] < 1 ? 2 : 1)} million visitors${r[3] ? ", day and cruise visitors included" : ""}`,
    { what: "How many foreign visitors a country gets in a year compared with the people who live there.", ...WB("ST.INT.ARVL", "2019, the last year before the pandemic. The World Bank’s series ends in 2020, newer figures aren’t free to use") },
    { list: (c, v) => num(v, v < 10 ? 1 : 0), note: "Countries count differently. Where possible only visitors who stay the night count; a few countries also report day and cruise visitors, the map says so there.",
      names: ["Under 5: nearly to yourself", "5–25: quiet", "25–75: busy", "75–200: very busy", "Over 200: more visitors than locals"] });
  figure("tourism", "Tourism income", "What foreign visitors spend, as a share of the economy", "seq", [1, 2.5, 5, 10], pct, r => `${num(r[0])}% of the economy`,
    { what: "What foreign visitors spend in the country, compared with everything the economy makes.", ...WB("ST.INT.RCPT.CD", "2019 or 2018, before the pandemic") });
  figure("unesco", "UNESCO World Heritage", "Number of UNESCO World Heritage sites", "ppl", [1, 4, 10, 25], ["", ""], r => (r[0] ? `${r[0]} World Heritage site${r[0] > 1 ? "s" : ""}` : "No World Heritage site yet"),
    { what: "How many places in the country are on UNESCO’s World Heritage list.", ...CIA("National heritage", "Plus the 25 places added in July 2026") }, { names: ["None", "1–3", "4–9", "10–24", "25 or more"] });
  figure("roads", "Road safety", "Road deaths a year per 100,000 people", DOWN, [5, 10, 17, 25], ["", ""], r => `${num(r[0])} road deaths a year per 100,000 people`,
    { what: "How many people die in traffic, compared with the population.", ...WB("SH.STA.TRAF.P5", "Latest year, an estimate by the World Health Organization") }, { dir: -1 });
  figure("density", "Population density", "People per square kilometre", "ppl", [15, 60, 150, 400], ["", ""], r => `${num(r[0], r[0] < 10 ? 1 : 0)} people per km²`,
    { what: "How many people live on a square kilometre of land.", ...WB("EN.POP.DNST", "Latest year") }, { list: (c, v) => num(v, v < 10 ? 1 : 0) });

  // money of the state, and work
  figure("debt", "Government debt", "Government debt as a share of the economy", "cost", [30, 50, 70, 100], pct, r => `${num(r[0], 0)}% of a year’s economic output`,
    { what: "What the state owes, compared with everything the country makes in a year.", src: "World Bank, Quarterly Public Sector Debt and GC.DOD.TOTL.GD.ZS (CC BY 4.0); gaps filled from the CIA World Factbook (public domain)", url: "https://www.worldbank.org/en/programs/debt-statistics/qpsd", ed: "Latest year, shown for each country. Figures from 2016 to 2019 have their own colour" },
    { list: (c, v) => num(v, 0) + "%", since: 2020, note: "Some countries only report the debt of the central government, without states and towns, so small differences say little." });
  figure("unemp", "Unemployment", "People looking for work and not finding any", "cost", [3, 5, 8, 12], pct, r => `${num(r[0])}% unemployed`,
    { what: "The share of people who want to work, look for a job and don’t have one.", ...WB("SL.UEM.TOTL.ZS", "2025, modelled by the International Labour Organization") },
    { note: "In poor countries the figure is often low because nobody can afford to be without any work, not because there are many good jobs." });
  figure("women", "Women at work", "Women aged 15 and over who work or look for work", "ppl", [30, 45, 55, 65], pct, r => `${num(r[0], 0)}% of women work or look for work`,
    { what: "The share of all women from the age of 15 who have a job or look for one.", ...WB("SL.TLF.CACT.FE.ZS", "2025, modelled by the International Labour Organization") });
  figure("farm", "Jobs on farms", "Share of all jobs that are in farming", ["#e9dba0", "#cbc66a", "#93a83f", "#5d8230", "#2f5a22"], [3, 10, 25, 45], pct, r => `${num(r[0], r[0] < 10 ? 1 : 0)}% of all jobs are in farming`,
    { what: "How many of all working people live from farming, forestry or fishing.", ...WB("SL.AGR.EMPL.ZS", "Latest year, modelled by the International Labour Organization") });
  figure("remit", "Money sent home", "Money from relatives abroad, as a share of the economy", "seq", [.5, 2, 5, 12], pct, r => `${num(r[0])}% of the economy`,
    { what: "What people who work abroad send home, compared with the whole economy.", ...WB("BX.TRF.PWKR.DT.GD.ZS", "Latest year") });

  // nature, energy
  const GREEN = ["#e6dcae", "#bfd08a", "#83b060", "#478a3f", "#1f5c2c"];
  figure("forest", "Forest", "Share of the land covered by forest", GREEN, [5, 20, 40, 60], pct, r => `${num(r[0], r[0] < 10 ? 1 : 0)}% of the land is forest`, { what: "How much of the land is forest.", ...WB("AG.LND.FRST.ZS", "Latest year") });
  figure("protected", "Protected nature", "Share of the land that is protected", GREEN, [5, 12, 20, 30], pct, r => `${num(r[0], r[0] < 10 ? 1 : 0)}% of the land is protected`,
    { what: "How much of the land is a national park, nature reserve or protected in another way.", ...WB("ER.LND.PTLD.ZS", "Latest year") }, { note: "Protected on paper. It says nothing about how well the rules are kept." });
  figure("peak", "Highest point", "Highest point of the country", ["#cfd9b0", "#e3cf94", "#cf9f62", "#a2683c", "#643c28"], [500, 1500, 3000, 5000], ["", " m"], r => `${num(r[0], 0)} m · ${r[2]}`,
    { what: "How high the highest point of the country is, and its name.", ...CIA("Elevation", "Territories far away count, so the highest point of the Netherlands is in the Caribbean") }, { names: ["Under 500 m", "500–1500 m", "1500–3000 m", "3000–5000 m", "Over 5000 m"], list: (c, v) => `${num(v, 0)} m · ${of(c, "peak")[2]}` });
  figure("renew", "Renewable electricity", "Share of the electricity from sun, wind, water and other renewables", "dev", [10, 25, 50, 80], pct, r => `${num(r[0], 0)}% of the electricity is renewable`, { what: "How much of the electricity comes from water, wind, sun, biomass and heat from the ground.", ...WB("EG.ELC.RNEW.ZS", "2021, the newest year there is") }, { list: (c, v) => num(v, 0) + "%" });
  figure("nuclear", "Nuclear power", "Share of the electricity from nuclear power", ["var(--land-empty)", ...["#f0c95a", "#e59a2f", "#b7601b", "#6f3310"]], [.1, 10, 25, 45], pct, r => (r[0] < .1 ? "No nuclear power" : `${num(r[0], 0)}% of the electricity is nuclear`),
    { what: "How much of the electricity comes from nuclear power stations.", ...WB("EG.ELC.NUCL.ZS", "Latest year") }, { names: ["No nuclear power", "Under 10%", "10–25%", "25–45%", "Over 45%"], list: (c, v) => num(v) + "%" });
  figure("co2", "CO₂ per person", "Tonnes of CO₂ per person and year", DOWN, [1, 2.5, 5, 10], ["", " t"], r => `${num(r[0])} t of CO₂ per person`,
    { what: "How much CO₂ from coal, oil, gas and cement the country puts into the air, per person.", ...WB("EN.GHG.CO2.PC.CE.AR5", "Latest year") }, { dir: 1, note: "Counted where it is burned, not where the goods are bought." });
  figure("access", "Electricity at home", "People with electricity at home", "dev", [40, 70, 90, 99.5], pct, r => `${num(r[0], 0)}% have electricity at home`,
    { what: "How many people live in a home with electricity.", ...WB("EG.ELC.ACCS.ZS", "Latest year") }, { dir: -1, names: ["Under 40%", "40–70%", "70–90%", "90–99%", "Everybody"], note: "A connection, not a promise that the power never fails." });

  // habits and health
  figure("alcohol", "Alcohol", "Litres of pure alcohol per adult and year", ["#f0dfe6", "#dba9bd", "#bf6f8e", "#94405f", "#5c1f38"], [1, 3, 6, 9], ["", " l"], r => `${num(r[0])} l of pure alcohol a year, about ${num(r[0] / .025, 0)} beers`,
    { what: "How much alcohol people aged 15 and over drink on average, home-made alcohol included.", ...WB("SH.ALC.PCAP.LI", "Latest year, an estimate by the World Health Organization") }, { note: "One beer here is half a litre with 5% alcohol." });
  figure("smoke", "Smoking", "Adults who use tobacco", "cost", [10, 17, 24, 32], pct, r => `${num(r[0], 0)}% of adults use tobacco`, { what: "How many people aged 15 and over smoke or use tobacco in another way.", ...WB("SH.PRV.SMOK", "Latest year, an estimate by the World Health Organization") }, { list: (c, v) => num(v, 0) + "%" });
  figure("weight", "Overweight", "Adults who are overweight", "cost", [30, 45, 55, 65], pct, r => `${num(r[0], 0)}% of adults are overweight`, { what: "How many adults have a body mass index of 25 or more.", ...WB("SH.STA.OWAD.ZS", "Latest year, an estimate by the World Health Organization") });
  figure("doctors", "Doctors", "Doctors per 1,000 people", "dev", [.3, 1, 2, 3.5], ["", ""], r => `${num(r[0], r[0] < 1 ? 2 : 1)} doctors per 1,000 people`, { what: "How many doctors there are, compared with the population.", ...WB("SH.MED.PHYS.ZS", "Latest year, shown for each country") }, { list: (c, v) => num(v, v < 1 ? 2 : 1) });

  // society
  figure("internet", "Internet", "People who use the internet", "seq", [35, 60, 80, 93], pct, r => `${num(r[0], 0)}% are online`, { what: "How many people use the internet.", ...WB("IT.NET.USER.ZS", "Latest year") }, { list: (c, v) => num(v, 0) + "%" });
  figure("poverty", "Extreme poverty", "People who live on less than $3 (€2.80) a day", "cost", [1, 5, 20, 45], pct, r => `${r[0] < .1 ? "Hardly anybody lives" : `${num(r[0])}% live`} on less than $3 a day`,
    { what: "How many people live on less than 3 US dollars a day, about €2.80. It is counted in what the money buys in the United States.", ...WB("SI.POV.DDAY", "Latest survey, shown for each country") });
  figure("child", "Child mortality", "Children who die before their fifth birthday, out of 1,000", DOWN, [5, 12, 25, 50], ["", ""], r => `${num(r[0])} of 1,000 children die before they turn five`, { what: "How many of 1,000 newborn children don’t live to be five.", ...WB("SH.DYN.MORT", "Latest year, a UN estimate") });
  figure("migrants", "Born abroad", "Inhabitants who were born in another country", "ppl", [1, 3, 10, 25], pct, r => `${num(r[0])}% were born abroad`, { what: "How many of the people who live there were born in another country. Refugees count too.", ...WB("SM.POP.TOTL.ZS", "Latest year, a UN estimate") });
  figure("wparl", "Women in parliament", "Seats in parliament held by women", "ppl", [10, 20, 30, 40], pct, r => `${num(r[0], 0)}% of the seats`, { what: "How many of the seats in the national parliament are held by women. With two chambers, the lower one counts.", ...WB("SG.GEN.PARL.ZS", "Latest year, from the Inter-Parliamentary Union") }, { list: (c, v) => num(v, 0) + "%" });
  figure("army", "Military spending", "Military spending as a share of the economy", "cost", [1, 1.5, 2, 3.5], pct, r => `${num(r[0])}% of the economy`, { what: "What the state spends on its armed forces, compared with the whole economy.", ...CIA("Military expenditures", "Mostly 2024 or 2025, NATO countries 2025") }, { note: "Ukraine is left out: the only free figure is from before the full invasion." });

  // ---- how long you work for a coffee or a beer ------------------------------------------------------------------------------
  const time = m => (m < 90 ? `${Math.round(m)} minutes` : m < 600 ? `${num(m / 60)} hours` : `${Math.round(m / 60)} hours`);
  const two = n => Number(n.toPrecision(2));   // it is an estimate: no more digits than that
  const price = (c, eur) => {
    const code = c.fx?.code, rate = c.fx?.rate, e = eur.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return code && code !== "EUR" && rate ? `${two(eur * rate).toLocaleString("en-US")} ${code} (€${e})` : `€${e}`;
  };
  const WORK = {
    what: "How long somebody with an average local wage works for it.", estimate: true, ed: "Prices of 2021 moved on to 2025",
    src: "Our own estimate from the World Bank: International Comparison Program 2021 (prices of cafés, restaurants and alcohol), national income, workers, exchange rates (CC BY 4.0)", url: "https://www.worldbank.org/en/programs/icp",
  };
  const HOW = "There is no free list of coffee and beer prices for the whole world. So the German price is moved up or down with the price level of cafés and restaurants in each country, and the wage is worked out from national income per worker. Good for comparing countries, not for reading a menu. Countries with an official exchange rate far from the real one are left out.";
  const workMap = (id, label, thing, cuts, names) => add(id, {
    label, title: `How long people work for ${thing}`,
    legend: names.map((l, i) => ({ key: String(i), label: l, color: `var(--cost-${i + 1})` })).concat(id === "beer" ? [{ key: "dry", label: "Banned or hard to get", color: "var(--hue-slate)" }] : []),
    classify: c => { const r = of(c, id); return !r ? null : r[0] === "dry" ? "dry" : String(cuts.filter(x => r[0] >= x).length); },
    value: c => { const r = of(c, id); return !r ? null : r[0] === "dry" ? "Alcohol is banned or hard to get" : `About ${time(r[0])} of work · ${price(c, r[2])}`; },
    num: c => (typeof of(c, id)?.[0] === "number" ? of(c, id)[0] : null), dir: -1, rankNote: "shortest first", listText: (c, v) => time(v).replace("minutes", "min").replace("hours", "h"), note: HOW,
  }, { ...WORK, what: `How long somebody with an average local wage works for ${thing}.` });
  workMap("coffee", "Coffee", "a cappuccino in a café", [10, 20, 40, 90], ["Under 10 minutes", "10–20 minutes", "20–40 minutes", "40–90 minutes", "Over 90 minutes"]);
  workMap("beer", "Beer", "half a litre of beer in a bar", [15, 30, 60, 150], ["Under 15 minutes", "15–30 minutes", "30–60 minutes", "1–2.5 hours", "Over 2.5 hours"]);

  const EU = new Set("AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split(" "));

  // ---- categories --------------------------------------------------------------------------------------------------------------
  const kinds = (id, label, title, legend, say, info, more = {}) => add(id, {
    label, title, legend: legend.map(([key, l, color]) => ({ key, label: l, color })),
    classify: c => { const r = of(c, id); return r ? String((more.key || (x => x[0]))(r)) : null; },
    value: c => { const r = of(c, id); return r ? say(r, legend.find(l => l[0] === String(r[0]))?.[1]) : null; }, ...more.mode, note: more.note,
  }, info);

  kinds("exports", "Exports", "What the country sells most to the world", [
    ["Oil, gas and coal", "Oil, gas and coal", "#4b4a52"], ["Gold and gems", "Gold and gems", "var(--hue-saffron)"], ["Metals and ores", "Metals and ores", "#a0522d"], ["Food, farming and wood", "Food, farming and wood", "var(--hue-green)"],
    ["Clothes and textiles", "Clothes and textiles", "var(--hue-magenta)"], ["Cars and vehicles", "Cars, planes and ships", "var(--hue-red)"], ["Electronics and machines", "Electronics and machines", "var(--hue-blue)"],
    ["Medicine and chemicals", "Medicine and chemicals", "var(--hue-aqua)"], ["Something else", "Something else", "var(--cat-other)"]],
    r => `Mostly ${r[2]}${r[3] ? ", without the trade with Russia" : ""}${year(r)}`, { what: "The kind of goods the country earns most with abroad.", ...CIA("Exports, commodities", "Mostly 2023") },
    { note: "The colour follows the single biggest item. For small islands that can be ships that only sail under their flag, or fuel for passing ships.", mode: { detail: c => of(c, "exports")[2].split(", ")[0] } });
  // two ways to look at it: single countries, or the EU counted as one customer
  const BUYERS = [["EU", "#1f3f94"], ["China", "var(--hue-red)"], ["USA", "var(--hue-blue)"], ["Germany", "var(--hue-saffron)"], ["UAE", "var(--hue-green)"], ["Switzerland", "var(--hue-magenta)"], ["India", "var(--hue-orange)"], ["Italy", "var(--hue-aqua)"], ["Thailand", "var(--hue-violet)"]];
  const NAMES = { EU: "European Union", UAE: "Emirates" }, shown = n => BUYERS.some(b => b[0] === n);
  let asOne = false; try { asOne = localStorage.getItem("atlas.customer") === "eu"; } catch { /* private mode */ }
  const buyer = c => { const r = of(c, "customer"); return !r ? null : asOne ? (r[4] ? [r[4], r[5]] : null) : [r[0], r[2]]; };
  add("customer", {
    label: "Biggest customer", legend: BUYERS.map(([key, color]) => ({ key, label: NAMES[key] || key, color })).concat({ key: "other", label: "Another country", color: "var(--cat-other)" }),
    classify: c => { const b = buyer(c); return b && (shown(b[0]) ? b[0] : "other"); },
    value: c => {
      const r = of(c, "customer"), b = buyer(c); if (!b) return null;
      const eu = asOne && b[0] !== "EU" && r[3] != null;   // the EU only counts in the view "EU as one"
      if (r[6]) return `${b[0]} buys about ${b[1]}% of the exports${eu ? `, the EU about ${r[3]}%` : ""} (estimate)`;
      const who = b[0] === "EU" ? (EU.has(c.id) ? "The other EU countries buy" : "The EU buys") : b[0] === "UAE" ? "The Emirates buy" : `${b[0]} buys`;
      return `${who} ${b[1]}% of the exports${eu ? `, the EU ${r[3]}%` : ""} (${r[1]})`;
    },
    detail: c => { const b = buyer(c); return shown(b[0]) ? `${b[1]}%` : `${b[0]} ${b[1]}%`; },
    note: "Goods only, no services. For EU countries the EU means the other 26 members. The Emirates and Switzerland are on top in many countries because they buy the gold. For the United States the figure comes from its own statistics office (Census Bureau), for Georgia too (Geostat). Belarus and Russia have published no trade figures since 2022, so Belarus is an estimate based on the Austrian Economic Chambers and the think tank OSW, and the figures for Russia lack its trade with Belarus.",
  }, { what: "Who buys most of what this country sells abroad.", src: "CEPII, BACI (Etalab Open Licence 2.0), based on UN Comtrade", url: "https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37", ed: "2023, the newest year in which all big buyers have reported" });
  function applyCustomer() {
    const m = MODES.find(x => x.id === "customer");
    m.title = asOne ? "Who buys most of its exports, the EU counted as one" : "The country that buys most of its exports";
    m.header = `<div class="seg" role="group" aria-label="How to count the EU">${[[false, "Single countries"], [true, "EU as one"]].map(([v, t]) =>
      `<button type="button" data-customer="${v ? "eu" : "single"}" class="${v === asOne ? "on" : ""}" aria-pressed="${v === asOne}">${t}</button>`).join("")}</div>`;
  }
  applyCustomer();
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-customer]"); if (!b || (b.dataset.customer === "eu") === asOne) return;
    asOne = !asOne; try { localStorage.setItem("atlas.customer", b.dataset.customer); } catch { /* private mode */ }
    applyCustomer();
    if (APP.state.highlight) APP.state.highlight = null;   // the highlighted buyer may not exist in the other view
    window.APP?.refresh();
  });
  kinds("drink", "Favourite drink", "What most of the alcohol is drunk as", [["beer", "Beer", "var(--hue-saffron)"], ["wine", "Wine", "#9c2745"], ["spirits", "Spirits", "var(--hue-blue)"], ["other", "Something local", "var(--hue-green)"], ["dry", "Hardly any alcohol", "var(--cat-other)"]],
    (r, l) => (r[0] === "dry" ? "Hardly any alcohol is drunk" : `${l} · ${r[2]}% of all alcohol`) + year(r), { what: "Whether people drink most of their alcohol as beer, wine or spirits.", ...CIA("Alcohol consumption", "2019") },
    { note: "Counted in pure alcohol. “Something local” is for example palm wine, banana beer, sorghum beer or rice wine." });
  // key, term, colour, what it means (country card and "About this map")
  const GOV = [["pres", "Presidential republic", "var(--hue-blue)", "The president governs."], ["semi", "Semi-presidential republic", "var(--hue-aqua)", "President and prime minister share power."],
    ["parl", "Parliamentary republic", "var(--hue-green)", "Parliament picks the government."], ["crown", "Parliamentary monarchy", "var(--hue-saffron)", "There is a monarch, but parliament picks the government."],
    ["strong", "Semi-constitutional monarchy", "var(--hue-orange)", "There is a constitution, but the monarch has real power."], ["absolute", "Absolute monarchy", "var(--hue-red)", "The monarch governs."],
    ["party", "One-party state", "var(--hue-magenta)", "One party governs, by law."], ["clergy", "Theocracy", "var(--hue-violet)", "Religious leaders have the last word."],
    ["junta", "Military junta or provisional government", "var(--hue-slate)", "The army or a transitional government rules."]];
  kinds("gov", "Form of government", "How the state is organised", GOV,
    (r, l) => l, { what: "How the state is organised, not how democratic it is.", estimate: true, ...WIKI("List of countries by system of government", "Grouped by us, December 2026") },
    { note: `Some presidential republics are dictatorships in practice. The Democracy map shows that.</p><p>${GOV.map(([, l, , text]) => `<strong>${l}:</strong> ${text}`).join("<br>")}`,
      mode: { explain: c => GOV.find(g => g[0] === of(c, "gov")?.[0])?.[3] } });
  kinds("service", "Military service", "Who has to serve in the army", [["both", "Men and women", "var(--hue-red)"], ["men", "Men", "var(--hue-orange)"], ["some", "Only some, or only on paper", "var(--div-mid)"], ["none", "Nobody, volunteers only", "var(--dev-2)"], ["noarmy", "No army", "var(--cat-other)"]],
    (r, l) => l, { what: "Whether people are drafted into the armed forces.", ...WIKI("Conscription", "December 2026, checked against the CIA World Factbook") }, { note: "“Only some” means a draft by lottery, a draft that is hardly used, or a law that allows it." });
  kinds("vote", "Voting age", "Age from which people can vote", [["16", "16", "var(--ppl-1)"], ["17", "17", "var(--ppl-2)"], ["18", "18", "var(--seq-2)"], ["20", "20", "var(--cost-2)"], ["21", "21", "var(--cost-4)"], ["no", "No national elections", "var(--cat-other)"]],
    r => (r[0] === "no" ? "No national elections" : `From ${r[0]}${r[2] ? " · voting is compulsory" : ""}`), { what: "How old you have to be to vote in national elections, and where voting is compulsory.", ...WIKI("Voting age", "December 2026, checked against the CIA World Factbook") });

  // the country card: all these figures in one section at the end, except the one that is there already
  const mine = MODES.filter(m => FACT_IDS.has(m.id) && m.id !== "unemp");
  Card.SECTIONS.push({ title: "More figures", optional: true, rows: c => mine.map(m => { const v = m.value(c); return v && [window.FAMILIES?.shortName(m.id) || m.label, Card.esc(v)]; }).filter(Boolean) });

  // plain grey for "no data" on every map; hatching is only for disputed areas
  for (const m of MODES) if (!m.noDataFill) m.greyNoData = true;

  window.FACTS = { of };
  fetch("data/facts.json").then(r => r.json()).then(x => { D = x; window.APP?.refresh?.(); }).catch(() => { /* offline without a copy: the maps say "no data" */ });
})();
