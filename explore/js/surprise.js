/* v0.18.10: "Surprise me": a surprising place or story on the map it belongs to, instead of a random country with its best
   months. It opens the map, flies there and tells the story in the box the Night map's things to see use (css/history.css).
   Some stories come from the maps themselves (night, migrations, explorers, strange clocks), the others are in LIST.
   Nothing comes twice until you have seen everything (localStorage atlas.surprise = what is still to come).
   Loaded after nightsights.js, migrations.js, explorers.js and history.js, before app.js.
   Facts checked 2026-12-28: Wikipedia and our own data (data/facts.json, data/landscape.json); figures of a story come from there. */
window.SURPRISE = (() => {
  const esc = s => Card.esc(s);
  // m: the map, id: the country behind the button, ll + w: where to look and how many degrees fit into the free part of the map,
  // pin: a ring around a place that is hard to see, on: the countries with an outline (otherwise the one of the button), circle: degrees, run: what the map has to do first
  const LIST = [
    // ---- borders ----
    { t: "Yesterday and tomorrow", sub: "The Diomede Islands", m: "timezone", ll: [-168.98, 65.77], w: 16, pin: 1, d: "Two islands in the Bering Strait, less than 4 km apart. One is American, the other Russian, and the date line runs between them. From one shore you look across at the next day: the clocks are 21 hours apart in winter." },
    { t: "The land nobody wants", sub: "Bir Tawil, between Egypt and Sudan", m: "plain", on: ["EGY", "SDN"], ll: [33.75, 21.87], w: 12, pin: 1, d: "There are two old border lines, from 1899 and 1902. Each country insists on the one that gives it a bigger piece of land by the sea, and that line leaves Bir Tawil to the other. So 2,060 km² of desert belong to no one." },
    { t: "A border through the front door", sub: "Baarle, Belgium and the Netherlands", m: "plain", id: "BEL", on: ["BEL", "NLD"], ll: [4.93, 51.44], w: 5, pin: 1, d: "22 pieces of Belgium lie inside the Netherlands here, and 7 pieces of the Netherlands lie inside or next to those. The border cuts through houses, shops and cafés." },
    { t: "An island that changes country", sub: "Pheasant Island, France and Spain", m: "plain", on: ["ESP", "FRA"], ll: [-1.77, 43.34], w: 7, pin: 1, d: "From February to July this small island in the Bidasoa river is Spanish, from August to January French. It has gone back and forth like that since the 17th century. Nobody lives on it." },
    { t: "Two borders from the sea", sub: "Uzbekistan and Liechtenstein", m: "plain", id: "UZB", on: ["UZB", "LIE"], ll: [64, 41.5], w: 34, d: "Many countries have no coast. Only two have nothing but neighbours without a coast: Uzbekistan and tiny Liechtenstein. From there you always cross at least two borders to reach the ocean." },
    { t: "Invaded by mistake", sub: "Liechtenstein, 2007", m: "service", id: "LIE", ll: [9.55, 47.15], w: 5, pin: 1, d: "In March 2007 about 170 Swiss soldiers got lost in the dark and the rain and marched more than a kilometre into Liechtenstein. Nobody there noticed, and there is no army since 1868. The Swiss reported it themselves and said sorry." },
    { t: "A navy without a sea", sub: "Bolivia", m: "service", id: "BOL", ll: [-66, -17], w: 26, d: "Bolivia lost its coast to Chile in the War of the Pacific in the 1880s. It still has a navy with about 5,000 people, who patrol the rivers and Lake Titicaca." },
    // ---- time ----
    { t: "The day that never was", sub: "Samoa, 30 December 2011", m: "timezone", id: "WSM", ll: [-172.1, -13.8], w: 30, pin: 1, d: "People in Samoa went to bed on Thursday and woke up on Saturday. The country had jumped over the date line, to share its working week with Australia and New Zealand. Friday was left out." },
    { t: "Quarter to", sub: "Nepal", m: "timezone", id: "NPL", ll: [84.1, 28.3], w: 18, d: "Nepal is 5 hours and 45 minutes ahead of London, and 15 minutes ahead of India. Hardly any other place in the world has a clock that is a quarter of an hour off." },
    { t: "First into the new year", sub: "Kiribati", m: "timezone", id: "KIR", ll: [-157.4, 1.9], w: 60, pin: 1, d: "The Line Islands are south of Hawaii and have the same time of day, but a different date: they are a full day ahead. Nowhere does a new year begin earlier. Kiribati is also the only country with land in all four hemispheres." },
    // ---- roads, laws, states ----
    { t: "The country that changed sides", sub: "Samoa, 2009", m: "drive", id: "WSM", ll: [-172.1, -13.8], w: 50, pin: 1, d: "On 7 September 2009 all of Samoa switched from driving on the right to driving on the left. The reason was cheap used cars: Australia and New Zealand drive on the left, and that is where most relatives live." },
    { t: "Ruled by a bishop and a president", sub: "Andorra", m: "gov", id: "AND", ll: [1.55, 42.55], w: 7, pin: 1, d: "Andorra has two heads of state, and neither is from Andorra: the bishop of Urgell in Spain and the president of France. The idea goes back to a treaty of 1278. It makes the French president a prince as well." },
    { t: "The country that gave up its army", sub: "Costa Rica", m: "service", id: "CRI", ll: [-84.1, 9.9], w: 18, d: "After a short civil war Costa Rica abolished its army on 1 December 1948 and wrote that into the constitution. It has managed without one ever since." },
    { t: "Most seats go to women", sub: "Rwanda", m: "wparl", id: "RWA", ll: [29.9, -1.95], w: 22, pin: 1, d: "Women hold 64 of 100 seats in Rwanda’s parliament. No other parliament on this map has a higher share." },
    { t: "The year beer became legal", sub: "Iceland, 1989", m: "beer", id: "ISL", ll: [-18.8, 64.9], w: 16, d: "Wine and spirits were allowed again long before, but strong beer stayed forbidden in Iceland until 1 March 1989. The day is still celebrated as Beer Day." },
    // ---- people ----
    { t: "55 visitors for every local", sub: "San Marino", m: "crowd", id: "SMR", ll: [12.46, 43.94], w: 8, pin: 1, d: "No other country on this map is as crowded compared with its size: in 2019 San Marino had 1.9 million visitors, most of them just for the day. About 34,000 people live there." },
    { t: "A language that crossed the ocean", sub: "Madagascar", m: "langfamily", id: "MDG", ll: [75, -10], w: 88, d: "Madagascar lies next to Africa, but its language comes from Borneo, about 7,000 km away. People sailed across the Indian Ocean well over a thousand years ago. The closest relative of Malagasy is still spoken by a river in southern Borneo." },
    { t: "A language without relatives", sub: "The Basque Country", m: "langfamily", id: "ESP", ll: [-2.2, 43.1], w: 12, pin: 1, d: "All the languages around it belong to one big family. Basque doesn’t, and nobody has found another language it is related to. It was probably there before the others came." },
    { t: "Over 800 languages", sub: "Papua New Guinea", m: "langfamily", id: "PNG", ll: [145.5, -6.3], w: 24, d: "No country has more languages. Mountains and rainforest kept the valleys apart for thousands of years, so in many of them people speak a language of their own." },
    { t: "Half of all people live here", sub: "Around a small town in Myanmar", m: "population", ll: [99.9, 21.7], w: 68, circle: 29.7, d: "Draw a circle with a radius of 3,300 km around Mong Khet, a town in the hills of Myanmar. More people live inside it than outside, although a good part of it is sea, desert and the Himalayas. The economist Danny Quah worked it out." },
    { t: "Emptiest and still crowded", sub: "Mongolia", m: "capital", id: "MNG", ll: [104, 46.8], w: 34, d: "Mongolia has 2.3 people per square kilometre, fewer than any other country. Yet its capital Ulaanbaatar is famous for traffic jams, because almost half of all Mongolians live there." },
    { t: "Three out of four are from abroad", sub: "Qatar", m: "migrants", id: "QAT", ll: [51.2, 25.3], w: 16, pin: 1, d: "77 of 100 people in Qatar were born in another country. Most came to work, many of them from India, Nepal and Bangladesh." },
    // ---- money ----
    { t: "Half an economy from abroad", sub: "Tajikistan", m: "remit", id: "TJK", ll: [71, 38.8], w: 24, d: "Money sent home by people who work abroad, mostly in Russia, is worth 58 percent of what Tajikistan’s own economy makes. That is more than anywhere else." },
    { t: "Almost five hours for a coffee", sub: "Liberia", m: "coffee", id: "LBR", ll: [-9.4, 6.4], w: 30, d: "Somebody with an average wage in Liberia works close to five hours for a cappuccino in a café. In Singapore it takes about 4 minutes. Both are our own estimate from prices and wages." },
    // ---- mountains and depths ----
    { t: "The mountain nobody may climb", sub: "Gangkhar Puensum, Bhutan", m: "peak", id: "BTN", ll: [90.46, 28.05], w: 12, pin: 1, d: "At 7,570 metres it is the highest mountain in the world that nobody has ever stood on. Bhutan closed its high peaks out of respect for local beliefs, and has forbidden mountaineering altogether since 2003." },
    { t: "The highest point is on a golf course", sub: "Maldives", m: "peak", id: "MDV", ll: [73.1, .5], w: 14, pin: 1, d: "The highest natural point of the Maldives is about 5 metres above the sea, at the eighth tee of a golf course on the island of Villingi. No country is flatter." },
    { t: "The Dutch mountain is in the Caribbean", sub: "Mount Scenery, Saba", m: "peak", id: "NLD", ll: [-63.24, 17.63], w: 16, pin: 1, d: "The highest point of the Netherlands is a volcano with a cloud forest on top. Since 2010 the small island of Saba has been a part of the country, and its peak of more than 850 metres beats the 322-metre hill in Limburg." },
    { t: "Kingdom in the sky", sub: "Lesotho", m: "peak", id: "LSO", ll: [28.3, -29.6], w: 11, d: "The lowest point of Lesotho is about 1,400 metres up. It is the only country in the world that lies above 1,000 metres everywhere. It is also completely surrounded by one other country, South Africa." },
    { t: "Higher than Everest, in a way", sub: "Chimborazo, Ecuador", m: "physical", id: "ECU", ll: [-78.82, -1.47], w: 10, pin: 1, d: "The Earth is a little fatter at the equator. So the summit of Chimborazo, 6,263 metres above the sea, is further from the middle of the Earth than that of Everest. Everest only wins if you measure from the sea." },
    { t: "Seashells on the summit", sub: "Mount Everest", m: "physical", id: "NPL", ll: [86.93, 27.99], w: 12, pin: 1, d: "The rock near the top of Everest is limestone with the remains of sea animals in it. It was the floor of an ocean, until India ran into Asia and pushed it up." },
    { t: "Heard almost 5,000 km away", sub: "Krakatoa, 1883", m: "physical", id: "IDN", ll: [105.42, -6.1], w: 14, pin: 1, d: "When the volcano blew up, people on an island near Mauritius heard it and took it for the guns of a ship. A new island has been growing out of the sea here since 1927: Anak Krakatau, the child of Krakatoa." },
    { t: "A fifth of all fresh water", sub: "Lake Baikal, Russia", m: "physical", id: "RUS", ll: [107.7, 53.4], w: 14, d: "The deepest lake in the world is 1,642 metres deep and holds about a fifth of the fresh water that isn’t frozen. It even has its own seals, hundreds of kilometres from any sea. Nobody is sure how they got there." },
    { t: "A river that never reaches the sea", sub: "Okavango, Botswana", m: "physical", id: "BWA", ll: [22.9, -19.3], w: 14, pin: 1, d: "The Okavango comes down from Angola, spreads out in the Kalahari desert and disappears. On the way it turns the sand into one of the best places on Earth to see wild animals." },
    { t: "As far from land as you can get", sub: "Point Nemo, South Pacific", m: "physical", ll: [-123.4, -48.88], w: 70, pin: 1, d: "The nearest land is 2,688 km away, in three directions. When the International Space Station passes overhead, its crew are often the closest people. Old spacecraft are steered into the sea around here." },
    { t: "A lake as pink as chewing gum", sub: "Lake Hillier, Western Australia", m: "physical", id: "AUS", ll: [123.2, -34.09], w: 14, pin: 1, d: "The water stays pink even in a bottle. Tiny algae and microbes that like salt are thought to make the colour. After heavy rain it has faded lately, and researchers expect it to come back." },
    // ---- nature and energy ----
    { t: "The army lost to the birds", sub: "Western Australia, 1932", m: "farm", id: "AUS", ll: [118.5, -31], w: 22, pin: 1, d: "Emus were eating the wheat, so soldiers with machine guns were sent after them. The birds split up into small groups and ran. After about a month the army gave up. Australians call it the Great Emu War." },
    { t: "Nine tenths forest", sub: "Suriname", m: "forest", id: "SUR", ll: [-56, 4.1], w: 14, d: "More than 91 percent of Suriname is forest, more than in any other country in the Americas. Nearly everyone lives in a narrow strip along the coast." },
    { t: "Two thirds nuclear", sub: "France", m: "nuclear", id: "FRA", ll: [2.5, 46.7], w: 18, d: "67 percent of the electricity in France comes from nuclear power, the highest share in the world. Next door in Germany the last reactor was switched off in April 2023." },
    // ---- moving maps ----
    { t: "The hurricane that shouldn’t exist", sub: "Brazil, March 2004", m: "storms", id: "BRA", ll: [-44, -27], w: 44, d: "The South Atlantic is too cool and too windy for hurricanes, so it has almost none. Then, in March 2004, one hit the coast of Brazil. Nobody had a list of names ready, so it was called Catarina, after the state where it landed.", run: () => { STORMS.setBy("year"); STORMS.setYear(2004); } },
    { t: "India was an island", sub: "71 million years ago", m: "drift", ll: [66, -8], w: 100, d: "Here India is alone in the ocean and moves north faster than almost any continent today. Later it crashes into Asia and pushes up the Himalayas. It is still pushing: the mountains keep growing.", before: () => DRIFT.show(71) },
    // ---- history ----
    { t: "The country that vanished", sub: "Poland, 1800", m: "history", id: "POL", ll: [21, 52], w: 22, d: "Look for Poland: it isn’t there. Russia, Prussia and Austria had divided it among themselves by 1795. It came back 123 years later, in 1918.", run: () => HIST.set(1800) },
    { t: "One in four people on Earth", sub: "The Mongol Empire, 1279", m: "history", id: "MNG", ll: [82, 46], w: 88, d: "Seventy years earlier the Mongols were a handful of tribes on the steppe. Now about a quarter of all people live under their rule, from Korea to the edge of Europe. No empire had ever covered more connected land.", run: () => HIST.set(1279) },
    { t: "Two countries left", sub: "Africa, 1914", m: "history", id: "ETH", ll: [18, 3], w: 78, d: "In about thirty years Europe had taken almost the whole continent. Only Ethiopia and Liberia were still independent. Ethiopia had beaten an Italian army at Adwa in 1896.", run: () => HIST.set(1914) },
  ];

  // ---- stories the maps tell themselves -----------------------------------------------------------------------------------
  const pickAnimal = id => { MIGRATIONS.choose(null); MIGRATIONS.choose(id); };
  const ANIMALS = { godwit: "A week in the air without landing", tern: "Two summers a year", crane: "Over the Himalayas twice a year", cuckoo: "It never met its parents", petrel: "55,000 km a year", albatross: "Around Antarctica on the wind", leatherback: "Carried off by a current" };
  const TRAVELLERS = { polynesia: "Across the Pacific by the stars", battuta: "He left at 21 and came back 29 years later", zhenghe: "A giraffe for the emperor", baret: "Around the world in disguise", bly: "Faster than Jules Verne", nansen: "Frozen in on purpose", pytheas: "Nobody believed him", tasman: "He sailed around Australia and missed it" };
  const all = () => [
    ...LIST,
    ...NIGHTSIGHTS.LIST.map(s => ({ ...s, m: "night", run: () => NIGHT.run(s.from, s.y) })),
    ...(window.SUNCLOCK?.LIST || []).map(s => ({ ...s, m: "sunclock", pin: 1 })),
    ...Object.entries(ANIMALS).map(([id, t]) => { const k = MIGRATIONS.KINDS.find(q => q.id === id); return { t, sub: `${k.n} · ${k.d.charAt(0).toLowerCase()}${k.d.slice(1)}`, d: k.t, m: "migrations", ll: k.at, w: 100 / k.zoom, run: () => pickAnimal(id) }; }),
    ...Object.entries(TRAVELLERS).map(([id, t]) => { const j = EXPLORERS.J.find(q => q.id === id); return { t, sub: `${j.who}, ${j.when}`, d: j.text, m: "explorers", route: j.geo, run: () => EXPLORERS.choose(id) }; }),
  ].filter(s => MODES.some(m => m.id === s.m));

  // v0.20: everything with a link of its own (js/share.js): also the animals, journeys and history stories that never come up by themselves
  let extra = null;
  const others = () => extra ||= [
    ...MIGRATIONS.KINDS.filter(k => !ANIMALS[k.id]).map(k => ({ t: k.n, sub: k.d || "Migrations", d: k.t, m: "migrations", ll: k.at || [10, 25], w: 100 / (k.zoom || 1), run: () => pickAnimal(k.id) })),
    ...EXPLORERS.J.filter(j => !TRAVELLERS[j.id]).map(j => ({ t: j.who, sub: j.when, d: j.text, m: "explorers", route: j.geo, run: () => EXPLORERS.choose(j.id) })),
    ...HIST.STORIES.flatMap(q => q.steps.map((s, i) => ({ t: `${q.title}: ${s.t}`, sub: HIST.ylab(s.y), d: s.d, m: "history", tell: () => HIST.tell(q.id, i) }))),
  ];
  const find = id => (id ? [...all(), ...others()].find(s => SHARE.slug(s.t) === id) : null);
  const titleOf = id => ANIMALS[id] || TRAVELLERS[id] || MIGRATIONS.KINDS.find(k => k.id === id)?.n || EXPLORERS.J.find(j => j.id === id)?.who;
  // from a link; the history stories have a box of their own and need the borders first
  function open(s) {
    if (!s.tell) return show(s);
    end(); if (window.ACTIVE_MODE?.id !== s.m) APP.setMode(s.m);
    const go = n => { if (HIST.ready) s.tell(); else if (n && window.ACTIVE_MODE?.id === s.m) setTimeout(() => go(n - 1), 100); };
    go(200);
  }

  // ---- which one is next: a shuffled pile, and never the same map twice in a row --------------------------------------------------
  const KEY = "atlas.surprise";
  let pile = null, lastMap = null;
  try { pile = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or a broken entry */ }
  function next() {
    const l = all(), of = t => l.find(s => s.t === t);
    pile = (Array.isArray(pile) ? pile : []).filter(of);
    if (!pile.length) pile = d3.shuffle(l.map(s => s.t));
    const i = Math.max(0, pile.findIndex(t => of(t).m !== lastMap)), s = of(pile.splice(i, 1)[0]);
    try { localStorage.setItem(KEY, JSON.stringify(pile)); } catch { /* private mode */ }
    return s;
  }

  // ---- the box -----------------------------------------------------------------------------------------------------------------
  const DICE = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1"/></svg>`;
  const box = document.createElement("section"); box.className = "hstory night-sight surprise"; box.hidden = true; box.setAttribute("aria-label", "Surprise"); box.setAttribute("aria-live", "polite");
  let cur = null, busy = false, ring = null, timer = 0;

  // a whole journey: its middle and how many degrees it spans
  function around(geo) {
    const [[w, s], [e, n]] = d3.geoBounds(geo), wide = (e - w + 360) % 360 || 360;
    return { ll: [((w + wide / 2 + 540) % 360) - 180, (s + n) / 2], w: Math.min(150, Math.max(12, wide * 1.15, (n - s) * 1.3)) };
  }
  function show(s = next()) {
    clearTimeout(timer);
    // whatever else is open on that side goes first
    if (!document.getElementById("card").hidden) APP.select(null);
    NIGHTSIGHTS.end(); window.SUNCLOCK?.end?.();
    document.querySelector(".hcard:not([hidden]) [data-h=close]")?.click(); document.querySelector(".hstory:not([hidden]) [data-h=endstory]")?.click();
    document.querySelector("[data-drift=close]")?.click();
    cur = s; lastMap = s.m; busy = true;
    s.before?.();
    if (window.ACTIVE_MODE?.id !== s.m) APP.setMode(s.m);
    if (APP.state.highlight != null) { APP.state.highlight = null; APP.paint(); }
    busy = false;
    const c = COUNTRIES[s.id];
    box.innerHTML = `<button type="button" class="card-close" data-surprise="end" aria-label="Close">×</button><h2><small>${esc(s.sub)}</small>${esc(s.t)}</h2><p>${esc(s.d)}</p>
      <div class="hs-nav">${c ? `<button type="button" class="sp-more" data-surprise="country">${esc(c.name)}</button>` : ""}<button type="button" class="next" data-surprise="next">${DICE}Another one</button>${SHARE.button(s.t)}</div>`;
    box.hidden = false; box.scrollTop = 0; document.body.classList.add("hstory-open", "surprise-on"); document.getElementById("legend").classList.remove("open");
    s.run?.();
    APP.redrawLayers(); APP.writeHash();
    // a moment later: some maps move to their own start first
    const at = s.route ? around(s.route) : s;
    timer = setTimeout(() => { if (cur === s) NIGHTSIGHTS.fly(box, at.ll, at.w); }, 120);
  }
  function end() {
    if (!cur) return;
    clearTimeout(timer); cur = null; box.hidden = true; document.body.classList.remove("hstory-open", "surprise-on");
    APP.redrawLayers(); APP.flyInto(null); APP.writeHash();
  }

  document.addEventListener("click", ev => {
    const a = ev.target.closest?.("[data-surprise]")?.dataset.surprise;
    if (a === "next") show();
    else if (a === "end") { end(); document.dispatchEvent(new Event("atlas:story-closed")); }
    else if (a === "country") { const id = cur.id; end(); APP.select(id, { zoomIn: true }); }
  });
  // the stories of the other maps take the same place
  document.addEventListener("click", ev => { if (cur && ev.isTrusted && ev.target.closest?.("[data-sight], [data-clock], [data-h=stories], [data-h=state]")) end(); }, true);
  document.addEventListener("keydown", ev => { if (cur && ev.key === "Escape" && !ev.target.closest?.("input, select, textarea, dialog, [contenteditable]")) end(); });
  document.addEventListener("atlas:mode", () => { if (!busy) end(); });
  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    document.querySelector(".map-wrap").append(box);
    const card = document.getElementById("card");
    new MutationObserver(() => { if (!card.hidden) end(); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    APP.addLayer((sel, path) => {
      ring = ring || sel.attr("class", "surprise-ring").append("circle");
      if (cur && sel.node().nextSibling) sel.raise();   // above the states and provinces
      // maps with a picture of their own (living, night, landscape, history) keep their look
      const own = cur && ["physical", "storms", "drift", "history", "night", "migrations"].includes(cur.m), ids = !cur || own ? [] : cur.on || (cur.id ? [cur.id] : []);
      const shapes = ids.flatMap(id => APP.featuresOf(id)).concat(cur?.circle ? { type: "LineString", coordinates: d3.geoCircle().center(cur.ll).radius(cur.circle).precision(1)().coordinates[0] } : []);
      sel.selectAll("path").data(shapes).join("path").attr("d", path).attr("class", d => (d.type === "LineString" ? "wide" : cur.m === "plain" ? "fill" : ""));
      const q = cur?.pin && APP.project(cur.ll) && path.projection()(cur.ll);
      ring.style("display", q ? null : "none"); if (q) ring.attr("transform", `translate(${q})`);
    });
  })();
  return { show, end, open, find, titleOf, get every() { return [...all(), ...others()]; }, get list() { return all(); }, get current() { return cur; } };
})();
