/* v0.10: "Borders in history" map (year slider, 1700 to today) and a climate zones overlay that works on every map.
   Both only download their data when you use them:
   - borders: data/history/h<year>.json, one small file per year (13-36 KB zipped), from historical-basemaps (GPL-3.0)
   - climate: data/climate.topo.json (77 KB zipped), Köppen-Geiger main climate groups (Beck et al. 2018, CC BY 4.0)
   Loaded after v10.js, before app.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const whenApp = fn => (window.APP ? fn() : setTimeout(() => whenApp(fn), 120));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

  // ---- Borders in history ---------------------------------------------------------------------------
  // v0.14: from 3000 BC. Negative = BC. Files: h<year>.json, hm<year>.json for BC (scripts/build_history14.sh)
  const YEARS = [-3000, -2000, -1500, -1000, -700, -500, -400, -323, -200, -100, -1, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1279, 1400, 1492, 1530, 1600, 1650,
    1700, 1715, 1783, 1800, 1815, 1880, 1900, 1914, 1920, 1930, 1938, 1960, 1994, "Today"];
  const ylab = y => (y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y));
  // what was going on: shown under the year
  const ERA = { "-3000": "First cities on the Nile, Euphrates and Indus", "-2000": "Bronze Age", "-1500": "Egypt's New Kingdom, Shang China", "-1000": "Early Iron Age", "-700": "Assyria at its height", "-500": "Persia rules from the Nile to the Indus", "-400": "Classical Greece",
    "-323": "Alexander the Great dies", "-200": "Rome defeats Carthage, Han China begins", "-100": "Rome rules the Mediterranean", "-1": "Emperor Augustus", 100: "Rome near its largest size", 200: "Rome, Parthia, Kushan and Han", 300: "Rome splits its rule", 400: "The Huns move west", 500: "Western Rome has fallen",
    600: "Justinian's Byzantium, Sui China", 700: "The first century of Islam", 800: "Charlemagne and Harun al-Rashid", 900: "Vikings and Magyars", 1000: "Song China, Byzantium, the Vikings in America", 1100: "The Crusades", 1200: "Just before the Mongols", 1279: "The Mongol Empire at its largest",
    1400: "After the Black Death", 1492: "Columbus reaches America", 1530: "Aztecs and Incas fall to Spain", 1600: "Habsburgs, Ottomans, Mughals and Ming", 1650: "After the Thirty Years' War", 1700: "Before the Great Northern War", 1715: "Louis XIV dies", 1783: "The United States is born", 1800: "Napoleon rises",
    1815: "Congress of Vienna", 1880: "Before the Scramble for Africa", 1900: "The age of empires", 1914: "The First World War begins", 1920: "New states after the war", 1930: "Between the wars", 1938: "Eve of the Second World War", 1960: "Africa's year of independence", 1994: "After the Soviet Union" };
  // short notes on famous states, shown when you point at them
  const NOTE = [[/^Egypt/, "Pyramids, pharaohs and 3,000 years along the Nile."], [/^Ur$|^Sumer/, "Home of the first writing and some of the first cities."], [/^Indus valley/, "Planned cities with drains, and a script nobody can read yet."], [/^Minoan/, "Palaces of Crete, home of the Minotaur story."],
    [/^Hitti/, "Anatolian empire that fought Egypt at Kadesh."], [/^Assyria/, "Ruled from Nineveh, feared for its army."], [/^Achaemenid/, "The first Persian Empire, founded by Cyrus the Great."], [/^Greek city/, "Athens, Sparta and hundreds more, each its own state."],
    [/^(Rome|Roman Empire|Roman Republic)/, "From one city to the whole Mediterranean."], [/^Carthag/, "Phoenician sea power, Rome's great rival."], [/^Empire of Alexander|^Macedon/, "Conquered from Greece to India in ten years, then split among his generals."], [/^Maurya|^Mauryan/, "United most of India. Its emperor Ashoka spread Buddhism."],
    [/^Han( Empire)?$/, "Four centuries of Chinese rule. The Silk Road opened in this time."], [/^Parthian/, "Rome's rival in the east, famous for its horse archers."], [/^Kushan/, "Crossroads of Rome, India and China."], [/^Sasanian|^Sassanid/, "The last Persian empire before Islam."], [/^Gupta/, "A golden age of Indian science. The digit zero spread from here."],
    [/^Xiongnu|^Huns|^Hunnic/, "Steppe riders who shook the empires beside them."], [/^(Byzantine|Eastern Roman)/, "The eastern half of Rome lived on until 1453."], [/^(Umayyad|Abbasid|Rashidun)/, "Islamic empire. Baghdad became the largest city in the world."], [/^Carolingian|^Frank/, "Charlemagne's realm, root of France and Germany."],
    [/^Tang/, "Open, rich and poetic: China's golden age."], [/^Song/, "Paper money, gunpowder and the compass."], [/^Khmer/, "Built Angkor Wat."], [/^Srivijaya/, "Controlled the sea route between India and China."], [/^Holy Roman/, "Hundreds of German, Italian and Czech lands under one emperor."],
    [/^(Great Khanate|Khanate of the Golden Horde|Ilkhanate|Chagatai|Mongol)/, "Part of the Mongol Empire, the largest land empire ever."], [/^Mali/, "Rich in gold. Its king Mansa Musa may have been the richest person ever."], [/^Inca/, "Ran the Andes with 40,000 km of roads and no wheels."], [/^Aztec|^Triple Alliance/, "Its capital stood on a lake, where Mexico City is now."],
    [/^Ming/, "Built most of the Great Wall you see today."], [/^Teotihuacan/, "Had one of the largest pyramids in the world."], [/^Maya/, "City states with an exact calendar and their own writing."], [/^(Axum|Aksum)/, "Ethiopian trading empire, one of the first Christian states."], [/^Great Zimbabwe/, "Stone city that grew rich on gold and cattle."],
    [/^Ottoman/, "Ruled from Istanbul on three continents for 600 years."], [/^Mughal/, "Built the Taj Mahal."], [/^Tibetan Empire/, "Once strong enough to take the Chinese capital."], [/^Khazar/, "Steppe state whose rulers became Jewish."], [/^Poland.*Lithuania|^Polish/, "Once the largest country in Europe, with an elected king."]];
  const noteOf = n => NOTE.find(([re]) => re.test(n))?.[1] || "";
  let yi = YEARS.indexOf(Number(ls("atlas.histyear") || NaN));
  if (yi < 0) yi = YEARS.indexOf(1914);
  const cache = window.V10_HIST_CACHE = {};       // year -> { feats } once loaded
  const loading = {};
  const year = () => YEARS[yi];
  const isToday = () => year() === "Today";

  function load(y) {
    if (cache[y] || loading[y] || y === "Today") return;
    loading[y] = fetch(`data/history/h${y < 0 ? "m" + -y : y}.json`).then(r => r.json()).then(async t => {
      t.objects.b.geometries = t.objects.b.geometries.filter(g => g.type);
      let feats = topojson.feature(t, t.objects.b).features;
      // v0.14: the 1492 file lists the peoples of the Andes but not the Inca Empire that ruled them; it comes from the 1530 file
      let inca = null;
      if (y === 1492) {
        const u = await fetch("data/history/h1530.json").then(r => r.json()).catch(() => null), i = u?.objects.b.geometries.find(g => g.properties.n === "Inca Empire");
        if (i) { inca = topojson.feature(u, i); feats.push(inca); }
      }
      feats.forEach(f => {
        f.box = d3.geoBounds(f);
        f.area = d3.geoArea(f);
        // label at the middle of the biggest piece
        const g = f.geometry;
        const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates];
        let best = null, ba = -1;
        polys.forEach(p => { const a = d3.geoArea({ type: "Polygon", coordinates: p }); if (a > ba) { ba = a; best = p; } });
        f.lab = best ? d3.geoCentroid({ type: "Polygon", coordinates: best }) : null;
        f.labArea = ba;
      });
      colourYear(t, feats, y);
      if (inca) feats = feats.filter(f => f === inca || !f.lab || !d3.geoContains(inca, f.lab));
      const named = feats.filter(f => f.properties.n).sort((a, b) => b.area - a.area);
      named.forEach((f, i) => { f.rankAll = i; });
      feats.sort((a, b) => b.area - a.area);
      cache[y] = { feats };
      delete loading[y];
      if (year() === y && APP.state.mode.id === "history") APP.refresh();   // v0.10.1: also redraws the empire key
    }).catch(e => { console.warn("history load failed", e); delete loading[y]; });
  }

  // v0.10.1: coloured like the classic "history of the world every year" maps (Malte's picture): every big
  // power has its own strong colour, its colonies take a lighter shade of it and are labelled "(GB)", "(Fr.)" ...,
  // land without a state is light grey and the sea is blue. Other states get strong colours that differ from
  // their neighbours. The data only sometimes says who owned a colony, so names are matched as well.
  const POWERS = {
    GB: { c: "#e04a63", a: "GB", self: /^(United Kingdom.*|England( and Ireland)?|Great Britain|Scotland)$/ },
    ES: { c: "#f2c318", a: "Sp.", self: /^(Spain|Spanish Habsburg)$/ },
    PT: { c: "#1f9a7f", a: "Por.", self: /^Portugal$/ },
    FR: { c: "#3a64c3", a: "Fr.", self: /^France$/ },
    NL: { c: "#f7931e", a: "NL", self: /^(Netherlands|Neterlands|Dutch Republic|Batavian Republic)$/ },
    RU: { c: "#7d2b1e", a: "Ru.", self: /^(Russian Empire|Russia|Tsardom of Muscovy|USSR|White Russia|Far Eastern SSR)$/ },
    CN: { c: "#a2196e", a: "Qing", self: /^(Qing Empire|Manchu Empire|China)$/ },
    OT: { c: "#c9562a", a: "Ot.", self: /^(Ottoman Empire|Ottoman Sultanate|Republic of Turkey|Turkey)$/ },
    AT: { c: "#d8262f", a: "Aus.", self: /^(Austrian Empire|Habsburg Austria|Austria|Austria Hungary|Austro-Hungarian Empire)$/ },
    DE: { c: "#4b5068", a: "Ger.", self: /^(Prussia|Brandenburg|German Empire|Germany)$/ },
    IT: { c: "#46a84f", a: "It.", self: /^(Italy|Kingdom of Italy)$/ },
    BE: { c: "#8b47ad", a: "Bel.", self: /^Belgium$/ },
    DK: { c: "#8e1d30", a: "Dn.", self: /^(Denmark|Denmark-Norway|Danemark)$/ },
    SE: { c: "#3d9bd6", a: "Sw.", self: /^(Sweden|Sweden–Norway)$/ },
    US: { c: "#5aa469", a: "US", self: /^United States( of America)?$/ },
    JP: { c: "#f2a25c", a: "Jp.", self: /^(Japan|Imperial Japan|Empire of Japan|Tokugawa shogunate)$/ },
    PE: { c: "#c9a227", a: "Per.", self: /^(Persia|Iran|Safavid Empire)$/ },
    MU: { c: "#2e7d32", a: "Mughal", self: /^Mughal Empire$/ },
    MR: { c: "#e07b1f", a: "Mar.", self: /^(Maratha Confederacy|Mahratta states|Maratha)$/ },
  };
  const POWER_NAME = { GB: "British Empire", ES: "Spain", PT: "Portugal", FR: "France", NL: "Netherlands", RU: "Russia", CN: "China (Qing)",
    OT: "Ottoman Empire", AT: "Austria", DE: "Prussia / Germany", IT: "Italy", BE: "Belgium", DK: "Denmark", SE: "Sweden", US: "United States",
    JP: "Japan", PE: "Persia", MU: "Mughal Empire", MR: "Marathas" };
  const TAG = { UK: "GB", GB: "GB", British: "GB", FR: "FR", France: "FR", "Fr.": "FR", Spain: "ES", "Sp.": "ES", Portugal: "PT", Dutch: "NL",
    Netherlands: "NL", Belgium: "BE", IT: "IT", Italy: "IT", Danemark: "DK", Denmark: "DK", RU: "RU", US: "US" };
  // colonies the data names without saying who held them: [pattern, power, last year it applies]
  const COLONY = [
    [/^Portuguese |^Viceroyalty of Brazil|^Portuguese Brazil|^Angola|^Mozambique|^Delagoa Bay|^Guinea-Bissau/, "PT", 1960],
    [/^British |^Rupert's Land|^Hudson|^Acadian|^Newfoundland|^Dominion of Newfoundland|^New South Wales|^Western Australia|^Queensland|^Victoria|^South Australia|^Northern Territory|^Cape Colony|^Natal$|^Gold Coast|^Lagos$|^Sierra Leone|^Gambia|^Malaya$|^Ceylon$|^Belize|^Jamaica|^Trinidad|^Mesopotamia|^Mandatory Palestine|^Anglo-Egyptian/, "GB", 1938],
    [/^(Canada|Australia|New Zealand|Union of South Africa|South Africa|Rhodesia|Southern Rhodesia|Northern Rhodesia|Kenya|Uganda|Nigeria|Ghana|Sudan|Botswana|Swaziland|Lesotho|Basutoland|Malawi|Zambia|Zimbabwe|Malaysia|Guyana)$/, "GB", 1938],
    [/^(India)$/, "GB", 1938],
    [/^French |^Saint-Domingue|^Louisiana$|^New France|^Cayenne|^Senegal \(FR\)|^Djibouti|^Syria/, "FR", 1960],
    [/^(Algeria|Tunisia|Morocco \(France\)|Madagascar|Ivory Coast|Gabon|Cochin China|Annam|Laos|Cambodia|French Guiana)$/, "FR", 1938],
    [/^Viceroyalty of|^Florida|^Luisiana$|^Cuba \(Spain\)|^Hispaniola|^Santo Domingo|^Spanish |^Rio De Oro|^Philippines$/, "ES", 1880],
    [/^Spanish |^Rio De Oro/, "ES", 1960],
    [/^Dutch |^Netherlands Indies|^Ceylon \(Dutch\)|^Surinam|^Suriname|^Essequibo|^New Amsterdam|^Guyana \(Netherlands\)/, "NL", 1938],
    [/^German |^Kamerun|^Togoland/, "DE", 1914],
    [/^Italian |^Libya|^Eritrea/, "IT", 1938],
    [/^Belgian |^Zaire \(Belgium\)|^Rwanda \(Belgium\)|^Congo Free State/, "BE", 1938],
    [/^(Greenland|Iceland|Virgin Islands|Finnmark)/, "DK", 1938],
    [/^(Puerto Rico|Philippines)$/, "US", 1938],
    [/^(Korea|Taiwan|Manchuria)$/, "JP", 1938],
    [/^Grand Duchy of Finland/, "RU", 1914],
  ];
  // peoples without a state of their own: shown as light grey land like on the reference maps
  const STATELESS = /None|[Cc]ulture|[Cc]omplex$|[Ff]ocus$|farmers|foraging|fishing|gatherers|pastoral|nomads|chiefdoms? and|Aborigin|Paleo-|Tasmanian|Bantu|Khoisan|Saami|S[áa]mi|Ainus?$|Austronesian|Dravidians|Semites|Yamnaya|Afanasevo|Guanches|J[ōo]mon|Thule|Dorset|Inuit|Arawaks|Tupis|Ge$|Siberians|Tungus|hunter|gatherer|cultures|peoples|tribes|Aboriginal|Polynesians|Papuans|^Papu$|^Africa$|Chukchi|Koryaks|Itelmen|Ainu|Inupiaq|Suspiaq|Yup'ik|Eyaq|Athabascan|T'atsaot'ine|Sahtu|Cree|Innu|Mi'kma'ki|Mapuche|Shuar|^Mayas?$|^Ma[oā]ori$/i;
  const inNorthAmerica = ll => ll && ll[0] > -170 && ll[0] < -52 && ll[1] > 24 && ll[1] < 75;
  const inAustralia = ll => ll && ll[0] > 112 && ll[0] < 155 && ll[1] > -45 && ll[1] < -10;
  const NA_STATES = /^(United States( of America)?|Canada|Mexico|Greenland)$/;
  const powerOf = name => Object.keys(POWERS).find(k => POWERS[k].self.test(name));
  const SHORT = { "United States of America": "United States", "United Kingdom of Great Britain and Ireland": "United Kingdom",
    "Polish–Lithuanian Commonwealth": "Poland-Lithuania", "central Asian khanates": "Central Asian khanates", "Austro-Hungarian Empire": "Austria-Hungary",
    "Austria Hungary": "Austria-Hungary", "Kingdom of the Two Sicilies": "Two Sicilies" };
  const shortName = n => (SHORT[n] || n).replace(/\s*\((UK|GB|FR|France|Fr\.|Spain|Sp\.|Portugal|Dutch|Netherlands|Belgium|IT|Italy|Danemark|Denmark|RU|US|Egypt)\)$/, "").replace(/^Viceroyalty of (the )?/, "");
  const STRONG = ["#d1495b", "#e9a93b", "#5b9e78", "#00798c", "#30638e", "#8d6a9f", "#c46a7c", "#9aae5e", "#e76f51", "#4f86b0", "#a7766a", "#6d597a", "#b07b3c", "#2a9d8f"];
  const hashOf = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const lighter = hex => d3.interpolateRgb(hex, "#ffffff")(0.38);

  function colourYear(t, feats, y) {
    const yr = Number(y) || 2000, old = yr < 1530;
    feats.forEach(f => {
      const n = f.properties.n || "", r = f.properties.r || "";
      f.pw = null; f.colony = false; f.tag = "";
      if (!n) { f.grey = true; return; }
      // v0.14: before the age of empires nobody is anybody's colony, and in 1492 the Americas are peoples, not states
      if (old) {
        if (STATELESS.test(n) || (yr === 1492 && f.lab && f.lab[0] < -30 && !/Inca|Aztec|Tarasc|Triple|Maya|Chim/.test(n)) || inAustralia(f.lab)) f.grey = f.people = true;
        else if (r === "Mongol Empire" || (yr === 1279 && /^Ilkhanate/.test(n))) f.mongol = true;   // its four khanates and the lands that paid tribute share one colour
        return;
      }
      let pw = r ? powerOf(r) : null;
      const m = n.match(/\(([^)]+)\)$/);
      if (!pw && m && TAG[m[1]]) pw = TAG[m[1]];
      if (!pw) for (const [re, k, last] of COLONY) if (yr <= last && re.test(n)) { pw = k; break; }
      const own = powerOf(n);
      if (own && (!pw || pw === own)) { f.pw = own; return; }
      if (pw) { f.pw = pw; f.colony = true; f.tag = POWERS[pw].a; return; }
      if (r && STATELESS.test(r)) { f.grey = true; return; }
      if (STATELESS.test(n) || (inAustralia(f.lab) && yr <= 1815) || (inNorthAmerica(f.lab) && yr <= 1815 && !NA_STATES.test(n))) f.grey = true;
    });
    // strong colours for the other states, different from every neighbour
    const nb = topojson.neighbors(t.objects.b.geometries);
    feats.forEach(f => { f.fill = f.grey ? null : f.pw ? (f.colony ? lighter(POWERS[f.pw].c) : POWERS[f.pw].c) : undefined; });
    feats.forEach(f => { if (f.mongol) f.fill = "#c0583f"; });
    const order = feats.map((f, i) => i).filter(i => feats[i].fill === undefined).sort((a, b) => (nb[b] || []).length - (nb[a] || []).length);
    for (const i of order) {
      const f = feats[i];
      // a colour counts as taken when it is close to a neighbour's (not only the same), so neighbours always look different
      const used = (nb[i] || []).map(j => feats[j].fill).filter(Boolean).map(c => d3.lab(c));
      const far = c => { const a = d3.lab(c); return used.every(u => Math.hypot(a.l - u.l, a.a - u.a, a.b - u.b) > 28); };
      const start = hashOf(f.properties.n) % STRONG.length;
      f.fill = STRONG[start];
      for (let k = 0; k < STRONG.length; k++) { const c = STRONG[(start + k) % STRONG.length]; if (far(c)) { f.fill = c; break; } }
    }
    feats.forEach(f => {
      if (!f.fill) return;
      const c = d3.rgb(f.fill), lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
      f.ink = lum < 0.55 ? "#ffffff" : "#1d1a17";
      const nm = f.properties.n === "Manchu Empire" && yr >= 1912 ? "China" : shortName(f.properties.n);   // the data keeps the old name after 1912
      f.text = f.colony ? `${nm} (${f.tag})` : nm;
    });
  }

  function drawHistory(lg, path, moving) {
    const on = APP.state.mode.id === "history" && !isToday();
    const data = on ? cache[year()] : null;
    lg.style("display", data ? null : "none");
    if (!on) return;
    if (!data) { load(year()); return; }
    lg.selectAll("path.hist").data(data.feats, d => d.properties.n + "|" + year()).join("path")
      .attr("class", d => `hist${d.fill ? "" : d.people ? " hist-none hist-people" : " hist-none"}${d.colony ? " hist-col" : ""}`)
      .style("fill", d => (d.fill ? `color-mix(in srgb, #000 var(--hist-dim, 0%), ${d.fill})` : null))
      .attr("d", path);
    if (moving) { lg.selectAll("g.hist-lab").style("display", "none"); return; }
    const proj = path.projection();
    const front = ll => { if (!APP.globe) return true; const r = proj.rotate(); return d3.geoDistance(ll, [-r[0], -r[1]]) < Math.PI / 2 - 0.1; };
    // labels that don't overlap: the biggest countries first, more as you zoom in. The flat map zooms by
    // scaling the drawing, so it works out which labels fit at 1x, 2x and 4x once; the globe redraws anyway.
    // v0.10.1: big states get big serif names (sized to fit inside), colonies a smaller "Name (GB)"
    const S = proj.scale();
    const cands = [];
    data.feats.forEach(f => {
      if (!f.text || !f.lab || f.lab[1] < -60 || !front(f.lab)) return;
      const p = proj(f.lab); if (p) cands.push({ f, p });
    });
    cands.sort((x, y) => y.f.labArea - x.f.labArea);
    const tiers = APP.globe ? [1] : [1, 2, 4];
    const labs = [];
    for (const k of tiers) {
      const placed = [];
      for (const { f, p } of cands) {
        const side = Math.sqrt(f.labArea) * S * k, len = f.text.length;
        const lo = f.colony ? 7.5 : 8.5, hi = f.colony ? 13 : 30;
        let size = Math.min(hi, side * 1.1 / (len * 0.56), side * 0.42);
        if (size < lo * 0.7) continue;
        size = Math.max(lo, size);
        const w = (len * 0.56 * size + 4) / k / 2, h = size * 0.62 / k;
        const box = [p[0] - w, p[1] - h, p[0] + w, p[1] + h];
        if (placed.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
        placed.push(box);
        labs.push({ f, p, k, size: Math.round(size * 2) / 2, cls: APP.globe ? " s1 s2 s4" : ` s${k}` });
      }
    }
    lg.selectAll("g.hist-lab").data(labs, d => d.f.properties.n + "|" + d.k).join(en => { const g = en.append("g"); g.append("text"); return g; })
      .attr("class", d => `hist-lab${d.cls}${d.f.colony ? " col" : ""}`).style("display", null)
      .attr("transform", d => `translate(${d.p[0]},${d.p[1]})`)
      .select("text").text(d => d.f.text)
      .style("font-size", d => `calc(${d.size}px / var(--zk, 1))`)
      .style("fill", d => d.f.ink)
      .style("stroke", d => `color-mix(in srgb, #000 var(--hist-dim, 0%), ${d.f.fill})`);
    lg.selectAll("g.hist-lab").raise();
  }
  function historyAt(ll) {
    const data = cache[year()];
    if (!data || !ll) return null;
    const [lon, lat] = ll;
    for (const f of data.feats) {
      const [[w, s], [e, n]] = f.box;
      if (lat < s || lat > n || (w <= e ? lon < w || lon > e : lon < w && lon > e)) continue;
      if (d3.geoContains(f, ll)) return f;
    }
    return null;
  }

  const histMode = {
    id: "history", noRows: true, tapInfo: true, label: "Borders in history", start: true,
    get title() { return isToday() ? "Borders today" : `Borders in ${ylab(year())}`; },
    legend: [{ key: "c", label: "Countries", color: "var(--pol-1)" }],
    get header() {
      if (isToday()) return `<p class="pol-swatches">${[1, 2, 3, 4, 5, 6].map(i => `<span style="background:var(--pol-${i})"></span>`).join("")}</p>`;
      // v0.10.1: key of the big powers of that year, biggest first; colonies are the lighter shade
      const data = cache[year()];
      if (!data) return `<p class="hist-key-note">Loading ${ylab(year())}…</p>`;
      const size = {};
      data.feats.forEach(f => { if (f.pw) size[f.pw] = (size[f.pw] || 0) + f.area; });
      const top = Object.keys(size).sort((a, b) => size[b] - size[a]).slice(0, 8);
      const anyCol = data.feats.some(f => f.colony);
      return `<ul class="hist-key">${top.map(k => `<li><span class="sw2"><i style="background:${POWERS[k].c}"></i><i style="background:${lighter(POWERS[k].c)}"></i></span>${esc(POWER_NAME[k])}</li>`).join("")}</ul>` +
        (year() < 1530 ? `<p class="hist-key-note">Strong colours: states and empires. Sand: land of peoples and cultures without a state. Point at one, or hold your finger on it, for its name.</p>` : "") +
        (anyCol ? `<p class="hist-key-note">Lighter shade: colonies and lands ruled by that power, labelled like “(GB)”. Grey: no state.</p>` : "");
    },
    classify: c => (c ? "c" : null),
    shade: c => (isToday() ? `var(--pol-${window.V10_POL?.[c.id] || 1})` : "var(--plain-land)"),
    value: c => (isToday() ? c.capital && "Capital: " + c.capital : null),
    // the tooltip names the country of that year, and today's country under the pointer
    hover(ll, c) {
      if (isToday()) return null;
      const f = historyAt(ll);
      const then = f?.properties.n?.replace(/^(.)/, x => x.toUpperCase()) || "No state borders on the map";
      const r = f?.properties.r && !then.startsWith(f.properties.r) ? f.properties.r : "";
      return `<strong>${esc(then)}</strong> <span class="tt-value">in ${ylab(year())}</span>` +
        (f && noteOf(then) ? `<br><span class="tt-note">${esc(noteOf(then))}</span>` : "") +
        (r ? `<br><span class="tt-value">Part of: ${esc(r)}</span>` : "") +
        (c ? `<br><span class="tt-value">Today: ${esc(c.name)}</span>` : "");
    },
    note: "The world's borders as they were in that year. Drag the slider at the bottom to travel through time. Each big power has its own colour and its colonies a lighter shade of it, labelled like “(GB)”. Older borders are approximate, the ones before AD 1000 very much so, areas without a state show in grey, and some names are given as they are known today. Tap anywhere for today's country card. Borders: historical-basemaps by André Ourednik (GPL-3.0).",
  };
  MODES.push(histMode);
  if (window.MAP_INFO) MAP_INFO.history = { what: "Country borders in 43 steps from 3000 BC to today.", src: "historical-basemaps, André Ourednik and contributors (GPL-3.0)", url: "https://github.com/aourednik/historical-basemaps", ed: "2025", taken: "2026-12-19" };

  // year bar at the bottom of the map
  const PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`;
  const PAUSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>`;
  function yearBar() {
    const host = document.querySelector(".zoom")?.parentElement;
    if (!host) return;
    const bar = document.createElement("div");
    bar.className = "year-bar hist-bar"; bar.hidden = true;
    bar.innerHTML = `<button type="button" class="yb-play" title="Play through history" aria-label="Play through history">${PLAY}</button><button type="button" class="yb-prev" aria-label="Earlier">‹</button>
      <div class="yb-mid"><output class="yb-year" aria-live="polite"></output>
      <input type="range" min="0" max="${YEARS.length - 1}" step="1" aria-label="Year" list="yb-ticks">
      <div class="yb-ends"><span class="yb-era"></span></div></div>
      <button type="button" class="yb-next" aria-label="Later">›</button>`;
    host.appendChild(bar);
    const input = bar.querySelector("input"), out = bar.querySelector(".yb-year"), era = bar.querySelector(".yb-era"), pb = bar.querySelector(".yb-play");
    // play: the next step waits until its borders have arrived
    let timer = 0;
    const stop = () => { clearTimeout(timer); timer = 0; pb.innerHTML = PLAY; pb.setAttribute("aria-label", "Play through history"); };
    const step = () => { if (yi >= YEARS.length - 1) return stop(); const nx = YEARS[yi + 1]; if (nx !== "Today" && !cache[nx]) { load(nx); timer = setTimeout(step, 150); return; } set(yi + 1); timer = setTimeout(step, 1500); };
    pb.onclick = () => { if (timer) return stop(); if (yi >= YEARS.length - 1) set(0); pb.innerHTML = PAUSE; pb.setAttribute("aria-label", "Pause"); timer = setTimeout(step, 900); };
    const set = i => {
      yi = Math.max(0, Math.min(YEARS.length - 1, i));
      input.value = yi; out.textContent = ylab(year()); era.textContent = isToday() ? "The map as it is now" : ERA[year()] || "";
      input.setAttribute("aria-valuetext", String(year()));
      ls("atlas.histyear", String(year()));
      load(year());
      // fetch the neighbouring years in the background so the slider feels instant
      [yi - 1, yi + 1].forEach(j => YEARS[j] && setTimeout(() => load(YEARS[j]), 400));
      document.body.classList.toggle("hist-today", isToday());
      APP.refresh();
    };
    input.addEventListener("input", () => { stop(); set(Number(input.value)); });
    bar.querySelector(".yb-prev").onclick = () => { stop(); set(yi - 1); };
    bar.querySelector(".yb-next").onclick = () => { stop(); set(yi + 1); };
    document.addEventListener("keydown", ev => {
      if (bar.hidden || ev.target.closest?.("input, select, textarea, [contenteditable]")) return;
      if (ev.key === "ArrowLeft") set(yi - 1);
      if (ev.key === "ArrowRight") set(yi + 1);
    });
    const show = () => {
      const on = APP.state.mode.id === "history";
      bar.hidden = !on; if (!on) stop();
      if (on) document.body.classList.add("has-year-bar"); else if (!["explorers", "population", "age", "life", "fert"].includes(window.ACTIVE_MODE?.id)) document.body.classList.remove("has-year-bar");
      document.body.classList.toggle("hist-today", isToday());
      if (on) { input.value = yi; out.textContent = ylab(year()); era.textContent = isToday() ? "The map as it is now" : ERA[year()] || ""; load(year()); }
    };
    document.addEventListener("atlas:mode", show);
    show();
  }

  // ---- Climate zones overlay ------------------------------------------------------------------------
  const ZONES = [null,
    { n: "Tropical", d: "Hot all year, wet or with a rainy season", c: "#2f86c9" },
    { n: "Dry", d: "Desert and steppe, little rain", c: "#e0a13a" },
    { n: "Temperate", d: "Mild winters, warm or hot summers", c: "#5aa65a" },
    { n: "Continental", d: "Cold winters with snow, warm summers", c: "#8e6cc6" },
    { n: "Polar and high mountain", d: "Cold all year", c: "#9db5c8" }];
  // v0.11.1: climate zones are their own map (Weather group) instead of an overlay with a layers button
  let CLIM = null, climLoading = false, climSoft = ls("atlas.climstyle") === "soft";
  const climShown = () => APP.state.mode.id === "climate";
  function loadClimate() {
    if (CLIM || climLoading) return;
    climLoading = true;
    fetch("data/climate.topo.json").then(r => r.json()).then(t => {
      CLIM = { feats: topojson.feature(t, t.objects.z).features, grid: t.grid };
      APP.redrawLayers(); dom.clear();
      if (climShown()) APP.refresh();
    }).catch(() => { climLoading = false; });
  }
  function drawClimate(lg, path) {
    // the climate colours go UNDER the countries, so today's borders stay on top as thin lines
    const countries = document.querySelector("#map path.country")?.parentNode;
    if (countries && lg.node().nextSibling !== countries) countries.parentNode.insertBefore(lg.node(), countries);
    lg.style("display", climShown() && CLIM ? null : "none").style("pointer-events", "none");
    document.body.classList.toggle("climate-on", !!(climShown() && CLIM));
    if (!climShown()) return;
    if (!CLIM) { loadClimate(); return; }
    lg.selectAll("path.clim").data(CLIM.feats).join("path")
      .attr("class", "clim").style("fill", d => ZONES[d.properties.z]?.c || "none").attr("d", path);
  }
  function climateAt(ll) {
    if (!climShown() || !CLIM || !ll) return null;
    const { w, h, s } = CLIM.grid;
    const lon = ((ll[0] + 180) % 360 + 360) % 360, lat = Math.max(-89.99, Math.min(89.99, ll[1]));
    const v = Number(s[Math.floor((90 - lat) / 180 * h) * w + Math.floor(lon / 360 * w)]);
    return ZONES[v] || null;
  }

  // the main climate zone of a country: sampled on a grid over its shape (cached)
  const dom = new Map();
  dom.clear = Map.prototype.clear;
  function mainZones(c) {
    if (!CLIM || !c || !APP.featuresOf) return null;
    if (dom.has(c.id)) return dom.get(c.id);
    const fs = APP.featuresOf(c.id), n = {};
    let total = 0;
    // every part (mainland, islands) counts by its area, so Hawaii doesn't outweigh the mainland
    for (const f of fs) {
      const [[w, s0], [e, nn]] = d3.geoBounds(f), span = e >= w ? e - w : e + 360 - w, here = {};
      let k = 0;
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        const ll = [w + span * (i + 0.5) / 14, s0 + (nn - s0) * (j + 0.5) / 14];
        if (!d3.geoContains(f, ll)) continue;
        const z = rawZone(ll); if (z) { here[z] = (here[z] || 0) + 1; k++; }
      }
      if (!k) { const z = rawZone(d3.geoCentroid(f)); if (z) { here[z] = 1; k = 1; } }
      const a = d3.geoArea(f);
      for (const z in here) { n[z] = (n[z] || 0) + a * here[z] / k; total += a * here[z] / k; }
    }
    const list = Object.keys(n).sort((a, b) => n[b] - n[a]).map(k => [ZONES[k], n[k] / total]);
    dom.set(c.id, list.length ? list : null);
    return dom.get(c.id);
  }
  function rawZone(ll) {
    const { w, h, s } = CLIM.grid;
    const lon = ((ll[0] + 180) % 360 + 360) % 360, lat = Math.max(-89.99, Math.min(89.99, ll[1]));
    return Number(s[Math.floor((90 - lat) / 180 * h) * w + Math.floor(lon / 360 * w)]) || 0;
  }
  MODES.push({
    id: "climate", noRows: true, tapInfo: true, label: "Climate zones", title: "Climate zones · Köppen-Geiger",
    legend: [{ key: "z", label: "Climate zones", color: "transparent" }],
    get header() {
      return `<ul class="clim-legend">${ZONES.slice(1).map(z => `<li><i style="background:${z.c}"></i><span>${esc(z.n)}<small>${esc(z.d)}</small></span></li>`).join("")}</ul>` +
        `<div class="seg" role="group" aria-label="Colours"><button type="button" data-climstyle="strong" class="${climSoft ? "" : "on"}" aria-pressed="${!climSoft}">Strong</button><button type="button" data-climstyle="soft" class="${climSoft ? "on" : ""}" aria-pressed="${climSoft}">Soft</button></div>`;
    },
    classify: c => (c ? "z" : null),
    shade: () => "transparent",
    value: c => { const z = mainZones(c); if (!z) return null; const [a, b] = z; return `Mostly ${a[0].n.toLowerCase()}` + (b && b[1] >= 0.15 ? `, partly ${b[0].n.toLowerCase()}` : ""); },
    hover(ll, c) { const z = climateAt(ll); return `${c ? `<strong>${esc(c.name)}</strong><br>` : ""}<span class="tt-value tt-clim">${z ? `<i style="background:${z.c}"></i>${esc(z.n)}: ${esc(z.d.toLowerCase())}` : "Climate: no data"}</span>`; },
    note: "The five main climate groups of the Köppen-Geiger system. Hover or tap anywhere to see the zone there; a country's card names its main zone. Map: Beck et al. 2018 (CC BY 4.0).",
  });
  document.body.classList.toggle("climate-soft", climSoft);
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-climstyle]");
    if (!b) return;
    climSoft = b.dataset.climstyle === "soft"; ls("atlas.climstyle", climSoft ? "soft" : "strong");
    document.body.classList.toggle("climate-soft", climSoft);
    APP.refresh();
  });
  // search "climate zones" still works (v10.js)
  window.CLIMATE_ZONES = { set: on => { if (on) APP.setMode("climate"); }, get on() { return climShown(); } };
  document.addEventListener("atlas:mode", () => APP.redrawLayers());

  whenApp(() => {
    APP.addLayer(drawHistory);
    APP.addLayer(drawClimate);
    yearBar();
  });
})();
