/* Offline support. Network first, the saved copy when offline or slow.
   Nothing here names the folder it is in: the newest version lives at /explore/ and moves to its own address (/v0.16/ ...)
   when a newer one takes its place (release.py). Every folder has its own saved copy, named after the folder.
   VERSION: raise it with every release, so visitors get the new files. */
const VERSION = "0.22.2";
const BASE = new URL("./", location).pathname, NAME = BASE.split("/").at(-2);
const CACHE = `${NAME}-v${VERSION}`;
// what may be deleted: this folder's older copies, and at /explore/ also those of versions up to 0.16.8 and of the first app there
const OLD = k => k !== CACHE && (k.startsWith(NAME + "-") || NAME === "explore" && /^(atlas|next)-|^(worldmap|explore2)-v[12]$/.test(k));
const CORE = [
  "./", "explore.css", "manifest.webmanifest", "icon.svg",
  "css/tokens.css", "css/app.css", "css/dark.css", "css/v09.css", "css/v10.css", "css/v12.css", "css/v13.css", "css/v14.css", "css/history.css", "css/v15.css", "css/landscape.css", "css/eggs.css", "css/living.css", "css/earth.css", "css/wind.css", "css/quakes.css", "css/storms.css", "css/drift.css", "css/migrations.css", "css/shelf.css",
  "vendor/d3.min.js", "vendor/topojson-client.min.js", "vendor/topojson-simplify.min.js",
  "js/back.js", "js/handy.js", "js/modes.js", "js/card.js", "js/factpages.js", "js/share.js", "js/profile.js", "js/x2.js", "js/flags.js", "js/v07maps.js", "js/v09.js", "js/v10.js", "js/v11.js", "js/climate.js", "js/history-content.js", "js/history-draw.js", "js/history.js", "js/mapinfo.js", "js/facts.js", "js/sunclock.js", "js/english.js", "js/season.js", "js/years.js", "js/regions.js", "js/names.js", "js/night.js", "js/nightsights.js", "js/surprise.js", "js/living.js", "js/earth.js", "js/wind.js", "js/quakes.js", "js/storms.js", "js/drift.js", "js/migrations.js", "js/terrain.js", "js/landglyphs.js", "js/landscape.js", "js/list.js", "js/glance.js", "js/explore.js", "js/compare.js", "js/quiz.js", "js/search.js", "js/moai.js", "js/moon.js", "js/nullisland.js", "js/app.js", "js/sheet.js", "js/theme.js", "js/people.js", "js/territories.js", "js/explorers.js", "js/sport.js", "js/families.js", "js/settings.js", "js/truesize.js", "js/panel.js", "js/shelf.js", "js/touch.js", "js/cardmap.js", "js/stats.js",
  "data/world.topo.json", "data/extra.json", "data/fx.json", "data/risk.json", "data/advice-de.json", "data/climate2.json", "data/regions.json", "data/regions.topo.json", "data/politics.json", "data/tz.json", "data/v07.json", "data/v09.json", "data/tz.topo.json", "data/physical.topo.json", "data/landscape.json", "data/places.json", "data/people.json", "data/facts.json", "data/sunclock.json", "data/breakaway.json", "data/regions-data.json", "data/regions-visited.topo.json", "data/shelf.json", "data/shelf.webp",
  "data/core/entities.json", "data/core/countries.json",
  "data/core/visa-all.json", "data/core/demonyms.json", "data/core/wonders.json", "data/core/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(OLD).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;
  // v0.10: network first (fixes showed only on the second visit before), cache when offline or slow
  const key = url.pathname === BASE + "index.html" ? BASE : url.pathname;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    const slow = new Promise(r => setTimeout(r, 3000));
    try {
      const res = await Promise.race([net, slow.then(() => null)]);
      if (res) return res;
    } catch { /* offline: fall through to the cache */ }
    const hit = await cache.match(key);
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
