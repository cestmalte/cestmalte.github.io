/* v0.16.13: "Things to see" on the Night map: ten places with a short story, in the box the history map's stories use
   (css/history.css). Some of them play a few years, so you see the lights change. Loaded after night.js, before app.js.
   Facts checked 2026-12-27: NASA Earth Observatory (Nile, Koreas, squid boats, oil fields), World Bank (people, electricity),
   Human Rights Watch / Wuhan University (Syria), Belga and AFP (Belgian motorways); the changes were measured in our own yearly pictures. */
window.NIGHTSIGHTS = (() => {
  const WARM = "#e9a04c", COLD = "#6f8fc9";
  // ll: where to look, w: how many degrees fit into the free part of the map, y: the year shown, from: the year it starts at
  const LIST = [
    { t: "A river of light", sub: "The Nile in Egypt", c: WARM, ll: [31.2, 28.2], w: 11, y: 2023, d: "Almost all of Egypt lives here: about 97 of 100 people, on less than 5 percent of the land. The desert on both sides stays black." },
    { t: "The missing country", sub: "North and South Korea", c: COLD, ll: [127.6, 38], w: 10, y: 2023, d: "South Korea looks like an island. The dark land between it and China is North Korea, where 26 million people live. The small spot in it is Pyongyang. The faint line along the northern edge of the South is the guarded border." },
    { t: "The line through America", sub: "Where the Great Plains begin", c: WARM, ll: [-99, 38.5], w: 17, y: 2023, d: "In the east the farm towns form a neat grid, because the land was once measured out in squares. West of about 100 degrees there is too little rain for most fields, and the lights thin out." },
    { t: "Dark, but not empty", sub: "Democratic Republic of the Congo", c: COLD, ll: [22.5, -4.5], w: 24, y: 2023, d: "More than 100 million people live here, but only about one in five has electricity. The bright spot in the west is Kinshasa, one of the largest cities in Africa. The chain in the south-east belongs to the copper mines." },
    { t: "A city on the sea", sub: "Squid boats off Argentina", c: WARM, ll: [-61, -46.5], w: 14, y: 2012, d: "There is no land here. Far off the coast, fishing boats use strong lamps to lure squid to the surface. They line up along the 200-mile limit, because beyond it anyone may fish. The boats are those of 2012." },
    { t: "Oil in the night", sub: "Texas and New Mexico, 2012 to 2019", c: WARM, ll: [-102.8, 31.9], w: 8, from: 2012, y: 2019, d: "Few people live out here. The glow is an oil field, the Permian Basin: drill sites, and gas that is burned off at the wells. Watch it spread during the shale boom." },
    { t: "Syria goes dark", sub: "2012 to 2015", c: COLD, ll: [38, 35], w: 8, from: 2012, y: 2015, d: "The war began in 2011. Millions of people flee and power lines are destroyed. By 2015 researchers found 83 percent less light than before the war." },
    { t: "One year apart", sub: "Ukraine, 2021 and 2022", c: COLD, ll: [31.5, 48.8], w: 14, from: 2021, y: 2022, d: "In February 2022 Russia invades the whole country. Cities turn off their lights to hide from air raids, and from October on Russia attacks the power grid. More than half of the light is gone." },
    { t: "The lit motorways", sub: "Belgium, 2019 to 2023", c: COLD, ll: [4.6, 50.6], w: 6, from: 2019, y: 2023, d: "Belgium was known for lighting nearly all of its motorways. In September 2022, during the energy crisis, the south of the country began to switch them off from 10 pm to 5 am. In 2023 Belgium is clearly darker." },
    { t: "India switches on", sub: "2012 to 2023", c: WARM, ll: [80, 22.5], w: 27, from: 2012, y: 2023, d: "In 2012 about 80 of 100 people had electricity, today almost everyone does. Villages along the Ganges light up year after year, and the country becomes more than twice as bright." },
  ];
  const esc = s => Card.esc(s), small = () => matchMedia("(max-width: 760px)").matches;
  const box = document.createElement("section"); box.className = "hstory night-sight"; box.hidden = true; box.setAttribute("aria-label", "Things to see");
  const X = `<button type="button" class="card-close" data-sight="end" aria-label="Close">×</button>`;
  const AGAIN = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1L5 9M5 4.5V9h4.5"/></svg>`;
  let at = -1;

  function open() { if (!document.getElementById("card").hidden) APP.select(null); box.hidden = false; document.body.classList.add("hstory-open"); document.getElementById("legend").classList.remove("open"); box.scrollTop = 0; }
  function list() {
    at = -1; NIGHT.run(null, NIGHT.year);
    box.className = "hstory night-sight list";
    box.innerHTML = `${X}<h2>Things to see</h2><div>${LIST.map((s, i) => `<button type="button" data-sight="${i}"><i style="background:${s.c}"></i><span><b>${esc(s.t)}</b><small>${esc(s.sub)}</small></span></button>`).join("")}</div>`;
    open();
  }
  // the place lands in the middle of what the boxes leave free (js/surprise.js uses it too)
  function fly(box, ll, wide) {
    const m = document.getElementById("map").getBoundingClientRect(), b = box.getBoundingClientRect(), top = Math.max(0, document.querySelector(".topbar").getBoundingClientRect().bottom - m.top);
    const key = document.getElementById("legend").getBoundingClientRect(), x = !small() && key.width > 200 && b.left - key.right > 320 ? key.right - m.left : 0;   // the map's description on the left
    const w = small() ? m.width : b.left - m.left - x, h = (small() ? b.top - m.top : m.height) - top;
    APP.flyInto(ll, wide, [x + w / 2, top + h / 2], Math.min(w, h));
  }
  function go(i) {
    const s = LIST[i], n = LIST.length; at = i;
    box.className = "hstory night-sight";
    box.innerHTML = `${X}<p class="hs-of">Things to see<span>${i + 1} of ${n}</span></p><div class="hs-dots">${LIST.map((q, j) => `<button type="button" data-sight="${j}" class="${j === i ? "on" : j < i ? "done" : ""}" aria-label="${esc(q.t)}"></button>`).join("")}</div>
      <h2><small>${esc(s.sub)}</small>${esc(s.t)}</h2><p>${esc(s.d)}</p>      <div class="hs-nav"><button type="button" data-sight="${i - 1}" ${i ? "" : "disabled"}>Back</button>${SHARE.button(s.t)}${s.from ? `<button type="button" class="ns-again" data-sight="again" title="Play ${s.from} to ${s.y} again" aria-label="Play ${s.from} to ${s.y} again">${AGAIN}</button>` : ""}<button type="button" class="next" data-sight="${i < n - 1 ? i + 1 : "list"}">${i < n - 1 ? "Next" : "All places"}</button></div>`;
    open();
    fly(box, s.ll, s.w);
    NIGHT.run(s.from, s.y);
  }
  function end() { if (box.hidden) return; box.hidden = true; at = -1; document.body.classList.remove("hstory-open"); NIGHT.run(null, NIGHT.year); APP.flyInto(null); }

  document.addEventListener("click", ev => {
    const a = ev.target.closest?.("[data-sight]")?.dataset.sight; if (a == null) return;
    a === "list" ? list() : a === "end" ? end() : a === "again" ? NIGHT.run(LIST[at].from, LIST[at].y) : go(+a);
  });
  document.addEventListener("keydown", ev => {
    if (box.hidden || ev.target.closest?.("input, select, textarea, dialog, [contenteditable]")) return;
    if (ev.key === "Escape") end();
    if (at >= 0 && /^Arrow(Left|Right)$/.test(ev.key)) { const i = at + (ev.key === "ArrowLeft" ? -1 : 1); if (LIST[i]) go(i); }
  });
  document.addEventListener("atlas:mode", ev => { if (ev.detail !== "night") end(); });
  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    document.querySelector(".map-wrap").append(box);
    // a country's card takes the same place
    const card = document.getElementById("card");
    new MutationObserver(() => { if (!card.hidden) end(); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
  })();
  return { LIST, list, go, end, fly, button: `<button type="button" class="hp-stories night-see" data-sight="list"><span>Things to see</span><small>${LIST.length} places</small></button>` };
})();
