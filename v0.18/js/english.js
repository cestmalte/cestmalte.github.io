/* "English spoken": how far English gets you, for every country (v0.17.3).
   One question everywhere: what share of people can hold a simple conversation in English?
   Asked in a survey or census -> the figure and its source. Never asked, or only old and contradictory
   figures -> our own estimate, given as a level and never as a number, and marked as an estimate.
   Loaded after modes.js and before profile.js, which calls ENGLISH_SPOKEN.apply(c) for every country. */
window.ENGLISH_SPOKEN = (() => {
  // highest first; from = lowest share in the level
  const LEVELS = [
    { key: "main", label: "Main language", say: "English is the main language", color: "var(--en-6)" },
    { key: "e75", from: 75, label: "Almost everyone (75%+)", range: "over 75%", say: "Almost everyone speaks English", color: "var(--en-5)" },
    { key: "e50", from: 50, label: "Most people (50–75%)", range: "50–75%", say: "Most people speak English", color: "var(--en-4)" },
    { key: "e30", from: 30, label: "Many (30–50%)", range: "30–50%", say: "Many people speak English", color: "var(--en-3)" },
    { key: "e10", from: 10, label: "Some (10–30%)", range: "10–30%", say: "Some people speak English", color: "var(--en-2)" },
    { key: "e0", from: 0, label: "Few (under 10%)", range: "under 10%", say: "Few people speak English", color: "var(--en-1)" },
  ];
  const BY = Object.fromEntries(LEVELS.map(l => [l.key, l]));

  // Asked: share who can hold a conversation in English, in %
  const EB = "Eurobarometer 2023";
  const ASKED = {};
  // Special Eurobarometer 540, fieldwork Sept/Oct 2023, English as a language other than the mother tongue
  Object.entries({ AUT: 54, BEL: 58, BGR: 29, CYP: 73, CZE: 41, DEU: 65, DNK: 87, EST: 58, GRC: 51, ESP: 38, FIN: 81, FRA: 40, HRV: 41, HUN: 30,
    ITA: 33, LTU: 44, LUX: 68, LVA: 54, MLT: 86, NLD: 93, POL: 27, PRT: 41, ROU: 25, SWE: 90, SVN: 61, SVK: 38 }).forEach(([id, n]) => { ASKED[id] = [n, EB]; });
  Object.assign(ASKED, {
    MNE: [38, "census 2023"],
    ARM: [29, "Caucasus Barometer 2024"], GEO: [26, "Caucasus Barometer 2024"],   // intermediate + advanced
    UKR: [28, "Razumkov Centre 2023, including people who speak only a little"],
    JPN: [15, "Oricon survey 2018, ages 10–50"],
    IND: [11, "census 2011"], LKA: [18, "census 2012"], TKM: [3, "census 2022"], AFG: [6, "Asia Foundation 2018"],
    PHL: [64, "census 2000"],
    GHA: [67, "census 2021, reading and writing"], TZA: [22, "census 2022, reading and writing"], RWA: [21, "census 2022, reading and writing"],
    ZAF: [51, "census 2022 and Crystal 2003"],
    SLB: [73, "census 2019"], VUT: [57, "census 2020, reading and writing"], KIR: [73, "census 2010"],
  });

  // English is what people speak with each other every day, at home or as the shared language of the country
  const MAIN = "USA GBR IRL CAN AUS NZL ATG BHS BRB DMA GRD JAM KNA LCA TTO VCT BLZ GUY SGP".split(" ");

  // Our estimates (Dec 2026), from school language, official status, older surveys and how travellers get by
  const ESTIMATE = {
    e75: "NOR ISL ARE LBR FJI NRU PLW MHL",
    e50: "MCO ISR QAT BHR KWT MYS BRN MDV KEN NGA ZWE SLE BWA NAM MUS SYC FSM WSM TON SUR",
    e30: "CHE LIE SMR VAT ALB BIH MKD SRB XKX CYN JOR LBN SAU OMN BTN UGA ZMB CMR LSO SWZ GMB PNG TUV",
    e10: "AND MDA BLR TUR IRQ PSE SYR IRN KAZ PAK NPL THA KHM TLS KOR TWN EGY MAR TUN SDN SSD ERI MWI CPV ARG CHL URY MEX CRI PAN DOM",
    e0: "RUS AZE YEM KGZ UZB TJK BGD IDN VNM LAO MMR CHN MNG PRK DZA LBY ETH SOM DJI BDI COM MDG MOZ AGO CAF COD COG GAB GNQ STP TCD "
      + "BEN BFA CIV GIN GNB MLI MRT NER SEN TGO BRA COL ECU PER BOL PRY VEN GTM HND NIC SLV CUB HTI",
  };
  const LEVEL = {};
  Object.entries(ESTIMATE).forEach(([k, ids]) => ids.split(" ").forEach(id => { LEVEL[id] = k; }));
  Object.entries(ASKED).forEach(([id, [n]]) => { LEVEL[id] = LEVELS.find(l => n >= l.from).key; });
  MAIN.forEach(id => { LEVEL[id] = "main"; });

  // an official language, by law or in practice, without being the main one
  const OFFICIAL = new Set(("MLT SGP IND PAK PHL BWA CMR SWZ GMB GHA KEN LSO LBR MWI MUS NAM NGA RWA SLE ZAF SSD SDN TZA UGA ZMB ZWE SYC "
    + "FJI KIR MHL FSM NRU PLW PNG WSM SLB TON TUV VUT").split(" "));

  function apply(c) {
    delete c.en_pct; delete c.en_l1; delete c.en_native;   // the old Wikipedia figures
    c.english = LEVEL[c.id];
    const a = ASKED[c.id];
    if (a) { c.en_pct = a[0]; c.en_src = a[1]; }
    c.en_official = OFFICIAL.has(c.id);
  }
  const official = c => (c.en_official && c.english !== "main" ? "official language" : "");
  const from = c => (c.english === "main" ? "" : c.en_pct != null ? c.en_src : "our estimate");
  const share = c => (c.english === "main" ? BY.main.say : c.en_pct != null ? `${c.en_pct}% speak English` : `${BY[c.english].say} (${BY[c.english].range})`);
  const value = c => (c.english ? [share(c), official(c), from(c)].filter(Boolean).join(" · ") : null);
  const tile = c => (!c.english || c.english === "main" ? "" : c.en_pct != null ? `${c.en_pct}% speak English` : BY[c.english].say.replace("people speak", "speak"));
  // on a list grouped by level
  const detail = c => (c.english === "main" ? "" : c.en_pct != null ? c.en_pct + "%" : "estimate");
  const card = c => (c.english ? `${share(c)} <span class="small">${[official(c), from(c)].filter(Boolean).join(", ")}</span>` : null);

  Object.assign(MODES.find(m => m.id === "english"), {
    title: "How many people speak English",
    legend: LEVELS.map(({ key, label, color }) => ({ key, label, color })),
    classify: c => c.english ?? null, value,
    note: "Share of people who can hold a simple conversation in English, from surveys and censuses. Where nobody has asked, the level is our estimate, and the card says so. Cities, hotels and younger people are usually well above the average.",
  });
  return { apply, card, tile, detail, LEVEL, ASKED, OFFICIAL };
})();
