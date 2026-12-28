/* v0.19.6: the country card and the map work together.
   1 Tap a fact on the card and the map shows it for every country. Facts named like their map are found by that name;
     the others are listed in MAP.
   2 What the card knows about the open map stands on top of it: the pie chart on the Religion map, the weather chart on
     Temperature, the entry rules on Visa (TOP). */
window.CARDMAP = (() => {
  const MAP = { "Travel advice": "risk", "Auswärtiges Amt": "risk", "Areas to avoid": "risk", "Other governments": "risk", Homicides: "safety", "LGBTQ+ attitudes": "lgbt-att", "LGBTQ+ equality": "lgbt",
    "Best months": "season", Currency: "currency", "Exchange rate": "fx", "Favourable?": "fx", Paying: "pay", "QR and phone pay": "pay",
    Required: "vaccines", "Highly recommended": "vaccines", Recommended: "vaccines", "Air (PM2.5)": "air", "City air (PM2.5)": "air",
    "Plug types": "plugs", Voltage: "plugs", Driving: "drive", "Time zone": "timezone", "Most spoken": "langfamily", "Official languages": "langfamily", "Language family": "langfamily",
    "Governing party": "politics", "Democracy (V-Dem)": "democracy", "Democracy over time": "democracy", "Corruption (CPI)": "corruption", "Corruption over time": "corruption", "Inequality (Gini)": "gini",
    "Population over time": "population", "GDP per capita": "gdp", "GDP per capita (PPP)": "gdp", "GDP per capita over time": "gdp", "Growth, 10-year average": "growth", "Development (HDI)": "hdi", "Life in the capital": "capital" };
  const TAB = { pop: "population", age: "age", life: "life", fert: "fert", sex: "sex" };   // the lines under "People over time"
  // rows from the sections below that belong to a map; "*" stands for the rest of a name ("From the airport (BKK)")
  const WX = "#weather", TOP = {
    religion: ["Religion"], population: ["People over time"], age: ["People over time", "Aged 65+"], life: ["People over time", "Doctors"], fert: ["People over time", "Child mortality"], sex: ["People over time"],
    urban: ["Life in the capital"], capital: ["Urban population"], density: ["Population", "Area"], migrants: ["Population"],
    democracy: ["Democracy over time", "Form of government"], corruption: ["Corruption over time"], politics: ["Governing party", "Form of government"], gov: ["Governing party", "Democracy (V-Dem)"], wparl: ["Women at work"], women: ["Women in parliament"], vote: ["Form of government"], army: ["Military service"], service: ["Military spending"],
    gdp: ["GDP per capita over time", "GDP per capita (PPP)", "Income group"], growth: ["GDP per capita over time"], hdi: ["Life expectancy", "GDP per capita", "Income group"], inflation: ["Exchange rate", "Favourable?"], gini: ["GDP per capita", "Extreme poverty"], poverty: ["GDP per capita", "Inequality (Gini)"], debt: ["Growth, 10-year average"], unemp: ["Women at work", "Jobs on farms"], exports: ["Biggest customer"], customer: ["Exports"],
    "visa-*": ["Visa area", "Arrival form", "Before you fly"], unions: ["Visa area"], risk: ["Travel advice", "Areas to avoid", "Emergency numbers"], safety: ["Emergency numbers"], lgbt: ["LGBTQ+ laws", "LGBTQ+ attitudes"], "lgbt-att": ["LGBTQ+ laws"],
    vaccines: ["Required", "Highly recommended", "Recommended", "Malaria"], malaria: ["Malaria", "Highly recommended"],
    season: ["Best months", WX], weather: [WX], rain: [WX], sun: [WX], climate: [WX],
    budget: ["Converter", "Tipping", "Cash or card?"], tipping: ["Tipping", "Converter"], pay: ["Cash or card?", "ATMs", "QR and phone pay"], fx: ["Converter", "Favourable?"], usdeur: ["Currency", "Converter"], currency: ["Converter", "Exchange rate"], coffee: ["Work for a beer"], beer: ["Work for a coffee"],
    plugs: ["Plug types", "Your plug*", "Voltage"], drive: ["Small scooter", "Road safety"], rides: ["Ride apps", "From the airport*", "Useful apps"], roads: ["Driving", "Emergency numbers"], timezone: ["Time zone*"], sunclock: ["Time zone*"],
    langfamily: ["Most spoken", "Official languages", "English"], english: ["Most spoken", "Official languages"], crowd: ["Tourism income", "UNESCO World Heritage"], tourism: ["Crowded or empty"], unesco: ["Crowded or empty"],
    alcohol: ["Favourite drink", "Work for a beer"], drink: ["Alcohol"], doctors: ["Life expectancy"], child: ["Life expectancy", "Doctors"], forest: ["Protected land"], protected: ["Forest"], renew: ["Nuclear power", "CO₂ per person"], nuclear: ["Renewable electricity"], co2: ["Renewable electricity"] };
  const card = document.getElementById("card"), known = id => (id && APP.modeById(id) ? id : null);
  const nameOf = dt => dt.textContent.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, "").trim();   // without the flag, which js/flags.js turns into a picture later
  let byName = null;

  function top() {
    card.querySelector(".fit")?.remove();
    const m = window.ACTIVE_MODE?.id, want = TOP[m] || (/^visa-/.test(m) && TOP["visa-*"]), place = card.querySelector(".glance"); if (!want || !place) return;
    const all = [...card.querySelectorAll(".kv > dt")], out = [];
    for (const w of want) for (const dt of all) {
      const n = nameOf(dt), dd = dt.nextElementSibling;
      if (w === WX ? n || !dd.querySelector(".wx, .climate") : w.endsWith("*") ? !n.startsWith(w.slice(0, -1)) : n !== w) continue;
      out.push(dt.cloneNode(true), dd.cloneNode(true));
    }
    if (!out.length) return;
    const dl = document.createElement("dl"); dl.className = "kv fit"; dl.append(...out);
    place.before(dl);
  }

  function mapOf(dt) {
    const name = nameOf(dt), dd = dt.nextElementSibling;
    if (!name) return dd?.querySelector(".wx, .climate") ? "weather" : null;
    if (name === "People over time") return known(TAB[dd.querySelector(".pc-tabs .on")?.dataset.pc]);
    byName ||= new Map(APP.groups().flatMap(([, ids]) => ids).map(id => [APP.modeById(id)?.label, id]));
    return known(MAP[name] || (/^Your plug|^German plug/.test(name) ? "plugs" : byName.get(name)));
  }
  function wire() {
    if (!window.APP?.groups) return;
    top();
    byName = null;   // the passports, and so the names of the visa maps, can change
    for (const dt of card.querySelectorAll(".kv > dt")) {
      const id = mapOf(dt), dd = dt.nextElementSibling; if (!id || !dd || dt.querySelector(".kv-map") || (id === window.ACTIVE_MODE?.id && dt.closest(".fit") && nameOf(dt) !== "People over time")) continue;
      dd.classList.add("kv-go");
      if (!nameOf(dt)) continue;
      const b = document.createElement("button");
      b.type = "button"; b.className = "kv-map"; b.title = "Show on the map";
      b.append(...dt.childNodes);
      dt.append(b);
      if (window.ACTIVE_MODE?.id === id) { b.classList.add("cur"); b.setAttribute("aria-current", "true"); }
    }
  }

  card.addEventListener("click", ev => {
    const name = ev.target.closest(".kv-map"), dd = ev.target.closest("dd.kv-go");
    if (!name && !dd) return;
    // links, the converter and the charts you slide along keep their own tap; so does marking text
    if (dd && (ev.target.closest("a, button, input, label, summary, .pc-box") || String(getSelection()))) return;
    const id = mapOf(name ? name.closest("dt") : dd.previousElementSibling); if (!id) return;
    APP.setMode(id);
    if (window.SHEET?.state) SHEET.snap("peek");
  });
  return { wire };
})();
