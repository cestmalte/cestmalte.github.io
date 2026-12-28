/* v0.14: maps that belong together share one entry in the map list and a row of tabs (Population: people, median age, life
   expectancy, children ...). Every tab is still a map of its own, so links, search, lists and favourites work as before.
   Also: the Rain map, one weather summary in the info box, and the favourite maps (localStorage atlas.favs).
   Loaded after all files that add maps, before search.js and app.js. */
window.FAMILIES = (() => {
  const esc = s => Card.esc(s);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } };
  const mode = id => MODES.find(m => m.id === id);

  // ---- Rain (the numbers were only on the card) -------------------------------------------------------------------
  const rainOf = c => c.climate?.rain?.[MONTH] ?? null;
  MODES.push({
    id: "rain", monthly: true, label: "Rain", filterable: true, greyNoData: true,
    get title() { return `Rain in the main city · ${MONTHS[MONTH]}`; },
    legend: [["0", "Under 25 mm: dry", "#f0dfae"], ["1", "25–60 mm", "#b9d6ec"], ["2", "60–120 mm", "#7fb2dd"], ["3", "120–250 mm: rainy", "#3f7fc0"], ["4", "Over 250 mm: very wet", "#1c4a86"]].map(([key, label, color]) => ({ key, label, color })),
    classify: c => { const r = rainOf(c); return r == null ? null : r < 25 ? "0" : r < 60 ? "1" : r < 120 ? "2" : r < 250 ? "3" : "4"; },
    value: c => { const r = rainOf(c); return r == null ? null : `${Math.round(r)} mm in ${MONTHS[MONTH]} (${c.climate.city})`; },
    note: "Average rain and snow in the month, in the capital or main city.",
  });
  if (window.MAP_INFO) {
    MAP_INFO.rain = { ...(MAP_INFO.weather || {}), what: "How much it usually rains in the capital or main city, month by month." };
    const un = { src: "United Nations, World Population Prospects 2024 (CC BY 3.0 IGO)", url: "https://population.un.org/wpp/", ed: "1950–2100, medium variant. Years after 2024 are a forecast", taken: "2026-12-25" };
    MAP_INFO.fert = { what: "How many children a woman has on average.", ...un };
    MAP_INFO.sex = { what: "How many men live in the country for every 100 women.", src: "World Bank, SP.POP.TOTL.FE.ZS (CC BY 4.0), based on the UN World Population Prospects; Taiwan: Ministry of the Interior, September 2026", url: "https://data.worldbank.org/indicator/SP.POP.TOTL.FE.ZS", ed: "2025; slider 1960–2050. Years after 2025 are a forecast", taken: "2026-12-27" };
    for (const id of ["population", "age", "life"]) if (MAP_INFO[id]) MAP_INFO[id] = { ...MAP_INFO[id], src: `${MAP_INFO[id].src}; other years: ${un.src}`, ed: `${MAP_INFO[id].ed || ""}. Slider: ${un.ed}` };
  }
  // one line with all three, on every weather map
  const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const weatherTip = c => {
    const k = c.climate; if (!k?.temp) return "";
    const bits = [`${Math.round(k.temp[MONTH])} °C`, k.rain && `${Math.round(k.rain[MONTH])} mm rain`, k.sun && `${(k.sun[MONTH] / DAYS[MONTH]).toFixed(0)} h sun`].filter(Boolean);
    return `<div class="tt-weather"><b>${bits.join(" · ")}</b>${window.SEASON?.strip(c) || ""}</div>`;
  };
  for (const id of ["season", "weather", "rain", "sun"]) if (mode(id)) mode(id).tip = weatherTip;
  // politics and money maps say the neighbouring values too, so one look is enough
  const also = (ids, names) => ids.forEach(id => { const m = mode(id); if (m && !m.tip) m.tip = c => { const r = ids.filter(x => x !== id && mode(x)).map(x => { const k = mode(x).classify(c); const l = k != null && mode(x).legend.find(q => q.key === k)?.label; return l && `${names[x]}: ${esc(l.split(/[:(·]/)[0].trim())}`; }).filter(Boolean);
    return r.length ? `<div class="tt-also">${r.join("<br>")}</div>` : ""; }; });

  // ---- families -------------------------------------------------------------------------------------------------------
  // [group, [entry ...]]; an entry is one map id, or { key, label, maps: [[map id, tab]] }
  const visaMaps = () => MODES.filter(m => m.id.startsWith("visa-p")).map((m, i, a) => [m.id, a.length > 1 ? m.label.replace(/ passport$/, "") : "Your passport"]);
  const defs = () => [
    ["Personal", ["visited"]],
    ["World", [{ key: "world", label: "World map", maps: [["plain", "Plain"], ["physical", "Landscape"], ["night", "Night"]] },
      { key: "living", label: "Living Earth", maps: [["earth", "Seasons"], ["wind", "Wind"], ["quakes", "Earthquakes"], ["storms", "Storms"], ["drift", "Continents"], ["migrations", "Migrations"]] }, "history", "explorers"]],
    ["Before you go", [{ key: "visa", label: "Visa", maps: [...visaMaps(), ["unions", "Visa-free travel"]] }, "risk",
      { key: "health", label: "Health", maps: [["vaccines", "Vaccines"], ["malaria", "Malaria"], ["water", "Tap water"], ["air", "Air quality"]] },
      "safety",
      { key: "lgbt", label: "LGBTQ+", maps: [["lgbt", "Laws"], ["lgbt-att", "Acceptance"]] },
      { key: "tourism", label: "Tourism", maps: [["crowd", "Crowded or empty"], ["tourism", "Income"], ["unesco", "World Heritage"]] }]],
    ["Weather", [{ key: "weather", label: "Weather", maps: [["season", "Travel season"], ["weather", "Temperature"], ["rain", "Rain"], ["sun", "Sun"]] }, "climate"]],
    ["Money", [{ key: "costs", label: "Costs", maps: [["budget", "Daily budget"], ["coffee", "Coffee"], ["beer", "Beer"], ["tipping", "Tipping"], ["pay", "Payment methods"]] }, { key: "rate", label: "Exchange rate", maps: [["fx", "Your rate"], ["usdeur", "USD and EUR"], ["currency", "Currencies"]] }]],
    ["On the ground", ["plugs", { key: "around", label: "Getting around", maps: [["drive", "Driving side"], ["rides", "Ride apps"], ["roads", "Road safety"]] }, { key: "time", label: "Time zones", maps: [["timezone", "Time difference"], ["sunclock", "Wrong time zones"]] }]],
    ["People & culture", [{ key: "lang", label: "Language", maps: [["langfamily", "Families"], ["english", "English speakers"]] }, "religion", "friendly", { key: "sport", label: "Sport", maps: [["sport", "National sport"], ["sportpop", "Most popular"]] }]],
    ["Facts & figures", [{ key: "people", label: "Population", maps: [["population", "Population"], ["age", "Median age"], ["life", "Life expectancy"], ["fert", "Fertility rate"], ["sex", "Gender ratio"]] },
      { key: "city", label: "Urban population", maps: [["urban", "Total"], ["capital", "In the capital"], ["density", "Density"]] },
      { key: "politics", label: "Politics", maps: [["democracy", "Democracy"], ["corruption", "Corruption"], ["politics", "Left or right"]] },
      { key: "economy", label: "Economy", maps: [["gdp", "GDP per capita"], ["growth", "GDP growth"], ["inflation", "Inflation"], ["gini", "Income inequality"], ["hdi", "Quality of life"]] },
      { key: "work", label: "Work and debt", maps: [["debt", "Government debt"], ["unemp", "Unemployment"], ["women", "Women at work"], ["farm", "Farm jobs"]] },
      { key: "trade", label: "Trade", maps: [["exports", "Exports"], ["customer", "Biggest customer"], ["remit", "Money sent home"]] },
      { key: "state", label: "Government", maps: [["gov", "Form"], ["wparl", "Women in parliament"], ["vote", "Voting age"], ["service", "Military service"], ["army", "Military spending"]] },
      { key: "society", label: "Society", maps: [["internet", "Internet"], ["poverty", "Extreme poverty"], ["child", "Child mortality"], ["migrants", "Born abroad"]] },
      { key: "habits", label: "Habits and health", maps: [["alcohol", "Alcohol"], ["drink", "Favourite drink"], ["smoke", "Smoking"], ["weight", "Overweight"], ["doctors", "Doctors"]] },
      { key: "nature", label: "Nature", maps: [["forest", "Forest"], ["protected", "Protected land"], ["peak", "Highest point"]] },
      { key: "energy", label: "Energy", maps: [["renew", "Renewable"], ["nuclear", "Nuclear"], ["co2", "CO₂ per person"], ["access", "Electricity at home"]] }]],
  ];
  let menu = null;
  function build() {   // once, when app.js asks for the groups: by then the visitor's passports are known
    menu = defs().map(([g, es]) => [g, es.map(e => (typeof e === "string" ? (mode(e) ? { key: e, label: mode(e).label, maps: [[e, ""]] } : null) : { ...e, maps: e.maps.filter(([id]) => mode(id)) })).filter(e => e?.maps.length)]).filter(([, es]) => es.length);
    also(["democracy", "corruption", "politics"], { democracy: "Democracy", corruption: "Corruption", politics: "Government" });
    also(["vaccines", "malaria", "water"], { vaccines: "Vaccines", malaria: "Malaria", water: "Tap water" });
    return menu;
  }
  const entries = () => (menu || build()).flatMap(([, es]) => es);
  const familyOf = id => entries().find(e => e.maps.some(([m]) => m === id));
  const tabOf = id => familyOf(id)?.maps.find(([m]) => m === id)?.[1] || "";
  // an entry opens the tab you used last
  const viewOf = e => { const v = ls("atlas.tab." + e.key); return e.maps.some(([m]) => m === v) ? v : e.maps[0][0]; };
  window.V09_GROUPS = () => build().map(([g, es]) => [g, es.flatMap(e => e.maps.map(([id]) => id))]);
  const nameOf = id => { const e = familyOf(id), t = tabOf(id); return !e ? mode(id)?.label || id : e.key === "living" ? SOLO[id] : e.key === "visa" && !t.startsWith(e.label) ? `${e.label}: ${t}` : e.maps.length < 2 ? e.label : t.startsWith(e.label) ? t : `${e.label}: ${t.replace(/^(?!LGBT|English|GDP|USD|World H|CO₂)./, c => c.toLowerCase())}`; };
  // names Malte chose for a map that stands on its own (favourites), where the tab alone says too little
  const SOLO = { coffee: "Work for a coffee", beer: "Work for a beer", tourism: "Tourism income", unesco: "UNESCO World Heritage", density: "Population density", farm: "Jobs on farms", gov: "Form of government", renew: "Renewable electricity", nuclear: "Nuclear power", unions: "Visa-free travel", fx: "Exchange rate", usdeur: "USD and EUR accepted", langfamily: "Language families", english: "English speakers", sportpop: "Most popular sport", urban: "Urbanisation rate", capital: "Capital dominance", politics: "Political left–right map", plain: "Plain", physical: "Landscape", night: "Night", earth: "Breathing Earth", wind: "Wind and currents", quakes: "Restless Earth", storms: "Storm tracks", drift: "Drifting continents", migrations: "Great migrations" };
  const shortName = id => { const e = familyOf(id); return SOLO[id] || (!e || e.maps.length < 2 ? e?.label || mode(id)?.label || id : e.key === "lgbt" ? `${e.label} ${tabOf(id).toLowerCase()}` : e.key === "visa" ? `${e.label}: ${tabOf(id)}` : tabOf(id)); };
  document.addEventListener("atlas:mode", ev => { const e = familyOf(ev.detail); if (e && e.maps.length > 1) ls("atlas.tab." + e.key, ev.detail); });

  function tabsHtml(id, cls = "fam-tabs") {
    const e = familyOf(id); if (!e || e.maps.length < 2) return "";
    return `<div class="${cls}" role="tablist" aria-label="${esc(e.label)}">${e.maps.map(([m, t]) => `<button type="button" role="tab" data-tabmap="${m}" class="${m === id ? "on" : ""}" aria-selected="${m === id}">${esc(t)}</button>`).join("")}</div>`;
  }
  document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-tabmap]"); if (b) APP.setMode(b.dataset.tabmap); });

  // ---- the map list ---------------------------------------------------------------------------------------------------
  function menuHtml() {
    const f = favs();
    return `<button type="button" class="mp-close" aria-label="Close the list of maps">×</button><section class="mp-fav"><h3>Your maps <button type="button" class="mp-shelf">Show pictures</button><button type="button" class="mp-edit" data-settings="favs">Edit</button></h3><div>${f.map(id => `<button type="button" data-id="${id}" class="${id === "visited" ? "mine" : ""}">${esc(shortName(id))}</button>`).join("")}</div></section><div class="mp-groups">` +
      (menu || build()).filter(([g]) => g !== "Personal").map(([g, es]) => `<section><h3>${esc(g)}</h3>${es.map(e => `<button type="button" data-id="${viewOf(e)}" data-fam="${e.key}">${esc(e.label)}${e.maps.length > 1 ? `<small>${e.maps.map(([, t]) => esc(t)).join(", ")}</small>` : ""}</button>`).join("")}</section>`).join("") + "</div>";
  }

  // ---- favourites ---------------------------------------------------------------------------------------------------------
  const START = ["visited", "visa-p0", "season", "budget", "risk", "timezone"];
  function favs() {
    let l = null; try { l = JSON.parse(ls("atlas.favs")); } catch { /* broken entry */ }
    if (!Array.isArray(l)) { const rec = window.X2?.recommended?.() || []; l = rec.length ? ["visited", ...rec.filter(x => x !== "visited")] : START; }   // the interests of earlier versions become favourites
    return [...new Set(l.map(x => (x === "political" ? "plain" : x)))].filter(mode);   // the Countries map was removed in v0.14.10
  }
  function setFavs(l) { ls("atlas.favs", JSON.stringify(l)); document.dispatchEvent(new CustomEvent("atlas:favs")); }
  const toggleFav = id => { const f = favs(), on = f.includes(id); setFavs(on ? f.filter(x => x !== id) : [...f, id]); return !on; };
  const STAR = on => `<svg viewBox="0 0 24 24" width="17" height="17" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.800l5.900-.800z"/></svg>`;
  const starHtml = id => { const on = favs().includes(id); return `<button type="button" class="fav-star${on ? " on" : ""}" data-fav="${id}" aria-pressed="${on}" title="${on ? "Remove from your maps" : "Add to your maps"}" aria-label="${on ? "Remove from your maps" : "Add to your maps"}">${STAR(on)}</button>`; };
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-fav]"); if (!b) return;
    ev.stopPropagation();
    const on = toggleFav(b.dataset.fav); window.V10?.toast(on ? `“${shortName(b.dataset.fav)}” is now one of your maps` : `“${shortName(b.dataset.fav)}” removed from your maps`);
    APP.paint();
  }, true);
  return { tabsHtml, menuHtml, familyOf, nameOf, shortName, favs, setFavs, starHtml, entries, groups: () => menu || build(), START, get label() { return id => nameOf(id); } };
})();
