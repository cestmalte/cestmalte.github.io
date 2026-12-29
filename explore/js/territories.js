/* v0.14: overseas territories and places that aren't UN members.
   1. TERR: a territory keeps the colour and the value of the country it belongs to. Hovering says "Denmark (Greenland)",
      a tap opens a small card of its own.
   2. TERR.recognise(): the visitor decides in Settings which non-UN members count as countries (localStorage atlas.states).
      Places that don't count are shown like a territory, and the total number of countries follows.
   Population, median age and life expectancy come from data/people.json (UN World Population Prospects 2024); the rest is own
   research, December 2026. Loaded before app.js. */
window.TERR = (() => {
  const esc = s => Card.esc(s);
  // code: [flag file, status, main town, currency, languages, hours from UTC in winter, getting in, good to know, population if the UN has none, [lon, lat] if it has no shape]
  const T = {
    // Denmark, Finland, Norway
    GRL: ["gl", "Self-governing part of the Danish Kingdom", "Nuuk", "DKK", "Greenlandic, Danish", "−2", "Outside the EU and the Schengen area. A Schengen visa isn't valid here unless it says so.", "The world's largest island. Four fifths of it lie under ice, and no two towns are joined by a road."],
    FRO: ["fo", "Self-governing part of the Danish Kingdom", "Tórshavn", "DKK (own notes)", "Faroese, Danish", "0", "Outside the EU and the Schengen area. A Schengen visa isn't valid here unless it says so.", "Eighteen green islands between Scotland and Iceland, with more sheep than people."],
    ALD: ["ax", "Self-governing part of Finland", "Mariehamn", "EUR", "Swedish", "+2", "Same rules as Finland (Schengen).", "Swedish-speaking, demilitarised, and made up of thousands of islands."],
    SJM: ["sj", "Part of Norway under the Svalbard Treaty", "Longyearbyen", "NOK", "Norwegian, English, Russian", "+1", "No visa needed for anyone, but you normally travel through Norway, which is Schengen. Outside Schengen itself, so bring your passport.", "Outside the settlements you need protection against polar bears.", 2600],
    // France
    GUF: ["gf", "Overseas department of France", "Cayenne", "EUR", "French, Guianese Creole", "−3", "Part of the EU but not of Schengen. A yellow fever certificate is required.", "Europe's spaceport at Kourou launches from here. Almost all of it is Amazon rainforest."],
    REU: ["re", "Overseas department of France", "Saint-Denis", "EUR", "French, Réunion Creole", "+4", "Part of the EU but not of Schengen.", "Home to Piton de la Fournaise, one of the most active volcanoes on Earth."],
    MTQ: ["mq", "Overseas department of France", "Fort-de-France", "EUR", "French, Martinican Creole", "−4", "Part of the EU but not of Schengen.", "In 1902 Mount Pelée destroyed the old capital, Saint-Pierre, within minutes."],
    GLP: ["gp", "Overseas department of France", "Basse-Terre", "EUR", "French, Guadeloupean Creole", "−4", "Part of the EU but not of Schengen.", "Two main islands in the shape of a butterfly: one flat with beaches, one volcanic and green."],
    MYT: ["yt", "Overseas department of France", "Mamoudzou", "EUR", "French, Shimaore, Kibushi", "+3", "Part of the EU but not of Schengen.", "Chose to stay French when the rest of the Comoros became independent in 1975. The Comoros still claim it.", null, [45.16, -12.83]],
    SPM: ["pm", "Overseas collectivity of France", "Saint-Pierre", "EUR", "French", "−3", "Outside the EU and Schengen.", "A piece of France just off Newfoundland, reached by ferry from Canada."],
    MAF: ["mf", "Overseas collectivity of France", "Marigot", "EUR", "French, English", "−4", "Part of the EU but not of Schengen. No checks at the border with the Dutch half.", "Shares one small island with Dutch Sint Maarten."],
    BLM: ["bl", "Overseas collectivity of France", "Gustavia", "EUR", "French", "−4", "Outside the EU and Schengen.", "Known as St Barts. Its short, steep runway needs specially trained pilots."],
    PYF: ["pf", "Overseas collectivity of France", "Papeete (Tahiti)", "XPF", "French, Tahitian", "−10", "Outside the EU and Schengen.", "118 islands spread over an area as large as Western Europe, Bora Bora among them."],
    NCL: ["nc", "Special collectivity of France", "Nouméa", "XPF", "French, Kanak languages", "+11", "Outside the EU and Schengen.", "Has one of the largest lagoons in the world, a UNESCO site."],
    WLF: ["wf", "Overseas collectivity of France", "Mata-Utu", "XPF", "Wallisian, Futunan, French", "+12", "Outside the EU and Schengen.", "Three traditional kingdoms that still exist inside the French Republic."],
    ATF: ["tf", "French territory without permanent residents", "Port-aux-Français (research base)", "EUR", "French", "+5", "Only with a permit, on the supply ship from Réunion.", "Scientists, penguins and elephant seals.", 0],
    // United Kingdom
    BMU: ["bm", "British overseas territory", "Hamilton", "BMD", "English", "−4", "Own entry rules, separate from the UK.", "Pink sand and, by business tradition, Bermuda shorts with a jacket."],
    CYM: ["ky", "British overseas territory", "George Town", "KYD", "English", "−5", "Own entry rules, separate from the UK.", "A diving destination and one of the largest financial centres in the world."],
    TCA: ["tc", "British overseas territory", "Cockburn Town", "USD", "English", "−5", "Own entry rules, separate from the UK.", "Grace Bay is regularly named among the best beaches in the world."],
    VGB: ["vg", "British overseas territory", "Road Town", "USD", "English", "−4", "Own entry rules, separate from the UK.", "Around 60 islands, and a favourite with sailors."],
    AIA: ["ai", "British overseas territory", "The Valley", "XCD", "English", "−4", "Own entry rules, separate from the UK.", "Earns a good part of its income from its internet ending: .ai."],
    MSR: ["ms", "British overseas territory", "Brades (Plymouth was the capital)", "XCD", "English", "−4", "Own entry rules, separate from the UK.", "A volcano buried the capital in the 1990s. The southern half is still an exclusion zone."],
    FLK: ["fk", "British overseas territory, claimed by Argentina", "Stanley", "FKP", "English", "−3", "Own entry rules, separate from the UK.", "About a million penguins and half a million sheep."],
    SHN: ["sh", "British overseas territory", "Jamestown", "SHP", "English", "0", "Own entry rules, separate from the UK.", "Napoleon spent his last years here. The airport only opened to regular flights in 2017."],
    PCN: ["pn", "British overseas territory", "Adamstown", "NZD", "English, Pitkern", "−8", "By ship only, own entry rules.", "Settled by the mutineers of the Bounty. The least populated territory in the world.", 40],
    SGS: ["gs", "British overseas territory, claimed by Argentina", "King Edward Point (research base)", "GBP", "English", "−2", "By expedition ship with a permit.", "Hundreds of thousands of king penguins, and the grave of Ernest Shackleton.", 0],
    IOT: ["io", "British overseas territory (Chagos Islands)", "Diego Garcia (military base)", "USD", "English", "+6", "Closed to tourists.", "The UK signed a treaty in 2025 to hand the islands to Mauritius.", 0],
    GIB: ["gi", "British overseas territory, claimed by Spain", "Gibraltar", "GIP", "English, Spanish", "+1", "Own entry rules. You can walk in from Spain.", "Europe's only wild monkeys live on the Rock.", null, [-5.35, 36.14]],
    JEY: ["je", "Crown dependency", "Saint Helier", "GBP (own notes)", "English", "0", "Part of the Common Travel Area with the UK, not of the EU.", "Closer to France than to England. The tide can uncover kilometres of sea floor."],
    GGY: ["gg", "Crown dependency", "Saint Peter Port", "GBP (own notes)", "English", "0", "Part of the Common Travel Area with the UK, not of the EU.", "Includes Sark, where cars are banned."],
    IMN: ["im", "Crown dependency", "Douglas", "GBP (own notes)", "English, Manx", "0", "Part of the Common Travel Area with the UK, not of the EU.", "Home of the TT motorcycle race, and of one of the oldest parliaments in the world."],
    // Netherlands
    ABW: ["aw", "Country within the Kingdom of the Netherlands", "Oranjestad", "AWG", "Dutch, Papiamento", "−4", "Own entry rules, not Schengen.", "Lies outside the usual hurricane belt."],
    CUW: ["cw", "Country within the Kingdom of the Netherlands", "Willemstad", "XCG", "Papiamentu, Dutch, English", "−4", "Own entry rules, not Schengen.", "Willemstad's colourful Dutch waterfront is a UNESCO site."],
    SXM: ["sx", "Country within the Kingdom of the Netherlands", "Philipsburg", "XCG", "Dutch, English", "−4", "Own entry rules, not Schengen.", "Planes land just metres above the bathers at Maho Beach."],
    BES: ["bq", "Special municipalities of the Netherlands", "Kralendijk (Bonaire)", "USD", "Dutch, Papiamentu, English", "−4", "Own entry rules, not Schengen.", "Bonaire, Sint Eustatius and Saba. Bonaire's whole coast is a marine park.", null, [-68.27, 12.18]],
    // United States
    PRI: ["pr", "US commonwealth", "San Juan", "USD", "Spanish, English", "−4", "Same entry rules as the United States.", "Its people are US citizens but can't vote for president while living here."],
    VIR: ["vi", "US territory", "Charlotte Amalie", "USD", "English", "−4", "Same entry rules as the United States.", "Bought from Denmark in 1917. The only US territory where you drive on the left."],
    GUM: ["gu", "US territory", "Hagåtña", "USD", "English, Chamorro", "+10", "US rules, plus an own visa waiver for some countries.", "The largest island of Micronesia, with a big US military base."],
    MNP: ["mp", "US commonwealth", "Saipan", "USD", "English, Chamorro, Carolinian", "+10", "US rules, plus an own visa waiver for some countries.", "The Mariana Trench, the deepest place in the ocean, is close by."],
    ASM: ["as", "US territory", "Pago Pago", "USD", "Samoan, English", "−11", "Own entry rules, different from the rest of the US.", "The only US territory south of the equator with a permanent population."],
    // New Zealand, Australia
    COK: ["ck", "Self-governing, in free association with New Zealand", "Avarua", "NZD", "Cook Islands Māori, English", "−10", "Own entry rules, separate from New Zealand.", "Many countries treat it as a state of its own. It isn't a member of the UN."],
    NIU: ["nu", "Self-governing, in free association with New Zealand", "Alofi", "NZD", "Niuean, English", "−11", "Own entry rules, separate from New Zealand.", "One of the largest raised coral islands in the world, and one of the smallest self-governing places."],
    TKL: ["tk", "Territory of New Zealand", "None (three atolls)", "NZD", "Tokelauan, English", "+13", "By boat from Samoa, with a permit.", "No airport, no harbour and nearly all of its power from the sun.", null, [-171.85, -9.17]],
    IOA: ["cx", "Australian territories (Christmas and Cocos Islands)", "Flying Fish Cove", "AUD", "English, Malay, Chinese", "+7", "Same visa rules as Australia.", "Every year tens of millions of red crabs walk across Christmas Island to the sea.", 2300],
    NFK: ["nf", "Australian territory", "Kingston", "AUD", "English, Norfuk", "+11", "Same visa rules as Australia.", "Many islanders descend from the Bounty mutineers, who moved here from Pitcairn.", 2200],
    HMD: ["hm", "Australian territory, uninhabited", "None", "AUD", "None", "+5", "Only with a permit.", "Has Australia's highest volcano, Big Ben, which is active.", 0],
    ATC: ["au", "Australian territory, uninhabited", "None", "AUD", "None", "+8", "Only with a permit.", "Tiny reefs that serve as a nature reserve.", 0],
    // China
    HKG: ["hk", "Special administrative region of China", "Hong Kong", "HKD", "Cantonese, English", "+8", "Own border and own entry rules, separate from mainland China.", "About 40% of its land is country park, right behind the skyscrapers."],
    MAC: ["mo", "Special administrative region of China", "Macao", "MOP", "Cantonese, Portuguese", "+8", "Own border and own entry rules, separate from mainland China.", "Its casinos take in several times as much as those of Las Vegas."],
    ATA: ["aq", "A continent without a country", "None (about 70 research bases)", "None", "Many", "varies", "By expedition ship or research flight. Visits need a permit from your own country.", "Nobody owns it: the Antarctic Treaty of 1959 puts all claims on hold and keeps it for science and peace.", 0],
    // Spain, Portugal, Ecuador
    ICA: ["ic", "Autonomous region of Spain", "Las Palmas and Santa Cruz", "EUR", "Spanish", "0", "Same rules as Spain (Schengen).", "Has Spain's highest mountain: Teide, 3,715 m.", 2250000],
    MAD: ["pt-30", "Autonomous region of Portugal", "Funchal", "EUR", "Portuguese", "0", "Same rules as Portugal (Schengen).", "Old water channels, the levadas, double as hiking trails.", 257000],
    AZO: ["pt-20", "Autonomous region of Portugal", "Ponta Delgada", "EUR", "Portuguese", "−1", "Same rules as Portugal (Schengen).", "Nine volcanic islands in the middle of the Atlantic, great for seeing whales.", 241000],
    GAL: ["ec", "Province of Ecuador", "Puerto Baquerizo Moreno", "USD", "Spanish", "−6", "Ecuador's rules, plus a transit card and a national park fee.", "Its finches and tortoises helped Darwin to his theory of evolution.", 29000],
  };
  // places that aren't UN members. on = counted unless the visitor changes it. in = shown as part of this country when not counted ("" = as nobody's)
  const S = {
    PSE: { name: "Palestine", on: 1, in: "", note: "UN observer state, recognised by more than three quarters of UN members." },
    VAT: { name: "Vatican City", on: 1, in: "", note: "UN observer state. Independent, but it never applied for full membership." },
    TWN: { name: "Taiwan", on: 1, in: "CHN", note: "Governs itself. Claimed by China, formally recognised by about a dozen states." },
    XKX: { name: "Kosovo", on: 1, in: "SRB", note: "Independent since 2008, recognised by roughly half of UN members. Claimed by Serbia." },
    CYN: { name: "Northern Cyprus", on: 1, in: "CYP", note: "Declared itself independent in 1983. Recognised only by Turkey." },
    ESH: { name: "Western Sahara", part: "SAH", in: "", iso2: "EH", capital: "Laayoune", region: "Africa", subregion: "Northern Africa", cur: ["MAD", "Moroccan dirham"], drive: "right", lang: "Arabic", fam: "Afro-Asiatic", rel: "Islam", utc: 0, area: 266000, note: "Mostly run by Morocco, claimed by the Sahrawi Republic. On the UN's list of territories still to be decolonised." },
    SOL: { name: "Somaliland", part: "SOL", in: "SOM", capital: "Hargeisa", region: "Africa", subregion: "Eastern Africa", cur: ["SLS", "Somaliland shilling"], drive: "right", lang: "Somali", fam: "Afro-Asiatic", rel: "Islam", utc: 3, area: 176000, pop: 6200000, note: "Governs itself since 1991. Israel recognised it in December 2025, the first UN member to do so." },
    ABK: { name: "Abkhazia", part: "ABK", extra: 1, in: "GEO", capital: "Sukhumi", region: "Asia", subregion: "Western Asia", cur: ["RUB", "Russian rouble"], drive: "right", lang: "Abkhaz", fam: "Northwest Caucasian", rel: "Christianity", utc: 3, area: 8660, pop: 244000, note: "Broke away from Georgia in the 1990s. Recognised by Russia and a handful of others." },
    OSS: { name: "South Ossetia", part: "OSS", extra: 1, in: "GEO", capital: "Tskhinvali", region: "Asia", subregion: "Western Asia", cur: ["RUB", "Russian rouble"], drive: "right", lang: "Ossetian", fam: "Indo-European", rel: "Christianity", utc: 3, area: 3900, pop: 56000, note: "Broke away from Georgia in the 1990s. Recognised by Russia and a handful of others." },
    TRN: { name: "Transnistria", part: "TRN", extra: 1, in: "MDA", capital: "Tiraspol", region: "Europe", subregion: "Eastern Europe", cur: ["PRB", "Transnistrian rouble"], drive: "right", lang: "Russian", fam: "Indo-European", rel: "Christianity", utc: 2, area: 4163, pop: 360000, note: "Broke away from Moldova in 1990. No UN member recognises it." },
  };
  const KEY = "atlas.states";
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  // (the state of your own passport or home always counts)
  const mineToo = id => { const p = window.PROFILE?.data; return !!p && (p.home === id || p.passports?.includes(id)); };
  const counts = id => { if (mineToo(id)) return true; const v = saved()[id]; return v == null ? !!S[id].on : !!v; };
  function setCounts(id, on) { const s = saved(); if (!!S[id].on === on) delete s[id]; else s[id] = on ? 1 : 0; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

  let hidden = {};   // country data of places that don't count, for their small card
  // called by app.js before anything is drawn; changes the entity list, the country data and the shapes
  async function recognise(entities, countries, shapes) {
    if (Object.keys(S).some(id => S[id].extra && counts(id))) {
      const x = await fetch("data/breakaway.json").then(r => r.json()).catch(() => null);
      for (const f of x?.features || []) if (counts(f.properties.part)) shapes.push(f);
    }
    for (const [id, s] of Object.entries(S)) {
      const part = s.part || id, mine = shapes.filter(f => f.properties.part === part);
      if (counts(id)) {
        if (s.on) continue;
        entities.push({ id, iso2: s.iso2 || "", name: s.name });
        countries[id] = { capital: s.capital, region: s.region, subregion: s.subregion, currencies: [{ code: s.cur[0], name: s.cur[1] }], drive: s.drive, main_lang: s.lang, lang_family: s.fam,
          religion: s.rel, utc_jan: s.utc, utc_jul: s.utc, area_km2: s.area, population: s.pop, flag: s.iso2 ? "🇪🇭" : "", limited: true };
        mine.forEach(f => { f.properties = { id, part: id, partName: s.name }; });
      } else if (s.on) {
        const i = entities.findIndex(e => e.id === id);
        if (i >= 0) { hidden[id] = { ...entities[i], ...(countries[id] || {}) }; entities.splice(i, 1); }
        delete countries[id];
        mine.forEach(f => { f.properties = { id: s.in, part: id, partName: s.name, ...(s.in ? {} : { disputed: `${s.name} · ${s.note}` }) }; });
      }
    }
  }

  // ---- names and dots -----------------------------------------------------------------------------------------
  const NAME = { FLK: "Falkland Islands", MAF: "Saint Martin (French side)", BLM: "Saint Barthélemy", FRO: "Faroe Islands", WLF: "Wallis and Futuna", SGS: "South Georgia", VIR: "US Virgin Islands", HMD: "Heard and McDonald Islands",
    ATF: "French Southern Lands", IOA: "Christmas and Cocos Islands", ATC: "Ashmore and Cartier Islands", MYT: "Mayotte", GIB: "Gibraltar", BES: "Caribbean Netherlands", TKL: "Tokelau", SHN: "Saint Helena, Ascension and Tristan da Cunha" };
  const OWNER = { MYT: "FRA", GIB: "GBR", BES: "NLD", TKL: "NZL" };   // no shape on the map, only a dot
  // v0.22.3: whose figure a territory shows when it has none of its own; "" where the map has nothing to say about the country either
  const THE = new Set("ARE BHS CAF COG COM DOM GBR GMB MDV MHL NLD PHL SLB SYC USA".split(" "));
  function borrowed(m, own, name) {
    if (!own || !name || m.value(own) == null || (m.id.startsWith("visa-") && m.classify(own) == null)) return "";   // (visa map without a passport: only asks for one)
    const c = (THE.has(own.id) ? "the " : "") + own.name, n = (/(Islands|Lands|Netherlands|Azores)\b|^Isle/.test(name) ? "the " : "") + name.replace(/(,| \().*/, "");
    return m.id === "visited" ? `Counted together with ${c}` : `Data for ${c}, not ${n}${n.endsWith("s") ? "’" : "’s"} own`;
  }
  const nameOf = part => NAME[part] || shapeOf(part)?.properties.partName || S[key(part)]?.name || part;
  const shapeOf = part => window.APP?.shapes.find(f => f.properties.part === part);
  const ownerOf = part => OWNER[part] ?? shapeOf(part)?.properties.id ?? null;
  const key = part => (part === "SAH" ? "ESH" : part);   // Natural Earth calls Western Sahara SAH
  const has = part => !!(T[part] || S[key(part)]);
  const points = () => Object.entries(T).filter(([, t]) => t[9]).map(([part, t]) => ({ part, id: OWNER[part], c: t[9] }));
  const all = () => [...new Set([...window.APP.shapes.filter(f => f.properties.id !== f.properties.part && has(f.properties.part)).map(f => f.properties.part), ...Object.keys(OWNER)])];

  // ---- visited on their own (v0.16) -----------------------------------------------------------------------------
  // Off unless the visitor switches it on in Settings (localStorage atlas.terrvisits): then a territory is only visited when it is
  // ticked itself (profile field "parts"), not because its country is. The number of countries stays the same either way.
  const VKEY = "atlas.terrvisits";
  // territories that are also a region of France or China on Your map (js/v11.js)
  const REGION = { GUF: "FRA-GUF", REU: "FRA-LRE", MTQ: "FRA-MTQ", GLP: "FRA-GUA", MYT: "FRA-MAY", HKG: "CHN-HK", MAC: "CHN-MO" };
  const isRegion = rid => Object.values(REGION).includes(rid);
  let separate = false;
  try { separate = localStorage.getItem(VKEY) === "1"; } catch { /* private mode */ }
  function setSeparate(on) {
    separate = on;
    try { if (on) localStorage.setItem(VKEY, "1"); else localStorage.removeItem(VKEY); } catch { /* private mode */ }
    const p = PROFILE.data;
    if (on && !p.partsFromRegions) {   // regions ticked before (French Guiana, Hong Kong ...) are taken over once
      p.partsFromRegions = 1;
      PROFILE.setParts([...p.parts, ...Object.keys(REGION).filter(k => window.REGION_SETTINGS?.marked(REGION[k]))]);
    } else PROFILE.setParts(p.parts);
  }
  const been = part => PROFILE.data.parts.includes(part);
  const markable = () => all().filter(part => COUNTRIES[ownerOf(part)]).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const visitedParts = () => (separate ? markable().filter(been) : []);
  const flagHtml = part => (T[part] ? `<img class="flag" alt="" src="flags/${T[part][0]}.svg">` : "");
  // the card of a country on Your map: a button for each of its territories
  function chips(c) {
    if (!separate || window.ACTIVE_MODE?.id !== "visited") return "";
    const ps = markable().filter(part => ownerOf(part) === c.id);
    return ps.length ? `<div class="vreg-card"><h3>Your territories <span class="count">${ps.filter(been).length} of ${ps.length}</span></h3><div class="vreg-chips">${ps.map(part =>
      `<button type="button" class="vreg-chip${been(part) ? " on" : ""}" data-vpart="${part}" aria-pressed="${been(part)}">${esc(nameOf(part))}</button>`).join("")}</div></div>` : "";
  }

  // ---- the small card -------------------------------------------------------------------------------------------
  const tile = (l, v, s) => (v ? `<div class="gl"><span class="gl-l">${esc(l)}</span><span class="gl-v${String(v).length > 13 ? " long" : ""}">${esc(v)}</span>${s ? `<span class="gl-s">${esc(s)}</span>` : ""}</div>` : "");
  function card(el, part) {
    const own = COUNTRIES[ownerOf(part)], t = T[part], pk = key(part), s = S[pk], h = hidden[part], m = window.ACTIVE_MODE, name = nameOf(part);
    const now = window.PEOPLE?.latest(pk) || {};
    const pop = now.pop ?? t?.[8] ?? h?.population ?? s?.pop;
    const status = t?.[1] || s?.note || shapeOf(part)?.properties.disputed?.split(" · ")[1] || "";
    const flag = t ? `<img class="flag" alt="" src="flags/${t[0]}.svg">` : h?.flag ? h.flag : s?.iso2 ? "🇪🇭" : "";
    const mine = separate && own && m?.id === "visited";
    const pv = own && m?.parts?.[part];   // the map has a value for this territory itself (v0.22.1)
    const rv = own && !mine && !pv && window.REGIONS?.ofPart(part, own.id, m);   // or as a region (Hong Kong, Réunion ...), the same figure as on the map
    const v = mine ? (been(part) ? "Visited" : "Still to explore") : pv ? pv[1] : rv ? rv.text : own && m && !m.noRows ? m.value(own) : null;
    const q = encodeURIComponent(name);
    el.innerHTML = `
      <button type="button" class="card-close" aria-label="Close card" title="Close (Esc)">×</button>
      <h2>${flag ? flag + " " : ""}${esc(name)}</h2>
      <p class="sub">${esc(t ? status : s && !counts(pk) ? "Not counted as a country in your settings" : status)}</p>
      <div class="badges">${own ? `<button type="button" class="badge terr-own" data-own="${own.id}">${own.flag || ""} Part of ${esc(own.name)} ›</button>${separate ? PROFILE.badge({ id: part, visited: been(part) }, true) : ""}` : ""}<button type="button" class="c-ico" data-share-view title="Share this place" aria-label="Share this place">${SHARE.ICON}</button></div>
      ${v != null ? `<div class="active-mode" style="--mc:${(rv ? rv.color : mine || pv ? m.legend.find(l => l.key === (pv ? pv[0] : been(part) ? "yes" : "no")).color : APP.colorOf(m, own)) || "var(--land-empty)"}"><span class="am-title">${esc(m.title)}</span><span class="am-value">${esc(v)}</span>${mine || pv || rv ? "" : `<span class="small terr-src">${esc(borrowed(m, own, name))}</span>`}</div>` : ""}
      <div class="glance">
        ${tile("People", pop === 0 ? "Nobody" : pop ? FMT.pop(pop) : null, pop === 0 ? "no permanent residents" : "")}
        ${tile("Main town", t?.[2] || h?.capital || s?.capital)}
        ${tile("Money", t?.[3] || h?.currencies?.[0]?.code || s?.cur?.[0], t && own && !t[3].startsWith(own.currencies?.[0]?.code || "?") ? `not ${own.currencies?.[0]?.code}` : "")}
        ${tile("Languages", t?.[4] || h?.main_lang || s?.lang)}
        ${tile("Clock", t ? `UTC${t[5] === "0" ? "" : t[5]}` : h?.utc_jan != null ? TZ.utc(h.utc_jan) : s?.utc != null ? TZ.utc(s.utc) : null, t ? "standard time" : "")}
        ${tile("Median age", now.age && now.age.toFixed(1), now.life ? `people live to ${Math.round(now.life)}` : "")}
      </div>
      ${t?.[6] ? `<h3>Getting in</h3><p class="terr-p">${esc(t[6])}</p>` : ""}
      ${t?.[7] ? `<h3>Good to know</h3><p class="terr-p">${esc(t[7])}</p>` : s && !t ? `<h3>Status</h3><p class="terr-p">${esc(s.note)}</p>` : ""}
      ${window.PEOPLE?.chartHtml && pop && now.pop ? `<h3>People over time</h3>${PEOPLE.chartHtml("pop", pk)}` : ""}
      <div class="card-actions terr-links"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${q}">Google Maps ↗</a>
        <a class="btn" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ \(.*/, "").replace(/ /g, "_"))}">Wikipedia ↗</a>
        ${shapeOf(part) && part !== "ATA" ? `<button type="button" class="btn" data-truesize="${ownerOf(part) || ""}" data-part="${part}">True size</button>` : ""}
        ${s ? `<button type="button" class="btn" data-settings="states">Change what counts</button>` : ""}</div>
      <p class="small terr-note">${own ? `${esc(name)} counts as ${esc(own.name)} on ${separate ? "every map except Your map" : `${pv || rv ? "almost every map" : "every map"}. <button type="button" class="link" data-settings="terr">Tick it separately</button>`}. `.replace("</button>. ", "</button> ") : ""}Entry rules change: check before you go.</p>`;
    el.scrollTop = 0;
  }
  document.addEventListener("click", ev => {
    const o = ev.target.closest?.("[data-own]"); if (o) APP.select(o.dataset.own, { zoomIn: true });
  });

  // ---- settings ---------------------------------------------------------------------------------------------------
  const settingsHtml = () => Object.entries(S).map(([id, s]) => `<label class="st-row"><span><b>${esc(s.name)}</b><small>${esc(s.note)} ${s.in ? `If off: shown as part of ${esc(COUNTRIES[s.in]?.name || s.in)}.` : "If off: shown in grey, without a country."}</small></span><input type="checkbox" class="sw-in" data-state="${id}" ${counts(id) ? "checked" : ""}></label>`).join("");
  return { get separate() { return separate; }, setSeparate, been, markable, visitedParts, flagHtml, chips, isRegion, REGION, borrowed, recognise, card, has, nameOf, ownerOf, points, all, settingsHtml, setCounts, counts, STATES: S, DATA: T };
})();
