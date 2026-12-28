/* v0.17: Great migrations (map id "migrations"), built on js/living.js.
   Every line is the real way of one animal that carried a tag; every little figure is that animal on this day of the year. The years
   the animals were tracked in are laid over one another, so one round of the slider is one year for all of them.
   Bottom to top: the ground (sea floor, mountains, and how long the days are), the ways as thin glowing lines, a bright trail
   behind every animal, the animals themselves, and one name per kind.
   Data: data/migrations/tracks.json (scripts/build_migrations.py; sources and licences are listed there and in MAP_INFO below). */
window.MIGRATIONS = (() => {
  const RAD = Math.PI / 180, YEAR = 365, calm = LIVING.calm, esc = s => Card.esc(s);
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const dateOf = d => { const i = Math.max(0, Math.min(364, Math.floor(d))); let m = 11; while (START[m] > i) m--; return `${i - START[m] + 1} ${MON[m]}`; };

  /* the kinds: k the figure (see FIGURES), c colour, s size, g where it travels, tail how many days the bright trail lasts,
     at + zoom: where to fly when it is picked; t: the text */
  const KINDS = [
    { id: "tern", n: "Arctic tern", g: "sky", k: "tern", c: "#fff3cf", s: 1.05, tail: 14, at: [0, -8], zoom: 1, d: "From the Baltic Sea to Antarctica and back", t: "No animal sees more daylight: summer in the north, then summer in the south. The terns on this map nest in Sweden, fly down past South Africa and spend the southern summer at the edge of the Antarctic ice. In a year that adds up to about 50,000 km." },
    { id: "stork", n: "White stork", g: "sky", k: "stork", c: "#ff9f68", s: 1.1, tail: 10, at: [24, 18], zoom: 1.6, d: "Between Europe and Africa", t: "Storks sail on warm rising air, and there is none over the open sea. So they take the long way round: over the Bosporus, through the Middle East and up the Nile. Some go on as far as South Africa. Storks from further west cross at Gibraltar instead, but none of those carried a tag here." },
    { id: "godwit", n: "Bar-tailed godwit", short: "Godwit", g: "sky", k: "wader", c: "#ffd05a", s: .95, tail: 7, at: [-178, 12], zoom: 1, d: "Between Australia, New Zealand and Alaska", t: "In September they leave Alaska and cross the whole Pacific to New Zealand and Australia in one go: more than a week in the air without food, water or a place to land. In spring they return by way of the mudflats of China and Korea." },
    { id: "sandpiper", n: "Buff-breasted sandpiper", short: "Sandpiper", g: "sky", k: "wader", c: "#e6e36c", s: .8, tail: 9, at: [-80, 18], zoom: 1, d: "Between the Arctic coast and Argentina", t: "A bird of about 60 grams that flies the full length of the Americas twice a year. In spring almost all of them come through the Great Plains of the United States, in a corridor only a few hundred kilometres wide." },
    { id: "osprey", n: "Osprey", g: "sky", k: "hawk", c: "#ff8079", s: 1, tail: 12, at: [-68, 18], zoom: 1.4, d: "From North America to the Amazon", t: "Ospreys live on fish, so they follow coasts and rivers. Many of these hop from Florida over Cuba and Hispaniola and then cross the open Caribbean to spend the winter in South America." },
    { id: "vulture", n: "Turkey vulture", g: "sky", k: "hawk", c: "#d99a63", s: 1.05, tail: 11, at: [-82, 18], zoom: 1.2, d: "From Canada to South America", t: "Like storks they glide from one column of warm air to the next and avoid the sea. That sends them all over Central America, where the land is at its narrowest and the sky fills with vultures in October." },
    { id: "cuckoo", n: "Common cuckoo", short: "Cuckoo", g: "sky", k: "cuckoo", c: "#cba6ff", s: .85, tail: 11, at: [22, 22], zoom: 1.5, d: "From the Baltic Sea to Central Africa", t: "A young cuckoo never meets its parents. It grows up with other birds, leaves alone and at night, and still finds its way over the Sahara to the forests around the Congo. Two of these lines start near the Volga: researchers had taken those birds there to see if they would find the way all the same." },
    { id: "crane", n: "Demoiselle crane", short: "Crane", g: "sky", k: "stork", c: "#ff9fd0", s: 1.05, tail: 11, at: [86, 34], zoom: 1.8, d: "From Siberia and Russia to India and Africa", t: "The smallest of the cranes takes one of the hardest roads. The birds from the steppes east of Lake Baikal cross the Gobi and Tibet, and then the Himalayas, to spend the winter in India. The ones from the Black Sea fly over the Sahara to Chad." },
    { id: "curlew", n: "Far eastern curlew", short: "Curlew", g: "sky", k: "wader", c: "#ffbe86", s: 1.1, tail: 9, at: [135, 12], zoom: 1.3, d: "Between Australia and north-east Asia", t: "The biggest wader in the world, and one that is getting rare. It lives on the Australian coast and breeds in the bogs of Russia and China. In between it depends on the mudflats of the Yellow Sea to refuel." },
    { id: "petrel", n: "Stejneger's petrel", short: "Petrel", g: "sky", k: "gull", c: "#d9d3ff", s: .8, tail: 14, at: [-140, 0], zoom: 1, d: "A loop around the whole Pacific", t: "It nests on a single island off Chile. When the chicks have left, the birds cross the equator to feed in the waters east of Japan, and come back in a wide arc past New Zealand. That is about 55,000 km a year." },
    { id: "albatross", n: "Wandering albatross", short: "Albatross", g: "sky", k: "albatross", c: "#f2f6ff", s: 1.35, tail: 7, at: [40, -56], zoom: 1, d: "Around Antarctica on the west wind", t: "Wings of more than three metres that hardly ever beat. The albatross takes its lift from the wind over the waves, and some birds circle the whole Southern Ocean. The busiest one on this map flew over 100,000 km in a year." },
    { id: "humpback", n: "Humpback whale", short: "Humpback", g: "sea", k: "whale", c: "#4fd9ff", s: 1.45, tail: 16, at: [-150, -42], zoom: 1, d: "From the tropics to the Antarctic ice", t: "They are born in warm water and grow fat in cold water. In the southern spring the whales leave the tropical islands of the Pacific and the coast of Australia for the krill of Antarctica. In autumn those from the Antarctic Peninsula swim up to Ecuador and Panama." },
    { id: "elephant", n: "Southern elephant seal", short: "Elephant seal", g: "sea", k: "seal", c: "#6aa2ff", s: 1, tail: 13, at: [40, -62], zoom: 1, d: "Months in the open Southern Ocean", t: "Ashore they lie about in heaps, at sea they are always on the move. For up to eight months they roam between their island and the edge of the ice, diving hundreds of metres deep again and again, by day and by night." },
    { id: "leatherback", n: "Leatherback turtle", short: "Leatherback", g: "sea", k: "turtle", c: "#3fe3b6", s: 1.15, tail: 22, at: [30, -34], zoom: 2.6, d: "From the beaches of South Africa out to sea", t: "The largest turtle alive hunts jellyfish. After laying their eggs on the coast of KwaZulu-Natal these females let the Agulhas Current carry them south. Some end up in the Atlantic, others spend months turning in its whirls." },
    { id: "loggerhead", n: "Loggerhead turtle", short: "Loggerhead", g: "sea", k: "turtle", c: "#9be870", s: 1, tail: 22, at: [150, 34], zoom: 2.4, d: "From Japanese beaches to the open Pacific", t: "Almost all loggerheads of the North Pacific are born in Japan. After nesting some stay close to the coast of China and Japan, while others follow the warm Kuroshio Current far out into the ocean." },
    { id: "gnu", n: "Wildebeest", g: "land", k: "gnu", c: "#ffa53d", s: 1.2, tail: 12, at: [36.3, -1.9], zoom: 16, d: "Following the rain across Kenya", t: "Wildebeest go where it has just rained, because that is where the grass is fresh. These animals were followed on the plains around the Masai Mara, Amboseli and Nairobi. Fences and roads cut through more of their old routes every year." },
    { id: "caribou", n: "Mountain caribou", short: "Caribou", g: "land", k: "caribou", c: "#d5f29a", s: 1.15, tail: 14, at: [-122.2, 55.4], zoom: 16, d: "Up and down the Canadian Rockies", t: "Caribou and reindeer are the same animal. These herds in British Columbia spend the summer high above the tree line. When the snow gets deep some move down into the forests, others up to ridges that the wind keeps clear." },
    { id: "deer", n: "Mule deer", g: "land", k: "deer", c: "#ffdf8c", s: 1.1, tail: 12, at: [-109.7, 42.9], zoom: 20, d: "From the desert to the mountains of Wyoming", t: "One of the longest walks of any deer in the world: around 200 km each way. In spring the deer follow the green wave, the band of fresh grass that climbs from the desert up to the mountains as the snow melts." },
  ];
  // a few places by name, shown while the kind is picked
  const PLACES = {"tern": [["Baltic Sea", 18.5, 57], ["Weddell Sea", -42, -72]], "stork": [["Bosporus", 29.05, 41.1], ["Nile", 32.6, 24], ["Cape Town", 18.42, -33.92]], "godwit": [["Alaska", -158, 63.5], ["Yellow Sea", 123, 36], ["New Zealand", 175.5, -39.5]], "sandpiper": [["Great Plains", -99, 41], ["Argentina", -61, -35]], "osprey": [["Florida", -81.5, 27.8], ["Cuba", -78.5, 21.6], ["Amazon", -62, -3.6]], "vulture": [["Panama", -79.6, 8.95], ["Texas", -98.5, 30.5]], "cuckoo": [["Rybachy", 20.86, 55.15], ["Sahara", 13, 23], ["Congo", 18, -1]], "crane": [["Lake Baikal", 108, 53.5], ["Himalayas", 85, 28.6], ["Lake Chad", 14.2, 13.1]], "curlew": [["Yellow Sea", 123, 36], ["Darwin", 130.84, -12.46], ["Moreton Bay", 153.3, -27.3]], "petrel": [["Selkirk Island", -80.8, -33.75], ["Hawaii", -156, 20.5], ["Japan", 139, 36.5]], "albatross": [["Crozet Islands", 51.8, -46.4], ["Kerguelen", 69.4, -49.3], ["South Georgia", -36.7, -54.4]], "humpback": [["Tonga", -175.2, -21.1], ["Antarctic Peninsula", -63, -67], ["Panama", -79.6, 8.5]], "elephant": [["Kerguelen", 69.4, -49.3], ["South Georgia", -36.7, -54.4], ["Macquarie Island", 158.9, -54.6]], "leatherback": [["KwaZulu-Natal", 31.8, -28.4], ["Cape Town", 18.42, -33.92]], "loggerhead": [["Tokyo", 139.7, 35.68], ["Okinawa", 127.9, 26.5]], "gnu": [["Nairobi", 36.82, -1.29], ["Masai Mara", 35.1, -1.5], ["Amboseli", 37.26, -2.65]], "caribou": [["Mackenzie", -123.09, 55.34], ["Chetwynd", -121.63, 55.7], ["Prince George", -122.75, 53.92]], "deer": [["Rock Springs", -109.22, 41.59], ["Pinedale", -109.86, 42.87], ["Jackson", -110.76, 43.48]]};
  const GROUPS = [["sky", "In the air"], ["sea", "In the sea"], ["land", "On land"]];
  const byId = new Map(KINDS.map((k, i) => [k.id, Object.assign(k, { i, rgb: [1, 3, 5].map(j => parseInt(k.c.slice(j, j + 2), 16) / 255) })]));

  // ---- the figures ---------------------------------------------------------------------------------------------------------------
  // Drawn once into one picture: a row per kind of figure, eight steps of the movement side by side. Birds and sea animals are seen from
  // above with the head at the top and turn with their way; land animals are seen from the side and only look left or right.
  const CELL = 96, STEPS = 8;
  const mirror = (g, f) => { f(1); g.save(); g.scale(-1, 1); f(-1); g.restore(); };
  const blob = (g, pts) => { // closed soft curve through points
    const n = pts.length; g.beginPath();
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo((pts[n - 1][0] + a[0]) / 2, (pts[n - 1][1] + a[1]) / 2) || g.quadraticCurveTo(a[0], a[1], m[0], m[1]); }
    g.closePath(); g.fill();
  };
  const both = p => [...p, ...p.slice().reverse().map(([x, y]) => [-x, y])];   // one side of a body -> the whole outline
  // a wing from the shoulder: span, width at the body, sweep of the tip; up = 0..1 how far it is raised (looks shorter from above)
  function wings(g, { span, chord, y = -4, tip = 6, bend = .45, elbow = -5, up }) {
    const s = span * (1 - .34 * up), e = s * bend, ty = y + tip + up * 7;
    mirror(g, () => { g.beginPath(); g.moveTo(0, y - chord * .4); g.quadraticCurveTo(e * .6, y + elbow - chord * .35, e, y + elbow - chord * .25); g.quadraticCurveTo(s * .8, y + elbow * .6 + tip * .2, s, ty);
      g.quadraticCurveTo(s * .72, ty - tip * .1 + chord * .15, e, y + elbow + chord * .62); g.quadraticCurveTo(e * .5, y + chord * .62, 0, y + chord * .8); g.closePath(); g.fill(); });
  }
  const FIGURES = {
    tern: (g, p) => { wings(g, { span: 40, chord: 11, tip: 13, elbow: -9, bend: .4, up: p }); blob(g, both([[0, -22], [2.6, -17], [4, -6], [3.4, 6], [2, 14]])); mirror(g, () => { g.beginPath(); g.moveTo(0, 10); g.lineTo(2.6, 11); g.quadraticCurveTo(5, 22, 8, 33); g.quadraticCurveTo(2.5, 24, 0, 17); g.fill(); }); },
    gull: (g, p) => { wings(g, { span: 38, chord: 13, tip: 10, elbow: -7, bend: .42, up: p }); blob(g, both([[0, -21], [3.6, -17], [5, -5], [4, 8], [4.6, 19], [0, 20]])); },
    wader: (g, p) => { wings(g, { span: 34, chord: 12, tip: 13, elbow: -8, bend: .36, up: p }); blob(g, both([[0, -19], [3, -15], [4.6, -4], [3.6, 8], [4, 18], [0, 18]])); g.lineWidth = 1.9; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -17); g.lineTo(0, -32); g.stroke(); },
    albatross: (g, p) => { wings(g, { span: 46, chord: 8.5, tip: 7, elbow: -5, bend: .45, up: p * .35 }); blob(g, both([[0, -19], [3.8, -15], [5.2, -3], [3.8, 9], [3.6, 16], [0, 17]])); },
    stork: (g, p) => { wings(g, { span: 40, chord: 18, tip: 1, elbow: -4, bend: .55, up: p * .7 });
      mirror(g, () => { const s = 40 * (1 - .24 * p); g.lineCap = "round"; g.lineWidth = 2.6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * .8, -5 + i * 2.6); g.lineTo(s * (1.02 - i * .04), -8 + i * 5.2 + p * 5); g.stroke(); } });
      blob(g, both([[0, -13], [4, -8], [5, 2], [3.6, 11], [4.4, 17], [0, 17]])); g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -28); g.stroke(); g.lineWidth = 1.7; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, -38); g.moveTo(-1.2, 14); g.lineTo(-1.2, 31); g.moveTo(1.2, 14); g.lineTo(1.2, 31); g.stroke(); },
    goose: (g, p) => { wings(g, { span: 38, chord: 15, tip: 7, elbow: -6, bend: .45, up: p }); blob(g, both([[0, -13], [4.4, -8], [6, 2], [4.6, 12], [5, 19], [0, 21]])); g.lineWidth = 3.8; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -9); g.lineTo(0, -30); g.stroke(); },
    hawk: (g, p) => { wings(g, { span: 38, chord: 17, tip: 4, elbow: -7, bend: .5, up: p * .6 }); mirror(g, () => { const s = 38 * (1 - .2 * p); g.lineCap = "round"; g.lineWidth = 2.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * .78, -7 + i * 2.6); g.lineTo(s * (1.02 - i * .05), -9 + i * 5 + p * 4); g.stroke(); } }); blob(g, both([[0, -19], [3.6, -15], [4.6, -4], [3, 8], [0, 12]])); g.beginPath(); g.moveTo(-2, 6); g.lineTo(2, 6); g.lineTo(8, 24); g.quadraticCurveTo(0, 28, -8, 24); g.fill(); },
    cuckoo: (g, p) => { wings(g, { span: 32, chord: 13, tip: 13, elbow: -8, bend: .38, up: p }); blob(g, both([[0, -19], [3.4, -15], [4.4, -4], [3, 8], [3.8, 30], [0, 32]])); },
    bat: (g, p) => { const s = 40 * (1 - .3 * p); mirror(g, () => { g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(s * .3, -10, s * .42, -20 + p * 5); g.quadraticCurveTo(s * .8, -16, s, 2 + p * 5); g.quadraticCurveTo(s * .78, -2, s * .7, 9); g.quadraticCurveTo(s * .5, 1, s * .38, 14); g.quadraticCurveTo(s * .22, 5, 0, 13); g.fill(); g.beginPath(); g.moveTo(.5, -17); g.lineTo(5.4, -23); g.lineTo(5, -14); g.fill(); }); blob(g, both([[0, -20], [4, -16], [4.8, -5], [3.6, 9], [0, 15]])); },
    whale: (g, p, w) => {   // humpback: very long flippers
      const y = w * 2.2; mirror(g, () => { g.beginPath(); g.moveTo(6, -17); g.quadraticCurveTo(18, -13 + y, 27, 1 + y * 1.6); g.quadraticCurveTo(29, 6 + y, 25, 5 + y); g.quadraticCurveTo(17, -2, 6, -8); g.fill(); });
      blob(g, both([[0, -42], [5.5, -39], [9.4, -26], [9.8, -12], [7.6, 4], [4, 18], [2, 30], [0, 32]]));
      const f = 1 - .3 * Math.abs(w); mirror(g, () => { g.beginPath(); g.moveTo(0, 28); g.quadraticCurveTo(8, 28 + 4 * f, 17, 36 * f + 4); g.quadraticCurveTo(8, 38 * f + 1, 0, 37 * f); g.fill(); }); },
    blue: (g, p, w) => { mirror(g, () => { g.beginPath(); g.moveTo(5, -18); g.quadraticCurveTo(12, -14, 16, -4 + w * 1.6); g.quadraticCurveTo(10, -7, 5, -11); g.fill(); }); blob(g, both([[0, -45], [5.6, -40], [7.6, -28], [7.4, -10], [5.6, 6], [3, 22], [1.6, 32], [0, 34]]));
      const f = 1 - .3 * Math.abs(w); mirror(g, () => { g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(7, 30 + 3 * f, 14, 37 * f + 4); g.quadraticCurveTo(6, 39 * f + 1, 0, 38 * f + 1); g.fill(); }); },
    seal: (g, p, w) => { mirror(g, k => { g.beginPath(); g.moveTo(6, -13); g.quadraticCurveTo(16, -8 + w * 2 * k, 20, 2 + w * 3 * k); g.quadraticCurveTo(12, 1, 7, -4); g.fill(); }); g.save(); blob(g, [[0, -35], [5, -32], [7, -24], [11, -8], [9.6, 8], [4 + w * 2, 22], [w * 4, 30], [-4 + w * 2, 22], [-9.6, 8], [-11, -8], [-7, -24], [-5, -32]]); g.translate(w * 4, 27); g.rotate(-w * .3); mirror(g, () => { g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(6, 4, 8, 14); g.quadraticCurveTo(2, 12, 0, 5); g.fill(); }); g.restore(); },
    turtle: (g, p, w) => { mirror(g, k => { g.beginPath(); g.moveTo(9, -17); g.quadraticCurveTo(26, -20 + w * 7, 36, -2 + w * 13); g.quadraticCurveTo(24, -5 + w * 5, 11, -7); g.fill(); g.beginPath(); g.moveTo(8, 17); g.quadraticCurveTo(17, 20, 18, 30 - w * 3); g.quadraticCurveTo(10, 28, 5, 22); g.fill(); }); blob(g, both([[0, -24], [10, -21], [16, -8], [14, 8], [6, 23], [0, 32]])); blob(g, both([[0, -38], [4.6, -35], [5.4, -27], [3.6, -20]])); },
    shark: (g, p, w) => { mirror(g, () => { g.beginPath(); g.moveTo(5, -14); g.quadraticCurveTo(15, -8, 23, 6); g.quadraticCurveTo(13, 0, 6, -2); g.fill(); g.beginPath(); g.moveTo(3, 12); g.lineTo(9, 21); g.lineTo(3, 18); g.fill(); }); blob(g, [[0, -40], [4.6, -34], [8, -20], [8, -6], [5, 10], [1.6 + w * 3, 24], [w * 6, 35], [-1.6 + w * 3, 24], [-5, 10], [-8, -6], [-8, -20], [-4.6, -34]]); g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); g.moveTo(w * 4, 28); g.quadraticCurveTo(w * 7, 36, w * 13, 44); g.stroke(); },
    // from the side, looking right
    gnu: (g, p, w) => hoofed(g, w, { slim: 1, neck: [[21, -15], [29, -14]], head: [[25, -20], [31, -20], [35, -12], [40, 2], [36, 6], [32, 3], [27, -7]], horns: "gnu", mane: 1, tail: 1, leg: 25 }),
    deer: (g, p, w) => hoofed(g, w, { hump: 0, neck: [[21, -12], [28, -25]], head: [[25, -31], [31, -30], [40, -23], [38, -19], [28, -22]], horns: "deer", leg: 24 }),
    caribou: (g, p, w) => hoofed(g, w, { hump: 2, neck: [[21, -12], [30, -21]], head: [[27, -26], [33, -24], [41, -17], [38, -13], [29, -17]], horns: "antlers", mane: .6, leg: 23 }),
  };
  function hoofed(g, w, o) {
    g.lineCap = "round"; g.lineJoin = "round";
    const leg = (x, y, a, bend) => { const k = [x + Math.sin(a) * o.leg * .5, y + Math.cos(a) * o.leg * .5], b = a + bend; g.lineWidth = 4.6; g.beginPath(); g.moveTo(x, y); g.lineTo(...k); g.stroke(); g.lineWidth = 2.9; g.beginPath(); g.moveTo(...k); g.lineTo(k[0] + Math.sin(b) * o.leg * .58, k[1] + Math.cos(b) * o.leg * .58); g.stroke(); };
    const s = w; leg(17, 6, .5 * s, -.35 - .3 * s); leg(14, 6, -.5 * s, -.35 + .3 * s); leg(-17, 5, -.45 * s, .3 - .35 * s); leg(-20, 5, .45 * s, .3 + .35 * s);
    g.save(); g.translate(0, -Math.abs(s) * 1.5);
    if (o.slim) blob(g, [[-26, -9], [-16, -11], [0, -14], [13, -20], [23, -19], [27, -9], [23, 2], [12, 8], [-6, 4], [-18, 3], [-25, 4], [-28, -2]]);   // high shoulders, narrow behind
    else blob(g, [[-26, -9], [-14, -13], [2, -13 - o.hump * .4], [16, -15 - o.hump], [25, -10], [24, 4], [12, 11], [-8, 9], [-23, 8], [-28, 0]]);
    const [a, b] = o.neck; g.lineWidth = 11; g.beginPath(); g.moveTo(a[0] - 3, a[1] + 8); g.lineTo(...b); g.stroke();
    g.beginPath(); o.head.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.lineWidth = 3; g.stroke(); g.fill();
    if (o.mane) { g.lineWidth = 3 * o.mane; g.beginPath(); g.moveTo(b[0] - 3, b[1] + 6); g.lineTo(b[0] - 5, b[1] + 6 + 13 * o.mane); g.moveTo(b[0] - 6, b[1] + 8); g.lineTo(b[0] - 9, b[1] + 7 + 13 * o.mane); g.stroke(); }
    const h = o.head[0];
    if (o.horns === "gnu") { g.lineWidth = 2.8; g.beginPath(); g.moveTo(h[0] + 2, h[1]); g.bezierCurveTo(h[0] - 9, h[1] + 3, h[0] - 11, h[1] - 7, h[0] - 3, h[1] - 11); g.moveTo(h[0] + 4, h[1]); g.bezierCurveTo(h[0] + 14, h[1] + 2, h[0] + 16, h[1] - 7, h[0] + 9, h[1] - 11); g.stroke(); }
    else if (o.horns === "deer") { g.lineWidth = 3.4; g.beginPath(); g.moveTo(h[0], h[1] + 2); g.lineTo(h[0] - 9, h[1] - 3); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(h[0] + 2, h[1]); g.quadraticCurveTo(h[0] - 5, h[1] - 8, h[0] - 1, h[1] - 16); g.moveTo(h[0] - 1, h[1] - 7); g.lineTo(h[0] + 7, h[1] - 14); g.stroke(); }
    else { g.lineWidth = 2.3; g.beginPath(); g.moveTo(h[0], h[1]); g.bezierCurveTo(h[0] - 14, h[1] - 3, h[0] - 14, h[1] - 14, h[0] - 3, h[1] - 19); g.moveTo(h[0] - 10, h[1] - 8); g.lineTo(h[0] - 15, h[1] - 16); g.moveTo(h[0] - 9, h[1] - 14); g.lineTo(h[0] - 5, h[1] - 12); g.moveTo(h[0] + 3, h[1]); g.quadraticCurveTo(h[0] + 6, h[1] - 7, h[0] + 11, h[1] - 8); g.stroke(); }
    if (o.tail) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(-26, -7); g.quadraticCurveTo(-33, 0, -31, 13); g.stroke(); }
    g.restore();
  }
  const SIDE = new Set(["gnu", "deer", "caribou"]), ROWS = [...new Set(KINDS.map(k => k.k))];
  function sheet() {
    const c = document.createElement("canvas"); c.width = CELL * STEPS; c.height = CELL * ROWS.length;
    const g = c.getContext("2d"); g.fillStyle = g.strokeStyle = "#fff";
    ROWS.forEach((k, r) => { for (let i = 0; i < STEPS; i++) { const a = i / STEPS * 2 * Math.PI; g.save(); g.beginPath(); g.rect(i * CELL, r * CELL, CELL, CELL); g.clip(); g.translate((i + .5) * CELL, (r + .5) * CELL); g.scale(.9, .9); FIGURES[k](g, .5 - .5 * Math.cos(a), Math.sin(a)); g.restore(); } });
    return c;
  }
  // the same figure for the legend
  const icons = new Map();
  function icon(k) {
    if (!icons.has(k.id)) {
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.translate(32, 32); if (!SIDE.has(k.k)) g.rotate(.6); g.scale(.62, .62); g.fillStyle = g.strokeStyle = k.c; FIGURES[k.k](g, .25, .5); icons.set(k.id, c.toDataURL());
    }
    return `<img src="${icons.get(k.id)}" alt="" width="26" height="26">`;
  }

  // ---- shaders ---------------------------------------------------------------------------------------------------------------------
  const FULL = `#version 300 es
  in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
  const GROUND = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uH, uC, uL; uniform float uSun, uFull;   // uSun: the latitude where the sun stands overhead
  out vec4 o;` + LIVING.GLSL + `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cubic(sampler2D t, vec2 uv, float lod) {
    vec2 s = vec2(textureSize(t, 0)) / exp2(lod), q = uv * s - .5, i = floor(q), f = q - i, a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, h0, lod).r + g1.x * textureLod(t, vec2(h1.x, h0.y), lod).r) + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), lod).r + g1.x * textureLod(t, h1, lod).r);
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); float lon, lat, z;
    vec2 m = px / uSize - vec2(.5, .42); vec3 night = mix(vec3(.020, .040, .070), vec3(.008, .016, .032), smoothstep(.0, .75, length(m)));
    if (!where(px, lon, lat, z)) {
      if (uKind == 2) {
        float r = length((px - uMid) / uScale), h = (r - 1.) * uScale / uDpr; vec2 c = floor(px / (3. * uDpr)), f = (fract(px / (3. * uDpr)) - .5) * 3.; float n = hash(c);
        night += vec3(.20, .52, .62) * (.50 * exp(-h / 5.) + .17 * exp(-h / 30.)) + vec3(.8, .9, 1.) * step(.9955, n) * smoothstep(1.1, .2, length(f)) * (.2 + .5 * hash(c + 7.)) * smoothstep(6., 40., h);
      }
      o = vec4(night, 1.); return;
    }
    vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    float across = uKind == 1 ? uScale / cos(lat) : uScale, per = 1. / (2. * PI * across), lod = max(0., log2(float(textureSize(uH, 0).x) * per));
    float land = cubic(uC, uv, max(0., log2(float(textureSize(uC, 0).x) * per))), aa = clamp(uFull * per * .7, .04, .45); land = smoothstep(.5 - aa, .5 + aa, land);
    float e = max(per * 1.6, 1.5 / float(textureSize(uH, 0).x)), sl = max(lod, 1.); vec2 d = vec2(e, e * 2.);
    float h = (cubic(uH, uv, lod) * 255. - 128.45) / 14.;
    // light from the top left; small steps count only in the mountains, or the plains would show the grid of the picture
    #define SLOPE(d, l) ((cubic(uH, uv - (d), l) - cubic(uH, uv + (d), l)) * 255. / 14.)
    float s = SLOPE(d, sl), wide = SLOPE(d * 3.5, max(lod, 2.6)) / 2.2; s = mix(wide, s, smoothstep(.10, .45, abs(wide)));
    vec3 life = textureLod(uL, uv, max(0., log2(float(textureSize(uL, 0).x) * per))).rgb;
    float deep = clamp(-h / 7., 0., 1.);
    vec3 sea = mix(vec3(.050, .165, .215), vec3(.014, .046, .086), pow(deep, .62)); sea *= 1. - clamp(s * .55, -.42, .42);
    float grey = dot(life, vec3(.3, .59, .11)); vec3 ground = mix(vec3(grey), life, .82) * vec3(.205, .240, .265) + vec3(.016, .026, .036); ground *= 1. - clamp(s * .75, -.55, .5);
    vec3 col = mix(sea, ground, land);
    // how long the day is here at this time of the year, 0 polar night to 1 midnight sun: the animals follow the light
    float t = clamp(-tan(clamp(lat, -1.5, 1.5)) * tan(uSun), -1., 1.), day = acos(t) / PI;
    col *= mix(.42, 1.42, smoothstep(.0, 1., day));
    col += vec3(.95, .62, .25) * .040 * exp(-pow((lat - uSun) / .13, 2.));
    if (uKind == 2) { col *= mix(.45, 1., smoothstep(0., .6, z)); col += vec3(.16, .42, .52) * pow(1. - z, 3.) * .55; }
    else if (uKind == 0) col = mix(night, col, smoothstep(PI, PI - .02, abs(lon)));
    col += (hash(px) - .5) / 200.;   // no steps in the dark colours
    o = vec4(col, 1.);
  }`;
  const COPY = `#version 300 es
  precision highp float; uniform sampler2D uT; out vec4 o; void main() { o = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }`;
  // [lon, lat] in radians -> canvas pixels and how far in front (globe); the same formulas as d3
  const FORWARD = `
  uniform vec2 uSize, uMid, uTurn; uniform float uScale, uDx, uDpr; uniform int uKind;
  vec3 spot(vec2 g) {
    if (uKind == 2) { float l = g.x - uTurn.x, c = cos(g.y), s = sin(g.y), sp = sin(uTurn.y), cp = cos(uTurn.y); return vec3(uMid + uScale * vec2(c * sin(l), -(cp * s - sp * c * cos(l))), sp * s + cp * c * cos(l)); }
    if (uKind == 1) return vec3(uMid + uScale * vec2(g.x, -log(tan(.785398163 + clamp(g.y, -1.48, 1.48) / 2.))) + vec2(uDx, 0.), 1.);
    float l = asin(.8660254038 * sin(g.y)), l2 = l * l, l6 = l2 * l2 * l2;
    return vec3(uMid + uScale * vec2(g.x * cos(l) / (.8660254038 * (1.340264 - .243318 * l2 + l6 * (.006251 + .034164 * l2))), -l * (1.340264 - .081106 * l2 + l6 * (.000893 + .003796 * l2))) + vec2(uDx, 0.), 1.);
  }`;
  const WAY_V = `#version 300 es
  precision highp float; precision highp int;
  in vec2 a; in vec4 s; in vec4 q;   // a: corner; s: from, to; q: day at both ends, kind, strength
  uniform float uWide; uniform vec3 uCol[24]; uniform float uOn[24], uTail[24];
  out float vD, vT, vZ, vA, vTail; flat out vec3 vC;` + FORWARD + `
  void main() {
    vec3 A = spot(s.xy), B = spot(s.zw); vec2 d = B.xy - A.xy; float n = length(d); d = n > .001 ? d / n : vec2(1., 0.);
    int k = int(q.z + .5); vC = uCol[k]; vA = uOn[k] * q.w; vTail = uTail[k];
    vec2 p = mix(A.xy, B.xy, a.x) + vec2(-d.y, d.x) * a.y * uWide;
    vD = a.y * uWide / uDpr; vT = mix(q.x, q.y, a.x); vZ = mix(A.z, B.z, a.x);
    if (min(A.z, B.z) < -.05 || vA <= 0. || (uKind != 2 && n > uSize.x * .5)) { gl_Position = vec4(2., 2., 0., 1.); return; }
    gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.);
  }`;
  const WAY_F = `#version 300 es
  precision highp float;
  in float vD, vT, vZ, vA, vTail; flat in vec3 vC; uniform float uDay, uGrow, uLine; out vec4 o;
  void main() {
    float x = mod(uDay - vT, 365.), e = exp(-x / vTail) * smoothstep(365., 350., x), d = abs(vD);
    float core = exp(-d * d / (.55 * uGrow * uGrow)), halo = exp(-d / (1.9 * uGrow));
    float l = core * (uLine + .85 * e) + halo * (uLine * .16 + .34 * e);
    vec3 c = mix(vC, vec3(1.), .62 * pow(e, 5.) * core);
    o = vec4(c * min(1., l) * vA * smoothstep(0., .22, vZ), 1.);
  }`;
  const FIG_V = `#version 300 es
  precision highp float; in vec2 a; in vec4 s, q; uniform vec2 uSize; uniform float uRows; out vec2 vUv, vP; flat out vec2 vK; flat out vec4 vC;   // s: x, y, size, angle; q: row and step, colour, strength
  uniform vec3 uCol[24];
  void main() {
    vec2 p = vec2(a.x * 2. - 1., a.y); vP = p; float side = q.w; vec2 u = p; if (side < 0.) u.x = -u.x;
    vUv = vec2((mod(q.x, 8.) + u.x * .5 + .5) / 8., (floor(q.x / 8.) + u.y * .5 + .5) / uRows);
    vC = vec4(uCol[int(q.y + .5)], q.z); vK = vec2(s.z, 0.);
    float c = cos(s.w), n = sin(s.w); vec2 r = vec2(p.x * c - p.y * n, p.x * n + p.y * c) * s.z + s.xy;
    gl_Position = vec4(r.x / uSize.x * 2. - 1., 1. - r.y / uSize.y * 2., 0., 1.);
  }`;
  const FIG_F = `#version 300 es
  precision highp float; in vec2 vUv, vP; flat in vec2 vK; flat in vec4 vC; uniform sampler2D uT; uniform float uGlow; out vec4 o;
  void main() {
    if (uGlow > .5) { float r = length(vP); o = vec4(vC.rgb * vC.a * (.42 * exp(-r * r * 9.) + .16 * exp(-r * 4.)) * smoothstep(1., .7, r), 1.); return; }
    float a = texture(uT, vUv).a, sh = textureLod(uT, vUv, 3.2).a;   // the figure and a soft dark edge around it
    float k = max(a, sh * .55) * vC.a; o = vec4(mix(vC.rgb, vec3(1.), .55) * a * vC.a, k);
  }`;

  // ---- the data ----------------------------------------------------------------------------------------------------------------------
  // tracks.json: { kinds: { id: [[first day of the year, days per step, [from, to, ...], lon, lat, dlon, dlat, ...]] }: hundredths of a degree;
  // from/to: steps without a position of the tag nearby, bridged in a straight line and drawn fainter } }
  let animals = null, seg = null, nSeg = 0, loading = null;
  const load = () => (loading ||= Promise.all([d3.json("data/migrations/tracks.json"), ...[APP.phone ? "land/height4k" : "land/height8k", APP.phone ? "land/coast4k" : "land/coast8k", "land/life"].map(f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `data/${f}.webp`; }))])
    .then(([d, ...pics]) => { read(d); return pics; }).catch(e => { loading = null; throw e; }));
  function read(d) {
    animals = []; const out = [];
    for (const k of KINDS) for (const r of d.kinds[k.id] || []) {
      const n = (r.length - 3) / 2, L = new Float32Array(n), B = new Float32Array(n); let x = 0, y = 0, far = 0;
      for (let i = 0; i < n; i++) { x += r[3 + i * 2]; y += r[4 + i * 2]; L[i] = x / 100; B[i] = y / 100; if (i) far += d3.geoDistance([L[i - 1], B[i - 1]], [L[i], B[i]]) * 6371; }
      const a = { k, s: r[0], step: r[1], n, L, B, len: (n - 1) * r[1], km: far, ang: null, seed: animals.length * .618 % 1, x: 0, y: 0, on: false };
      animals.push(a);
      for (let i = 1; i < n; i++) {
        let x0 = L[i - 1], x1 = L[i], y0 = B[i - 1], y1 = B[i], t0 = a.s + (i - 1) * a.step, t1 = t0 + a.step;
        let r2 = 1; for (let j = 0; j < r[2].length; j += 2) if (i >= r[2][j] && i <= r[2][j + 1]) r2 = .38;
        const w = Math.round((x0 + x1) / 720) * 360; x0 -= w; x1 -= w;
        const put = (p, q, r, s, t, u) => out.push(p * RAD, q * RAD, r * RAD, s * RAD, t, u, k.i, r2);
        const edge = Math.max(x0, x1) > 180 ? 180 : Math.min(x0, x1) < -180 ? -180 : 0;
        if (edge && x0 !== x1) {   // across the date line: two pieces, one at either end of the flat map
          const f = (edge - x0) / (x1 - x0), ym = y0 + (y1 - y0) * f, tm = t0 + (t1 - t0) * f, first = Math.abs(x0) <= 180 ? 0 : -2 * edge, second = Math.abs(x1) <= 180 ? 0 : -2 * edge;
          put(x0 + first, y0, edge + first, ym, t0, tm); put(edge + second, ym, x1 + second, y1, tm, t1);
        } else put(x0, y0, x1, y1, t0, t1);
      }
    }
    seg = new Float32Array(out); nSeg = out.length / 8;
    for (const k of KINDS) { k.list = animals.filter(a => a.k === k); k.lead = null; }
  }
  // where an animal is on a day of the year; null while it carried no tag
  function where(a, day, ahead = 0) {
    const x = ((day - a.s) % YEAR + YEAR) % YEAR; if (x > a.len) return null;
    const i = Math.max(0, Math.min(a.n - 1.001, (x + ahead) / a.step)), j = Math.floor(i), f = i - j;
    return [a.L[j] + (a.L[j + 1] - a.L[j]) * f, a.B[j] + (a.B[j + 1] - a.B[j]) * f];
  }

  // ---- the graphics chip -----------------------------------------------------------------------------------------------------------------
  let gl = null, P = null, buf = null, back = null, groundKey = "", dpr = 1;
  const MAX = 700, inst = new Float32Array(MAX * 3 * 8);
  function setup(pics) {
    gl = L.cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl) return false;
    P = { ground: LIVING.program(gl, FULL, GROUND), copy: LIVING.program(gl, FULL, COPY), way: LIVING.program(gl, WAY_V, WAY_F), fig: LIVING.program(gl, FIG_V, FIG_F) };
    if (Object.values(P).some(p => !p)) { gl = null; return false; }
    const vbo = (d, u) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, u); return b; };
    const full = vbo(new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW), quad = vbo(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = (p, corner, data) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      const at = gl.getAttribLocation(p.p, "a"); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      if (data) { gl.bindBuffer(gl.ARRAY_BUFFER, data); ["s", "q"].forEach((n, i) => { const l = gl.getAttribLocation(p.p, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(l, 1); }); }
      gl.bindVertexArray(null); return v;
    };
    buf = vbo(inst.byteLength, gl.DYNAMIC_DRAW);
    P.ground.v = vao(P.ground, full); P.copy.v = vao(P.copy, full); P.way.v = vao(P.way, quad, vbo(seg, gl.STATIC_DRAW)); P.fig.v = vao(P.fig, quad, buf);
    const tex = (unit, src, mip) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (src.width > max) { const c = document.createElement("canvas"); c.width = max; c.height = max / 2; c.getContext("2d").drawImage(src, 0, 0, max, max / 2); src = c; }
      const one = mip === "r"; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, one ? gl.R8 : gl.RGBA8, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, one || mip === "wrap" ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    tex(0, pics[0], "r"); tex(1, pics[1], "r"); tex(2, pics[2], "wrap"); tex(3, sheet(), "sheet");
    back = { t: gl.createTexture(), f: gl.createFramebuffer(), w: 0, h: 0 }; groundKey = "";
    gl.useProgram(P.ground.p); gl.uniform1i(P.ground.U.uH, 0); gl.uniform1i(P.ground.U.uC, 1); gl.uniform1i(P.ground.U.uL, 2); gl.uniform1f(P.ground.U.uFull, pics[1].width);
    gl.useProgram(P.copy.p); gl.uniform1i(P.copy.U.uT, 4);
    gl.useProgram(P.fig.p); gl.uniform1i(P.fig.U.uT, 3); gl.uniform1f(P.fig.U.uRows, ROWS.length);
    const col = new Float32Array(72); KINDS.forEach(k => col.set(k.rgb, k.i * 3));
    for (const p of [P.way, P.fig]) { gl.useProgram(p.p); gl.uniform3fv(p.U["uCol[0]"], col); }
    gl.useProgram(P.way.p); const tail = new Float32Array(24); KINDS.forEach(k => { tail[k.i] = k.tail; }); gl.uniform1fv(P.way.U["uTail[0]"], tail);
    return true;
  }
  // the ground changes only when the map moves or the days have become longer or shorter: it is kept as a picture in between
  function ground(v) {
    const sun = 23.44 * Math.sin(2 * Math.PI * (Math.round(day / 2) * 2 - 80) / YEAR), key = [v.w, v.h, v.kind, v.x, v.y, v.scale, v.lon, v.lat, sun].join();
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, back.t);
    if (key !== groundKey) {
      if (back.w !== v.w || back.h !== v.h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, v.w, v.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); back.w = v.w; back.h = v.h; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, back.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, back.t, 0);
      gl.useProgram(P.ground.p); gl.bindVertexArray(P.ground.v); LIVING.place(gl, P.ground.U, v); gl.uniform1f(P.ground.U.uSun, sun * RAD); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); groundKey = key;
    }
    gl.useProgram(P.copy.p); gl.bindVertexArray(P.copy.v); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- one picture -----------------------------------------------------------------------------------------------------------------------
  let day = 15, playing = false, pick = null, beat = 0;
  const SPEED = 365 / 34000;   // one year in 34 seconds
  const glow = new Float32Array(24).fill(1);   // how bright every kind is: fades when one is picked
  function draw(v, dt) {
    if (!gl || !animals) return;
    if (playing) { day = (day + dt * SPEED * (pick?.slow || 1)) % YEAR; bar.set(Math.floor(day)); }
    beat += dt; dpr = v.dpr;
    let moving = false;
    for (const k of KINDS) { const to = !pick || pick === k ? 1 : pick.g === "land" ? 0 : .06; if (Math.abs(glow[k.i] - to) > .004) { glow[k.i] += (to - glow[k.i]) * (dt ? Math.min(1, dt / 160) : 1); moving = true; } }
    gl.viewport(0, 0, v.w, v.h); gl.disable(gl.BLEND); ground(v);
    // the ways
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);   // light on light never burns out
    const z = Math.max(0, Math.log2(v.zoom)), U = P.way.U, small = v.W < 760;
    gl.useProgram(P.way.p); gl.bindVertexArray(P.way.v);
    gl.uniform2f(U.uSize, v.w, v.h); gl.uniform2f(U.uMid, v.x, v.y); gl.uniform2f(U.uTurn, v.lon * RAD, v.lat * RAD); gl.uniform1f(U.uScale, v.scale); gl.uniform1i(U.uKind, v.kind); gl.uniform1f(U.uDpr, dpr);
    const grow = (small ? .85 : 1) + z * .22; gl.uniform1f(U.uGrow, grow); gl.uniform1f(U.uWide, 9 * grow * dpr); gl.uniform1f(U.uDay, day); gl.uniform1f(U.uLine, .15 + z * .03 + (pick ? .1 : 0)); gl.uniform1fv(U["uOn[0]"], glow);
    const copies = v.copies;
    for (const x of copies) { gl.uniform1f(U.uDx, x); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSeg); }
    // the animals
    let n = 0; const drawn = [], size = (small ? 8.6 : 10.5) * (1 + z * .3) * dpr;
    for (const a of animals) {
      const p = where(a, day); a.on = false; if (!p) { a.ang = null; continue; }
      const q = v.at(p); if (!q) continue;
      // the way it is heading, from a day before to a day after; an animal that stays put keeps looking where it looked
      const b = where(a, day, -1.2), c = where(a, day, 1.2), B = b && v.at(b), C = c && v.at(c);
      if (B && C) {
        let dx = C[0] - B[0], dy = C[1] - B[1]; if (v.worldW) dx -= Math.round(dx / v.worldW) * v.worldW;
        if (Math.hypot(dx, dy) > 1.5 * dpr || a.ang == null) { const to = Math.atan2(dx, -dy); a.ang = a.ang == null || !dt ? to : a.ang + (((to - a.ang) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.min(1, dt / 220); }
      }
      const x = ((day - a.s) % YEAR + YEAR) % YEAR, whole = a.len > 350 ? 1 : Math.min(1, x / 4, (a.len - x) / 4), k = a.k, rim = v.globe ? Math.min(1, Math.max(0, (1.5 - d3.geoDistance(p, [v.lon, v.lat])) * 5)) : 1, alpha = Math.max(0, whole) * glow[k.i] * rim;
      a.x = q[0]; a.y = q[1]; a.on = alpha > .3; a.shown = false;
      if (alpha < .02) { a.vis = 0; continue; }
      const side = SIDE.has(k.k);
      // where many of a kind sit in one spot only a few are drawn, or it would be one big blot
      const room = size * k.s * (side ? 1.7 : 1.25), full = !v.copies.length || drawn.some(b => b.k === k && Math.hypot(b.x0 - q[0], b.y - q[1]) < (b === a ? 0 : a.vis > .5 ? room * .8 : room));
      a.vis = a.vis == null || !dt ? +!full : Math.max(0, Math.min(1, a.vis + (full ? -dt : dt) / 260)); a.x0 = q[0]; if (!full) drawn.push(a);
      const step = Math.floor(((calm ? .2 : beat / (k.beat || 900)) + a.seed) % 1 * STEPS), ang = a.ang || 0;
      if (side && Math.abs(Math.sin(ang)) > .15) a.left = Math.sin(ang) < 0;
      for (const cx of copies) {
        const sx = q[0] + cx; if (sx < -60 || sx > v.w + 60 || q[1] < -60 || q[1] > v.h + 60 || n >= MAX) continue;
        if (!a.shown) { a.x = sx; a.shown = true; }
        inst.set([sx, q[1], size * k.s, side ? 0 : ang, ROWS.indexOf(k.k) * STEPS + step, k.i, alpha * a.vis, side && a.left ? -1 : 1], n++ * 8);
      }
    }
    if (n) {
      gl.useProgram(P.fig.p); gl.bindVertexArray(P.fig.v); gl.uniform2f(P.fig.U.uSize, v.w, v.h);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * 8);
      gl.uniform1f(P.fig.U.uGlow, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(P.fig.U.uGlow, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    names(v);
    if (moving && !L.running) L.frame(16);
  }

  // ---- one name per kind, next to one of its animals ------------------------------------------------------------------------------------------
  const tags = document.createElement("div"); tags.id = "mig-names"; tags.hidden = true; tags.setAttribute("aria-hidden", "true");
  let boxes = [], boxesAt = 0, marks = [], spotsOf = null;
  function names(v) {
    if (performance.now() - boxesAt > 600) { boxesAt = performance.now(); const b = L.cv.getBoundingClientRect(); boxes = [bar, note, document.getElementById("legend"), document.getElementById("card")].filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - b.left, r.top - b.top, r.width, r.height]); }
    const taken = [], small = v.W < 760, top = small ? 74 : 64;
    if (spotsOf !== pick) { spotsOf = pick; for (const e of tags.querySelectorAll("i")) e.remove(); marks = pick ? (PLACES[pick.id] || []).map(([n, x, y]) => { const el = document.createElement("i"); el.textContent = n; tags.append(el); return { el, at: [x, y] }; }) : []; }
    for (const m of marks) {
      const q = v.at(m.at), x = q && q[0] / dpr, y = q && q[1] / dpr, see = q && x > 4 && x < v.W - 60 && y > top && y < v.H - 20 && !boxes.some(t => x < t[0] + t[2] + 6 && x + 80 > t[0] && y < t[1] + t[3] + 8 && y + 8 > t[1]);
      m.el.style.opacity = see ? 1 : 0; if (see) { m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; taken.push([x - 4, y - 8, m.w ||= m.el.offsetWidth + 8]); }
    }
    for (const k of KINDS) {
      const el = k.tag, off = () => { if (el.style.opacity !== "0") el.style.opacity = 0; };
      if (pick && pick !== k) { k.lead = null; off(); continue; }
      const ok = a => a && a.on && a.shown && a.x > 30 * dpr && a.x < v.w - 30 * dpr && a.y > top * dpr && a.y < v.h - (small ? 150 : 40) * dpr;
      const now = performance.now();
      if (!ok(k.lead) || now - (k.since || 0) > 9000 && !k.free) { const l = k.list?.filter(ok) || []; k.lead = l.length ? l.reduce((a, b) => (b.len > a.len ? b : a)) : null; k.since = now; }
      if (!k.lead) { off(); continue; }
      const w = (k.w ||= el.offsetWidth || k.n.length * 6.6), r = (small ? 9 : 11) * k.s + 5, x = k.lead.x / dpr, y = k.lead.y / dpr;
      const spots = [[x - w / 2, y + r], [x - w / 2, y - r - 15], [x + r + 3, y - 8], [x - r - 3 - w, y - 8]];
      const s = [spots[k.spot || 0], ...spots].find(([a, b]) => a > 4 && a + w < v.W - 4 && !boxes.some(t => a < t[0] + t[2] + 4 && a + w + 4 > t[0] && b < t[1] + t[3] + 2 && b + 17 > t[1]) && !taken.some(t => a < t[0] + t[2] + 6 && a + w + 6 > t[0] && b < t[1] + 17 && b + 17 > t[1]));
      if (!s) { off(); k.free = false; continue; }
      k.spot = spots.indexOf(s); k.free = true; taken.push([s[0], s[1], w]);
      el.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px)`; if (el.style.opacity !== "1") el.style.opacity = 1;
    }
  }

  // ---- picking one kind: the others step back, the map flies there, and a note tells its story ----------------------------------------------------
  const note = document.createElement("section"); note.id = "mig-note"; note.hidden = true; note.setAttribute("aria-live", "polite");
  function choose(k, fly = true) {
    if (k === pick) k = null;
    pick = k; note.hidden = !k; document.body.classList.toggle("mig-open", !!k);
    if (k) {
      if (APP.state.selected || APP.state.part) APP.select(null);
      APP.stopSpin?.();
      note.innerHTML = `<button type="button" class="card-close" data-mig="" aria-label="Show all animals">×</button><header>${icon(k)}<div><h2>${esc(k.n)}</h2>${k.d ? `<p>${esc(k.d)}</p>` : ""}</div></header><p>${esc(k.t)}</p><p class="mig-count">${k.list?.length || 0} tracked animals${k.who ? ` · ${esc(k.who)}` : ""}</p>${SHARE.button(SURPRISE.titleOf(k.id))}`;
      if (fly && k.at) APP.flyTo(k.at, k.zoom || 1, { max: 22 });
      if (matchMedia("(max-width: 760px)").matches) window.PANEL?.set(false);
    }
    APP.legend(); L.frame(16); if (!L.running) { L.run(true); setTimeout(() => { if (!playing && calm) L.run(false); }, 900); }
  }
  // the animal or way under the pointer
  function under(e, ways) {
    if (!L.on || !animals) return null;
    const b = L.cv.getBoundingClientRect(), x = (e.clientX - b.left) * dpr, y = (e.clientY - b.top) * dpr, touch = matchMedia("(pointer: coarse)").matches, lim = (touch ? 22 : 15) * dpr;
    let best = null, bd = lim;
    for (const a of animals) if (a.on && a.shown && (!pick || a.k === pick)) { const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = a; } }
    if (best || !ways) return best;
    const v = LIVING.view(L.cv); bd = (touch ? 11 : 7) * dpr;
    for (const a of animals) if (!pick || a.k === pick) for (let i = 0; i < a.n; i += 2) {
      const q = v.at([a.L[i], a.B[i]]); if (!q) continue; let dx = q[0] - x; if (v.worldW) dx -= Math.round(dx / v.worldW) * v.worldW;
      const d = Math.hypot(dx, q[1] - y); if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  // ---- the parts of the page ---------------------------------------------------------------------------------------------------------------------
  const bar = LIVING.slider({ min: 0, max: 364, value: Math.floor(day), label: "Day of the year", play: "Play through the year", text: dateOf, ends: ["Jan", "Dec"], cls: "mig-bar",
    input: v => { play(false); day = v; L.frame(); }, toggle: () => play(!playing) });
  function play(yes) { playing = yes; bar.playing(yes); }
  const L = LIVING.layer({
    id: "migrations", dark: true, under: true, bar, draw,
    show() {
      tags.hidden = false; if (!calm) play(true);
      load().then(p => { if (!L.on) return; if (!gl && !setup(p)) { window.V10?.toast("This browser cannot show the moving animals."); return; } APP.legend(); L.frame(); L.run(true); })
        .catch(e => { console.warn(e); if (L.on) window.V10?.toast("The animals could not be loaded. Check your connection."); });
    },
    hide() { play(false); tags.hidden = true; if (pick) { pick = null; note.hidden = true; document.body.classList.remove("mig-open"); } glow.fill(1); },
    away() { tags.hidden = true; }, back() { tags.hidden = false; groundKey = ""; },
    tap(p, ev) { const a = under(ev, true); if (!a) return false; if (a.k !== pick) choose(a.k, false); return true; },
  });
  L.cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; });
  L.cv.addEventListener("webglcontextrestored", () => load().then(p => { if (setup(p)) L.frame(); }));
  L.cv.after(tags); document.querySelector(".map-wrap").append(note);
  for (const k of KINDS) { k.tag = document.createElement("b"); k.tag.textContent = k.n; k.tag.style.color = k.c; k.tag.style.opacity = 0; tags.append(k.tag); }
  document.addEventListener("click", e => { const b = e.target.closest?.("[data-mig]"); if (!b) return; choose(byId.get(b.dataset.mig) || null); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && pick) choose(null); });
  let pointer = null; document.getElementById("map").addEventListener("mousemove", e => { pointer = e; if (L.on) e.currentTarget.classList.toggle("on-mark", !!under(e)); }, true);

  MODES.push({
    id: "migrations", noRows: true, quiet: true, noNames: true, anywhere: true, label: "Migrations", title: "Animals on their way through the year",
    legend: [{ key: "l", label: "Land", color: "#24313a" }], classify: c => (c ? "l" : null), value: c => c.subregion || c.region || null,
    keyRows: KINDS.map((k, i) => ({ key: k.id, label: k.short || k.n, color: k.c, n: { humpback: 50, stork: 49, gnu: 48, tern: 47 }[k.id] || 30 - i })),
    get header() { return `<div class="mig-key">${GROUPS.map(([g, t]) => { const l = KINDS.filter(k => k.g === g); return l.length ? `<h3>${t}</h3><div>${l.map(k => `<button type="button" data-mig="${k.id}" aria-pressed="${pick === k}">${icon(k)}<span>${esc(k.short || k.n)}</span></button>`).join("")}</div>` : ""; }).join("")}</div>`; },
    hover(ll, c) { const a = pointer && under(pointer); return a ? `<strong>${esc(a.k.n)}</strong><br><span class="tt-value">${a.k.d ? esc(a.k.d) : "Tap for its story"}</span>` : null; },
    note: "Every line is the real way of one animal that carried a small tag, and every figure is that animal on this day of the year. The tags were worn in different years since 1991. They are laid over one another, so the map shows one typical year and not a single one. The figures are far bigger than the animals, and where many sit together only some are drawn. A very faint piece of line means the tag was silent for more than three days, so the way in between is a guess. The terns and petrels carried tags that only measure daylight. Their places can be off by 200 km. The brighter the ground, the longer the day there. These are the animals with open data, not all that travel: many famous journeys are missing.",
  });
  if (window.MAP_INFO) MAP_INFO.migrations = { what: "The ways of tracked animals through the year, 18 kinds.",
    src: "Movebank Data Repository: storks (Berthold et al. 2022), ospreys (Martell & Douglas 2019), cuckoos (Thorup et al. 2020), turkey vultures (Bildstein et al. 2016), curlews (Lilleyman et al. 2021), petrels (Clay & Brooke 2024), loggerheads (Okuyama et al. 2022), eastern Australian humpbacks (Andrews-Goff et al. 2023), wildebeest (Stabach et al. 2020), caribou (Seip & Price 2019), mule deer (Wilde et al. 2026), all CC0; cranes (Ilyashenko et al. 2024, CC BY 4.0, shortened and smoothed). Arctic terns: Alerstam et al. 2019, Dryad (CC0). Godwits and sandpipers: US Geological Survey, Alaska Science Center (public domain). Elephant seals, albatrosses and other humpbacks: Retrospective Analysis of Antarctic Tracking Data, Ropert-Coudert et al. 2020, SCAR (CC BY 4.0, shortened and smoothed). Leatherbacks: Luschi et al. 2006, OBIS-SEAMAP (CC BY 4.0, shortened and smoothed). Heights and depths: NOAA ETOPO1",
    url: "https://datarepository.movebank.org/", ed: "Tags worn since 1991, one year per animal", taken: "2026-12-27" };
  if (window.V10?.ALIAS) for (const w of ["animals", "animal", "migration", "migrations", "whales", "whale", "birds", "wildebeest", "storks", "turtles", "wildlife"]) V10.ALIAS[w] = "migrations";

  return { choose: id => choose(byId.get(id) || null), KINDS, get day() { return day; }, set day(v) { day = v; bar.set(Math.floor(v)); L.frame(); }, play, get animals() { return animals; }, layer: L };
})();
