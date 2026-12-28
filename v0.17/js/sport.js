/* v0.14: Sport: the national sport (by law, or by long tradition) and the most popular sport.
   National sport: Wikipedia, "National sport" (CC BY-SA 4.0), read 2026-12-25. Most popular: our own estimate. */
(() => {
  const K = {
    football: ["Football", "#4f9d5b"], cricket: ["Cricket", "#d8b13c"], rugby: ["Rugby and Australian football", "#7a5230"], basketball: ["Basketball", "#e08a3c"],
    baseball: ["Baseball", "#4a7fb8"], american: ["American football", "#33507d"], winter: ["Ice hockey and skiing", "#8fc3dc"], fight: ["Wrestling and martial arts", "#b8433a"],
    horse: ["Horse and camel sports", "#a98bc4"], ball: ["Volleyball, handball, table tennis ...", "#e59aa8"], local: ["A sport of their own", "#2f8f86"],
  };
  // country: [colour group, sport(s), year of the law (if any)]
  const N = {
    ARG: ["horse", "Pato (a ball game on horseback)", 1953], CAN: ["winter", "Ice hockey in winter, lacrosse in summer", 1994], CHL: ["horse", "Chilean rodeo", 1962], COL: ["local", "Tejo (throwing discs at gunpowder targets)", 2000],
    MEX: ["horse", "Charrería (Mexican rodeo)", 1933], NPL: ["ball", "Volleyball", 2017], PHL: ["fight", "Arnis (stick fighting)", 2009], KOR: ["fight", "Taekwondo", 2018], LKA: ["ball", "Volleyball", 1991], URY: ["horse", "Destrezas criollas (gaucho skills)", 2006],
    AFG: ["horse", "Buzkashi (polo with a goat carcass)"], ATG: ["cricket", "Cricket"], BRB: ["cricket", "Cricket"], GRD: ["cricket", "Cricket"], GUY: ["cricket", "Cricket"], JAM: ["cricket", "Cricket"], AUT: ["winter", "Alpine skiing"], SVN: ["winter", "Alpine skiing"],
    BGD: ["local", "Kabaddi (tag and wrestling in one)"], BTN: ["local", "Archery"], BRA: ["football", "Football and capoeira"], KHM: ["fight", "Bokator"], CHN: ["ball", "Table tennis"], CUB: ["baseball", "Baseball"], DOM: ["baseball", "Baseball"], PAN: ["baseball", "Baseball"], TWN: ["baseball", "Baseball"],
    CZE: ["winter", "Ice hockey"], LVA: ["winter", "Ice hockey"], DNK: ["football", "Football and handball"], EST: ["basketball", "Basketball and rallying"], FJI: ["rugby", "Rugby union"], GEO: ["rugby", "Rugby union"], MDG: ["rugby", "Rugby union"], NZL: ["rugby", "Rugby union"],
    FIN: ["local", "Pesäpallo (Finnish baseball)"], HTI: ["football", "Football"], ITA: ["football", "Football"], MUS: ["football", "Football"], ESP: ["football", "Football"], ISL: ["fight", "Glíma (Viking wrestling) and handball"], IND: ["cricket", "Cricket, field hockey and kabaddi"], IDN: ["ball", "Badminton and pencak silat"],
    IRN: ["fight", "Freestyle wrestling"], IRL: ["local", "Gaelic games (hurling, Gaelic football)"], JPN: ["fight", "Sumo, and baseball"], LTU: ["basketball", "Basketball"], SRB: ["basketball", "Basketball"], MYS: ["ball", "Sepak takraw (volleyball with the feet)"], MNG: ["fight", "Wrestling, horse racing and archery"],
    MNE: ["ball", "Water polo"], MMR: ["local", "Chinlone (keeping a cane ball in the air)"], NRU: ["rugby", "Australian rules football"], NOR: ["winter", "Cross-country skiing"], PAK: ["ball", "Field hockey"], PNG: ["rugby", "Rugby league"], PER: ["ball", "Paleta frontón"], POL: ["ball", "Volleyball and speedway"],
    ROU: ["local", "Oină (a cousin of baseball)"], RUS: ["winter", "Bandy (hockey with a ball)"], SAU: ["horse", "Camel racing, horse racing and falconry"], SWE: ["football", "Football, skiing and ice hockey"], TJK: ["fight", "Gushtigiri wrestling"], THA: ["fight", "Muay Thai"], TUR: ["horse", "Jereed (javelins on horseback) and oil wrestling"],
    GBR: ["football", "Football and cricket"], USA: ["baseball", "Baseball, and American football"],
  };
  // most popular: football unless listed here
  const P = {
    cricket: ["Cricket", "IND PAK BGD LKA AFG NPL GUY BRB ATG GRD VCT DMA LCA KNA"], rugby: ["Rugby", "NZL FJI WSM TON"], baseball: ["Baseball", "CUB DOM VEN NIC PAN JPN TWN KOR PLW"], basketball: ["Basketball", "LTU PHL CHN MHL FSM BHS"],
    winter: ["Ice hockey", "CAN LVA FIN"], american: ["American football", "USA"], fight: ["Wrestling", "MNG"], local: ["Gaelic games", "IRL"],
  };
  const pop = { AUS: ["rugby", "Australian rules football"], NRU: ["rugby", "Australian rules football"], PNG: ["rugby", "Rugby league"] };
  for (const [k, [name, ids]] of Object.entries(P)) for (const id of ids.split(" ")) pop[id] = [k, name];
  const popOf = c => (c.id === "ATA" ? null : pop[c.id] || ["football", "Football"]);
  const legend = Object.entries(K).map(([key, [label, color]]) => ({ key, label, color }));
  MODES.push(
    { id: "sport", label: "National sport", title: "National sport", filterable: true, greyNoData: true, noDataLabel: "None that is official or widely agreed", legend,
      classify: c => N[c.id]?.[0] ?? null,
      value: c => { const n = N[c.id]; return n ? `${n[1]} · ${n[2] ? `by law since ${n[2]}` : "by tradition"}` : `None that is official or widely agreed (most popular: ${popOf(c)[1].toLowerCase().replace("american", "American").replace("australian", "Australian").replace("gaelic", "Gaelic")})`; },
      note: "Only about a dozen countries have written their national sport into law. The others are named after long tradition. Coloured by the first sport where a country has several." },
    { id: "sportpop", label: "Most popular sport", title: "Most popular sport", filterable: true, greyNoData: true, legend,
      classify: c => popOf(c)?.[0] ?? null, value: c => popOf(c)?.[1] ?? null,
      note: "The sport most people follow. In many countries two or three are close to each other." });
  if (window.MAP_INFO) {
    MAP_INFO.sport = { what: "The sport that stands for the country, by law or by tradition.", src: "Wikipedia, National sport (CC BY-SA 4.0)", url: "https://en.wikipedia.org/wiki/National_sport", ed: "", taken: "2026-12-25" };
    MAP_INFO.sportpop = { what: "The sport most people in the country follow.", src: "Our own estimate from general knowledge of leagues, TV audiences and players", ed: "", taken: "2026-12-25", estimate: true };
  }
})();
