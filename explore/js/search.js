/* v0.13: one search box for everything: countries (also by nickname, old name, local name or capital), cities, islands
   and regions, maps, and actions ("quiz", "compare"). Small typing mistakes are forgiven.
   v0.19.6: also converts money, compares countries and tells the time.
   Replaces the browser's own suggestion list, which looked different on every phone and only knew exact names. */
window.SEARCH = (() => {
  const esc = s => Card.esc(s);
  const input = document.getElementById("search");
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/ı/g, "i").replace(/&/g, "and").replace(/[^a-z0-9\u0370-\uffff]+/g, " ").trim();
  // nicknames, old names and places people search for that aren't countries on this map
  const NICK = { USA: "usa us america united states of america states", GBR: "uk britain great britain england scotland wales northern ireland", NLD: "holland", CZE: "czech republic",
    MMR: "burma", SWZ: "swaziland", CIV: "cote d ivoire ivory coast", ARE: "uae emirates", COD: "congo kinshasa drc zaire", COG: "congo brazzaville", TUR: "turkey türkiye",
    MKD: "macedonia", TLS: "east timor", CPV: "cape verde cabo verde", KOR: "south korea korea", PRK: "north korea dprk", VAT: "holy see vatican", LAO: "laos", RUS: "russia", IRN: "persia", LKA: "ceylon",
    BIH: "bosnia", THA: "siam", CHN: "prc china", TWN: "formosa taiwan", NZL: "aotearoa", PSE: "palestine west bank gaza", XKX: "kosovo", CYN: "trnc north cyprus" };
  const SPOTS = { ESP: ["Mallorca", "Ibiza", "Menorca", "Canary Islands", "Tenerife", "Gran Canaria", "Lanzarote", "Fuerteventura", "Andalusia", "Catalonia"], PRT: ["Madeira", "Azores", "Algarve"],
    ITA: ["Sicily", "Sardinia", "Tuscany"], GRC: ["Crete", "Rhodes", "Santorini", "Mykonos", "Corfu"], FRA: ["Corsica", "Réunion", "Martinique", "Guadeloupe", "French Polynesia", "Tahiti", "New Caledonia", "French Guiana", "Provence"],
    IDN: ["Bali", "Lombok", "Java", "Sumatra"], THA: ["Phuket", "Koh Samui", "Krabi", "Koh Phangan"], TZA: ["Zanzibar", "Serengeti"], USA: ["Hawaii", "Alaska", "Florida", "California", "Puerto Rico", "Guam", "Texas"],
    DNK: ["Greenland", "Faroe Islands"], CHN: ["Hong Kong", "Macao", "Tibet"], MEX: ["Yucatán", "Cancún", "Tulum"], ECU: ["Galápagos Islands"], CHL: ["Easter Island", "Patagonia"], NLD: ["Aruba", "Curaçao", "Bonaire"],
    GBR: ["Bermuda", "Gibraltar", "Cayman Islands", "Falkland Islands", "Scotland", "Wales", "England", "Northern Ireland"], IND: ["Goa", "Kerala", "Rajasthan"], MYS: ["Borneo", "Langkawi", "Penang"], VNM: ["Phu Quoc", "Ha Long Bay"], PHL: ["Palawan", "Boracay", "Cebu"],
    AUS: ["Tasmania"], KHM: ["Angkor Wat", "Siem Reap"], JPN: ["Okinawa", "Hokkaido"], KOR: ["Jeju"], HRV: ["Istria", "Dalmatia"], NOR: ["Lofoten", "Svalbard"], SWE: ["Lapland"], NZL: ["Cook Islands"], TUR: ["Cappadocia"] };
  // where they are, so the map can go there; territories (Greenland, Hong Kong ...) have a card of their own instead
  const SPOT_AT = { Mallorca: [2.95, 39.6], Ibiza: [1.43, 38.98], Menorca: [4.08, 39.97], "Canary Islands": [-15.7, 28.4], Tenerife: [-16.6, 28.27], "Gran Canaria": [-15.6, 27.95], Lanzarote: [-13.63, 29.04], Fuerteventura: [-14.02, 28.4], Andalusia: [-4.6, 37.4], Catalonia: [1.6, 41.8], Madeira: [-16.96, 32.75], Azores: [-25.5, 37.78], Algarve: [-8.2, 37.15],
    Sicily: [14.1, 37.6], Sardinia: [9.05, 40.1], Tuscany: [11.1, 43.45], Crete: [24.9, 35.23], Rhodes: [27.95, 36.18], Santorini: [25.43, 36.4], Mykonos: [25.37, 37.45], Corfu: [19.82, 39.6], Corsica: [9.1, 42.15], Tahiti: [-149.45, -17.65], Provence: [5.9, 43.9],
    Bali: [115.15, -8.4], Lombok: [116.32, -8.57], Java: [110.0, -7.3], Sumatra: [101.8, -0.6], Phuket: [98.34, 7.95], "Koh Samui": [100.0, 9.5], Krabi: [98.9, 8.08], "Koh Phangan": [100.03, 9.74], Zanzibar: [39.35, -6.13], Serengeti: [34.8, -2.3], Hawaii: [-156.5, 20.4], Alaska: [-152.5, 64.4], Florida: [-81.6, 28.1], California: [-119.7, 37.2], Texas: [-99.3, 31.4],
    Tibet: [88.8, 31.3], "Yucatán": [-89.0, 20.7], "Cancún": [-86.85, 21.16], Tulum: [-87.46, 20.21], "Galápagos Islands": [-90.6, -0.6], "Easter Island": [-109.35, -27.12], Patagonia: [-72.6, -49.5], Scotland: [-4.2, 56.8], Wales: [-3.75, 52.3], England: [-1.4, 52.7], "Northern Ireland": [-6.7, 54.6],
    Goa: [74.05, 15.35], Kerala: [76.45, 10.3], Rajasthan: [73.8, 26.6], Borneo: [116.5, 5.3], Langkawi: [99.79, 6.36], Penang: [100.27, 5.37], "Phu Quoc": [103.98, 10.23], "Ha Long Bay": [107.12, 20.87], Palawan: [118.65, 9.75], Boracay: [121.93, 11.97], Cebu: [123.8, 10.4], Tasmania: [146.6, -42.1], "Angkor Wat": [103.87, 13.41], "Siem Reap": [103.86, 13.36],
    Okinawa: [127.95, 26.5], Hokkaido: [142.9, 43.4], Jeju: [126.55, 33.38], Istria: [13.9, 45.2], Dalmatia: [16.4, 43.6], Lofoten: [14.0, 68.25], Lapland: [19.6, 67.4], Cappadocia: [34.85, 38.65] };
  const COMMON = new Set("bank west east north south united states of america great republic".split(" "));   // words that say nothing on their own
  // v0.19.2: everyday words that mean a map (V10.ALIAS has the names of the topics themselves)
  const WORDS = { cheap: "budget", cheapest: "budget", expensive: "budget", hotel: "budget", "where to go": "season", "when to go": "season", "best time": "season", "best month": "season", holiday: "season", vacation: "season", hot: "weather", cold: "weather", snow: "weather", warm: "weather",
    safe: "risk", dangerous: "risk", "travel advice": "risk", advice: "risk", currency: "currency", "exchange rate": "fx", timezone: "timezone", "time zone": "timezone", "jet lag": "timezone", clock: "timezone", schengen: "unions", border: "unions", entry: "visa-p0", passport: "visa-p0",
    adapter: "plugs", socket: "plugs", charger: "plugs", electricity: "plugs", voltage: "plugs", vaccination: "vaccines", vaccinations: "vaccines", mosquitoes: "malaria", drinking: "water", card: "pay", cash: "pay", atm: "pay", taxi: "rides", uber: "rides", grab: "rides", tip: "tipping", gay: "lgbt", language: "langfamily", volcanoes: "quakes", hurricane: "storms", typhoon: "storms" };
  // parts of the country card, for "vietnam emergency" or "japan airport"
  const PARTS = { emergency: "Safety", police: "Safety", ambulance: "Safety", money: "Money", converter: "Money", exchange: "Money", airport: "Apps & getting around", apps: "Apps & getting around", taxi: "Apps & getting around", festivals: "Festivals & events", events: "Festivals & events", health: "Health", "calling code": "Practical", "phone code": "Practical", prefix: "Practical" };
  let C = [], EXTRA = [], active = 0, rows = [];

  const whenApp = f => (window.APP && window.COUNTRIES ? f() : setTimeout(() => whenApp(f), 60));
  whenApp(() => {
    // country names in the visitor's languages plus the big European ones, from the browser itself
    const langs = [...new Set([...(navigator.languages || []), "de", "fr", "es", "it", "pl", "pt", "nl"].map(l => l.slice(0, 2)))];
    const dn = langs.map(l => { try { return new Intl.DisplayNames([l], { type: "region", fallback: "none" }); } catch { return null; } }).filter(Boolean);
    C = Object.values(COUNTRIES).map(c => {
      const keys = new Set();
      for (const d of dn) { try { const n = d.of(c.iso2); if (n) keys.add(norm(n)); } catch { /* N. Cyprus has no code */ } }
      (NICK[c.id] || "").split(" ").filter(w => w && !COMMON.has(w)).forEach(w => keys.add(norm(w)));
      if (NICK[c.id]) keys.add(norm(NICK[c.id]));
      return { type: "country", id: c.id, name: norm(c.name), keys: [...keys], cap: c.capital ? norm(c.capital) : "", pop: c.population || 0,
        codes: [c.id, c.iso2].filter(Boolean).map(norm), money: (c.currencies || []).slice(0, 1).map(x => ({ n: x.name, keys: [norm(x.code), norm(x.name), ...norm(x.name).split(" ")] })), langs: [...new Set([...(c.main_lang || "").split(/, ?/), ...(c.languages || [])].filter(Boolean))].map(n => ({ n, k: norm(n) })) };
    });
    fetch("data/core/demonyms.json").then(r => r.json()).then(d => C.forEach(c => { if (d[c.id]) c.people = norm(d[c.id]); })).catch(() => {});
    // v0.14: territories open their own card
    const own = TERR.all().map(part => ({ type: "place", id: TERR.ownerOf(part) || "", part, label: TERR.nameOf(part), name: norm(TERR.nameOf(part)), pop: 1500 })), known = new Set(own.map(p => p.name));
    EXTRA = [...own, ...Object.entries(SPOTS).flatMap(([id, ns]) => ns.filter(n => !known.has(norm(n))).map(n => ({ type: "place", id, label: n, name: norm(n), pop: 1500, ll: SPOT_AT[n] })))];
    window.NAMES?.ready.then(P => {
      const seen = new Set(EXTRA.map(p => p.id + p.name));
      for (const [n, id, lon, lat, kind, pop, alt] of P?.cities || []) {
        const name = norm(n.split(",")[0]);
        if (seen.has(id + name)) { const e = EXTRA.find(p => p.id === id && p.name === name && !p.part); if (e) e.ll ||= [lon, lat]; continue; }
        EXTRA.push({ type: "place", id, label: n.split(",")[0], name, keys: (alt || "").split("|").filter(Boolean).map(norm), ll: [lon, lat], pop: kind === 0 ? pop + 3000 : pop, cap: kind === 0 });
      }
    });
    wire();
  });

  const maps = () => APP.groups().flatMap(([g, ids]) => ids.map(id => [id, g])).filter(([id]) => APP.modeById(id))
    .map(([id, g]) => ({ type: "map", id, label: FAMILIES.nameOf(id), name: norm(APP.modeById(id).label), keys: [norm(APP.modeById(id).title.split(" · ")[0]), norm(g), norm(FAMILIES.nameOf(id)), norm(FAMILIES.shortName(id))] }));
  const ACTIONS = [
    { label: "Quiz: how well do you know the world?", keys: "quiz game play guess the map flags capitals learn test spiel", run: () => QUIZ.open() },
    { label: "Compare countries side by side", keys: "compare comparison versus vs side by side vergleich", run: () => COMPARE.open() },
    { label: "Surprise me", keys: "surprise interesting fact story random anywhere lucky zufall", run: () => EXPLORE.surprise() },
    { label: "True size: drag Greenland to Africa", keys: "true size compare big drag greenland real area", run: () => TRUESIZE.start("DNK", "GRL") },
    { label: "This map as a list", keys: "list ranking table rank top best worst highest lowest", run: () => LIST.open() },
    { label: "My travels", keys: "my travels visited countries been statistics", run: () => X2.visited() },
    { label: "Settings: passport, home, plug", keys: "settings passport home plug options einstellungen", run: () => PROFILE.openSettings() },
    { label: "Settings: your favourite maps", keys: "favourites favorites favourite favorite star edit", run: () => SETTINGS.open("favs") },
    { label: "Settings: shape of the map (Mercator or Equal Earth)", keys: "projection mercator equal earth true size dark light appearance", run: () => SETTINGS.open("look") },
    { label: "Settings: what counts as a country", keys: "recognise recognize un members disputed", run: () => SETTINGS.open("states") },
    { label: "Dark or light", keys: "dark light night mode theme appearance", typed: true, run: () => SETTINGS.open("look") },
    { label: "Save or load a backup of your list", keys: "backup export import save restore delete data", typed: true, run: () => SETTINGS.open("data") },
    { label: "About, contact and sources", keys: "about contact imprint impressum privacy sources help feedback", typed: true, run: () => X2.about("about") },
    { label: "Globe", keys: "globe", quiet: true, run: globe },
  ].map(a => ({ ...a, type: "action", words: a.keys.split(" ") }));
  function globe() {   // on phones this is the hidden switch from v0.10.1
    if (!APP.phone) return APP.setGlobe(true);
    const on = APP.setPhoneGlobe(!APP.phoneGlobe);
    if (on) APP.setGlobe(true);
    V10.toast(on ? "Globe on for this phone. Search “globe” again to switch it off." : "Globe off. This phone shows the flat map.");
  }

  // how many letters differ (swapped neighbours count once); stops early above max
  function typos(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 99;
    let p2, p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const r = [i];
      for (let j = 1; j <= b.length; j++) {
        r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1);
      }
      if (Math.min(...r) > max) return 99;
      p2 = p; p = r;
    }
    return p[b.length];
  }
  const hit = (q, s) => (!s ? 0 : s === q ? 100 : s.startsWith(q) ? 80 - Math.min(20, s.length - q.length) * .5 : (" " + s).includes(" " + q) ? 55 : q.length > 3 && s.includes(q) ? 30 : 0);

  // "vietnam visa", "plug japan": a country and a topic together, answered right in the list
  function both(q) {
    const w = q.split(" "), out = []; if (w.length < 2) return out;
    for (let i = 1; i < w.length; i++) for (const [a, b] of [[w.slice(0, i).join(" "), w.slice(i).join(" ")], [w.slice(i).join(" "), w.slice(0, i).join(" ")]]) {
      if (a.length < 2 || b.length < 3) continue;
      const c = C.map(c => ({ c, s: Math.max(hit(a, c.name), c.codes.includes(a) ? 90 : 0, ...c.keys.map(k => hit(a, k) * .95)) })).filter(x => x.s >= 60).sort((x, y) => y.s - x.s)[0]?.c;
      if (!c) continue;
      const part = Object.keys(PARTS).find(k => k === b || (b.length > 3 && k.startsWith(b)));
      const m = maps().map(m => ({ m, s: Math.max(hit(b, m.name), ...m.keys.map(k => hit(b, k)), m.id === (V10.ALIAS[b] || WORDS[b]) ? 120 : 0) })).filter(x => x.s >= 60 && !APP.modeById(x.m.id).noRows).sort((x, y) => y.s - x.s)[0];
      if (m) out.push({ type: "answer", id: c.id, map: m.m.id, label: m.m.label, s: 130 });
      if (part) out.push({ type: "answer", id: c.id, part: PARTS[part], label: PARTS[part], s: 125 + (part === b && !m ? 10 : 0) });
    }
    return out;
  }

  // v0.19.6: "500 baht", "$20", "20 usd in eur": converted right in the list; without a second currency into the money at home
  const SIGN = { "€": "EUR", "$": "USD", "£": "GBP", "¥": "JPY", "₹": "INR", "₩": "KRW", "₫": "VND", "฿": "THB", "₺": "TRY", "₽": "RUB", "₴": "UAH", "₪": "ILS", "₱": "PHP", "zł": "PLN" };
  const SHORT = { dollar: "USD", dollars: "USD", euro: "EUR", euros: "EUR", pound: "GBP", pounds: "GBP", quid: "GBP", franc: "CHF", francs: "CHF", peso: "MXN", pesos: "MXN", krona: "SEK", krone: "NOK", rupee: "INR", rupees: "INR", dinar: "RSD", yuan: "CNY", rmb: "CNY", zloty: "PLN", rouble: "RUB", won: "KRW", real: "BRL", reais: "BRL" };
  let MONEY = null;
  function moneyCode(s) {
    s = s.trim(); if (SIGN[s]) return SIGN[s];
    if (!MONEY) { MONEY = {}; for (const c of Object.values(COUNTRIES).sort((a, b) => (b.population || 0) - (a.population || 0))) for (const m of (c.currencies || []).slice(0, 1)) { const n = norm(m.name); for (const k of [norm(m.code), n, n.split(" ").at(-1)]) MONEY[k] ||= m.code; } }
    const k = norm(s);
    return SHORT[k] || (k && (MONEY[k] || MONEY[k.replace(/s$/, "")])) || null;
  }
  function money(raw) {
    const m = raw.trim().match(/^([^\d\s.,]{1,3})?\s*(\d[\d.,' ]*)\s*(k|m)?(?![a-z])\s*(.*)$/i); if (!m) return null;
    const [a, b] = m[4].split(/\s+(?:in|to|into|=)\s+|^(?:in|to)\s+/i);
    const from = m[1] ? moneyCode(m[1]) : moneyCode(a || ""), to = moneyCode(b ?? (m[1] ? a || "" : "")) || X2.homeCode() || "EUR";
    // 1,500 and 1.500 are thousands, 1,5 and 1.50 are not
    const n = parseFloat(m[2].replace(/[' ]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".")) * ({ k: 1e3, m: 1e6 }[m[3]?.toLowerCase()] || 1);
    const target = to !== from ? to : from !== "EUR" ? "EUR" : "USD";
    if (!from || !isFinite(n) || !X2.rateOf(from) || !X2.rateOf(target)) return null;
    const c = Object.values(COUNTRIES).filter(c => c.currencies?.[0]?.code === from).sort((x, y) => (y.population || 0) - (x.population || 0))[0];
    return { type: "money", label: `${X2.num(n, from)} = ${X2.num(n / X2.rateOf(from) * X2.rateOf(target), target)}`, id: from === "EUR" ? null : c?.id, s: 200 };
  }
  const best = q => q.length < 2 ? null : [...C].map(c => ({ c, s: Math.max(hit(q, c.name) * 1.1, c.codes.includes(q) ? 90 : 0, ...c.keys.map(k => hit(q, k) * .95), hit(q, c.cap) >= 100 ? 95 : 0) })).filter(x => x.s >= 60).sort((x, y) => y.s - x.s)[0]?.c;
  // "thailand vs vietnam", also three of them
  function versus(raw) {
    const parts = raw.split(/\s+(?:vs\.?|versus|or|oder|gegen)\s+/i).map(norm).filter(Boolean); if (parts.length < 2 || parts.length > 3) return null;
    const cs = parts.map(best); if (cs.some(c => !c) || new Set(cs).size < cs.length) return null;
    return { type: "action", label: "Compare " + cs.map(c => COUNTRIES[c.id].name).join(", ").replace(/, ([^,]*)$/, " and $1"), run: () => COMPARE.open(cs.map(c => c.id)), s: 190 };
  }
  // a city that isn't a capital: the zone it lies in, for countries with several; nothing when that isn't certain
  const ISLE = { Madeira: "Atlantic/Madeira", Azores: "Atlantic/Azores", "Easter Island": "Pacific/Easter", "Galápagos Islands": "Pacific/Galapagos" };   // too small for the zone shapes
  function cityTime(w) {
    if (C.some(c => c.name === w || c.cap === w || c.keys.includes(w))) return null;
    const p = EXTRA.filter(p => p.id && (ISLE[p.label] || (p.ll && !p.part))).map(p => ({ p, s: Math.max(hit(w, p.name), ...(p.keys || []).map(k => hit(w, k) * .9)) })).filter(x => x.s >= (w.length > 3 ? 70 : 100)).sort((x, y) => y.s - x.s || y.p.pop - x.p.pop)[0]?.p;
    if (!p) return null;
    const x = COUNTRIES[p.id], z = X2.zones(p.id); let tz = ISLE[p.label] || x.tz;
    if (z.length > 1 && !ISLE[p.label]) { const at = APP.placeAt(p.ll); tz = at?.zoned && at.id === p.id && z.find(([a, b]) => a === at.jan && b === at.jul)?.[2]; }
    return tz ? { type: "time", id: p.id, ll: p.ll, place: p, label: `${GLANCE.clock({ ...x, tz })} in ${p.label}`, s: 180 } : null;
  }
  // "time in tokyo", "japan time": the clock there
  function timeIn(q) {
    const w = q.match(/^(?:what )?(?:time|clock)(?: is it)?(?: in)? (.+)$/)?.[1] || q.match(/^(.+) time$/)?.[1]; if (!w) return null;
    const city = cityTime(w); if (city) return city;
    const c = best(w); if (!c) return null;
    const x = COUNTRIES[c.id], t = GLANCE.clock(x); if (!t) return null;
    return { type: "time", id: c.id, label: `${t} in ${x.capital && !x.capital.includes(",") ? x.capital : x.name}`, s: 180 };
  }

  function find(raw) {
    const q = norm(raw);
    if (!q && !money(raw)) return [];
    const out = [money(raw), versus(raw), timeIn(q)].filter(Boolean);
    const add = (o, s, why) => { if (s > 0) out.push({ ...o, s, why }); };
    for (const c of C) {
      const n = hit(q, c.name) * 1.1, k = Math.max(0, ...c.keys.map(x => hit(q, x) * .95));
      add(c, Math.max(n, k, q.length > 1 && c.codes.includes(q) ? 90 : 0, q.length > 3 ? hit(q, c.people) * .9 : 0), null);
      // "baht", "yen", "arabic": the biggest countries that use it (many share a word like dollar)
      if (q.length > 2) {
        const big = Math.min(6, Math.log10(c.pop + 1) * .7), m = c.money.find(x => x.keys.some(w => w === q || (q.length > 3 && !w.includes(" ") && w.startsWith(q)))), l = c.langs.find(x => x.k === q || (q.length > 3 && x.k.startsWith(q)));
        if (m) add(c, 66 + big, `Pays in ${m.n}`); else if (l) add(c, 58 + big + (l === c.langs[0] ? 6 : 0), `Speaks ${l.n}`);
      }
    }
    if (![...C, ...EXTRA].some(o => o.name.startsWith(q))) out.push(...both(q));   // not for "Mexico City"
    const word = WORDS[q] || (q.length > 3 && WORDS[Object.keys(WORDS).find(w => w.startsWith(q))]);
    const alias = V10.ALIAS[q] || V10.ALIAS[raw.trim().toLowerCase()] || word;
    for (const m of maps()) add(m, Math.max(hit(q, m.name), hit(q, m.keys[0]) * .5, hit(q, m.keys[1]) * .55, hit(q, m.keys[2]) * .7, hit(q, m.keys[3]), m.id === alias ? 97 : 0));
    for (const a of ACTIONS) add(a, a.quiet ? (a.words.includes(q) ? 90 : 0) : Math.min(...q.split(" ").map(t => Math.max(...a.words.map(w => hit(t, w))))) * .85);
    if (q.length > 1) for (const p of EXTRA) add(p, Math.max(hit(q, p.name), ...(p.keys || []).map(k => hit(q, k) * .9)) * .8 + Math.min(8, Math.log10(p.pop + 1) * 2) * (hit(q, p.name) ? 1 : 0));
    if (!out.some(o => o.s >= 45) && q.length >= 4) {   // nothing fits: allow for typing mistakes
      const max = q.length > 7 ? 2 : 1;
      for (const o of [...C, ...EXTRA.filter(p => p.pop > 400)]) {
        const d = Math.min(...[o.name, ...(o.keys || [])].map(n => Math.min(typos(q, n, max), typos(q, n.slice(0, q.length), max) + .5)));
        if (d <= max + .5) add(o, 50 - d * 10 + (o.type === "country" ? 5 : 0));
      }
    }
    out.sort((a, b) => b.s - a.s);
    const seen = new Set(), n = { place: 0, map: 0, why: 0, answer: 0 };
    return out.filter(o => {
      const key = (o.type === "answer" ? o.id + (o.map || o.part) : o.type + (o.id || o.label)) + (o.type === "place" ? o.name : ""), kind = o.why ? "why" : o.type;
      if (seen.has(key) || (kind in n && ++n[kind] > (kind === "answer" ? 3 : 4))) return false;
      return seen.add(key);
    }).slice(0, 9);
  }

  // before typing: what you opened last, and things to try
  const RECENT = "atlas.recent";
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]").filter(id => COUNTRIES[id]); } catch { return []; } };
  function remember(id) { try { localStorage.setItem(RECENT, JSON.stringify([id, ...recent().filter(x => x !== id)].slice(0, 4))); } catch { /* private mode */ } }
  // v0.19.2: also the maps you looked at last, without the one on the screen
  const RMAPS = "atlas.recentmaps";
  const recentMaps = () => { try { return JSON.parse(localStorage.getItem(RMAPS) || "[]"); } catch { return []; } };
  document.addEventListener("atlas:mode", ev => { const m = window.APP?.modeById(ev.detail); if (m && !m.hidden) try { localStorage.setItem(RMAPS, JSON.stringify([m.id, ...recentMaps().filter(x => x !== m.id)].slice(0, 5))); } catch { /* private mode */ } });
  const start = () => { const all = maps(); return [...recent().slice(0, 3).map(id => C.find(c => c.id === id)), ...recentMaps().filter(id => id !== APP.state.mode.id).slice(0, 3).map(id => all.find(m => m.id === id)), ...ACTIONS.filter(a => !a.quiet && !a.typed).slice(0, 3)].filter(Boolean); };

  const ICON = { map: `<path d="M3 6.5l6-2 6 2 6-2v13l-6 2-6-2-6 2z"/><path d="M9 4.5v13M15 6.5v13"/>`, place: `<path d="M12 21c-.6-1.9-6-6.4-6-11a6 6 0 0 1 12 0c0 4.6-5.4 9.1-6 11z"/><circle cx="12" cy="10" r="2"/>`, action: `<path d="M12 3l2.2 6.3L21 12l-6.8 2.7L12 21l-2.2-6.3L3 12l6.8-2.7z"/>` };
  const icon = t => `<svg class="s-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">${ICON[t]}</svg>`;
  function rowHtml(o, i) {
    const m = APP.state.mode, c = o.id && COUNTRIES[o.id];
    let lead, title, sub = "", right = "";
    if (o.type === "money" || o.type === "time") {
      lead = c?.flag || icon("action"); title = o.label; sub = o.type === "money" ? "Approximate rate, banks add 1–3%" : c.name;
    } else if (o.type === "country") {
      lead = c.flag || icon("place"); title = c.name; sub = o.why || c.capital || "";
      const col = !m.noRows && APP.colorOf(m, c), v = !m.noRows && m.legend.find(l => l.key === m.classify(c))?.label;
      if (col && v) right = `<span class="s-val"><span class="sw" style="background:${col}"></span>${esc(v)}</span>`;
    } else if (o.type === "answer") {
      const am = o.map && APP.modeById(o.map); lead = c.flag || icon("place"); title = c.name; sub = o.label.replace(/: Your passport$/, "");
      if (am) { const col = APP.colorOf(am, c), v = am.classify(c) == null ? "No data" : LIST.answer(am, c); right = `<span class="s-val">${col ? `<span class="sw" style="background:${col}"></span>` : ""}${esc(v)}</span>`; }
    } else if (o.type === "place") { lead = icon("place"); title = o.label; sub = !c ? "Belongs to no country" : `${o.cap ? "Capital of" : o.part ? "Part of" : "in"} ${c.name}`; }
    else if (o.type === "map") { lead = icon("map"); title = o.label; sub = "Map"; }
    else { lead = icon("action"); title = o.label; }
    return `<li id="s-${i}" role="option" aria-selected="${i === active}" data-i="${i}"><span class="s-lead">${lead}</span><span class="s-main"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${right}</li>`;
  }

  function wire() {
    const box = document.createElement("ul");
    box.id = "search-list"; box.className = "search-list"; box.setAttribute("role", "listbox"); box.setAttribute("aria-label", "Search results"); box.hidden = true;
    document.body.appendChild(box);
    input.removeAttribute("list");
    input.placeholder = matchMedia("(max-width: 760px)").matches ? "Country, city or map…" : "Search";
    for (const [k, v] of Object.entries({ role: "combobox", "aria-expanded": "false", "aria-controls": "search-list", "aria-autocomplete": "list", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "go" })) input.setAttribute(k, v);

    const close = () => { box.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
    function place() {
      const r = input.getBoundingClientRect(), phone = innerWidth <= 760, w = phone ? innerWidth - 24 : Math.max(380, r.width);
      box.style.width = w + "px";
      box.style.left = (phone ? 12 : Math.max(8, Math.min(r.left, innerWidth - w - 12))) + "px";
      box.style.top = r.bottom + 8 + "px";
      box.style.maxHeight = Math.max(160, (window.visualViewport?.height || innerHeight) - r.bottom - 20) + "px";
    }
    function show() {
      const q = input.value.trim();
      rows = q ? find(q) : start();
      active = q ? 0 : -1;
      paintRows(!q && (recent().length || recentMaps().length > 1) ? "Recent and more" : q ? "" : "Try this");
    }
    function paintRows(head) {
      box.innerHTML = (head ? `<li class="s-head" role="presentation">${head}</li>` : "") + (rows.map(rowHtml).join("") || `<li class="s-none" role="presentation">Nothing found. Try a country, a big city or a topic like “visa” or “rain”.</li>`);
      if (head) box.insertAdjacentHTML("beforeend", `<li class="s-none s-tip" role="presentation">You can also type “500 baht”, “thailand vs vietnam” or “time in tokyo”.</li>`);
      box.hidden = false; input.setAttribute("aria-expanded", "true");
      place(); mark();
    }
    function mark() {
      box.querySelectorAll("[role=option]").forEach((li, i) => { li.setAttribute("aria-selected", i === active); if (i === active) li.scrollIntoView({ block: "nearest" }); });
      if (active >= 0 && rows[active]) input.setAttribute("aria-activedescendant", "s-" + active); else input.removeAttribute("aria-activedescendant");
    }
    function choose(o) {
      if (!o) return;
      input.value = ""; close(); input.blur();
      if (o.type === "money" && !o.id) return;
      if (o.place) o = o.place;   // the time in a city: go to that city
      if (o.type === "map") return APP.setMode(o.id);
      if (o.type === "action") return o.run();
      if (o.type === "answer") {
        if (o.map) APP.setMode(o.map);
        APP.select(o.id, { zoomIn: true });
        if (o.part) requestAnimationFrame(() => document.querySelector(`#card [data-jump="${CSS.escape(o.part)}"]`)?.click());
        return;
      }
      if (o.type === "place" && o.ll && window.HANDY) { APP.select(o.id || null); return HANDY.pin(o); }   // v0.19.2: the city itself, with a pin
      APP.select(o.id || null, { zoomIn: true, part: o.part || null });
    }
    input.addEventListener("focus", show);
    input.addEventListener("input", show);
    input.addEventListener("keydown", ev => {
      if (ev.isComposing) return;
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        if (box.hidden) return show();
        const n = rows.length; if (!n) return;
        active = ev.key === "ArrowDown" ? (active + 1) % n : (active - 1 + n) % n; mark();
      } else if (ev.key === "Enter") { ev.preventDefault(); if (!box.hidden) choose(rows[active]); }
      else if (ev.key === "Escape") { ev.stopPropagation(); input.value = ""; close(); input.blur(); }
      else if (ev.key === "Tab") close();
    });
    box.addEventListener("pointerdown", ev => ev.preventDefault());   // keep the field focused, so blur doesn't close the list first
    box.addEventListener("click", ev => { const li = ev.target.closest("[data-i]"); if (li) choose(rows[+li.dataset.i]); });
    input.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== input) close(); }, 120));
    addEventListener("resize", () => { if (!box.hidden) place(); });
    document.addEventListener("keydown", ev => { if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); input.focus(); } });
    // remember every country you open, from the map too
    let last = null;
    new MutationObserver(() => { const id = APP.state.selected; if (id && id !== last) remember(last = id); }).observe(document.getElementById("card"), { attributes: true, childList: true });
  }
  return { find };
})();
