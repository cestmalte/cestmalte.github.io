/* Offline support for /v0.16. Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit.
   v0.10: everything the app needs lives under /v0.16/ (no more /map/), and older atlas-*
   caches from earlier versions are deleted so they don't pile up on visitors' phones. */
// v0.16 lives next to v0.15 (/explore/). v0.15 deletes every other "atlas-" and "next-" cache and this one must not delete
// v0.15's, so it has a prefix of its own. When /explore/ switches to this version: "atlas-v0.16.x" here, and delete old
// "atlas-", "next-" and "trial-" caches below.
const CACHE = "trial-v0.16.0";
const CORE = [
  "/v0.16/", "/v0.16/explore.css", "/v0.16/manifest.webmanifest", "/v0.16/icon.svg",
  "/v0.16/css/tokens.css", "/v0.16/css/app.css", "/v0.16/css/dark.css", "/v0.16/css/v09.css", "/v0.16/css/v10.css", "/v0.16/css/v12.css", "/v0.16/css/v13.css", "/v0.16/css/v14.css", "/v0.16/css/history.css", "/v0.16/css/v15.css", "/v0.16/css/landscape.css", "/v0.16/css/eggs.css",
  "/v0.16/vendor/d3.min.js", "/v0.16/vendor/topojson-client.min.js", "/v0.16/vendor/topojson-simplify.min.js",
  "/v0.16/js/modes.js", "/v0.16/js/card.js", "/v0.16/js/profile.js", "/v0.16/js/x2.js", "/v0.16/js/flags.js", "/v0.16/js/v07maps.js", "/v0.16/js/v09.js", "/v0.16/js/v10.js", "/v0.16/js/v11.js", "/v0.16/js/climate.js", "/v0.16/js/history-content.js", "/v0.16/js/history-empires.js", "/v0.16/js/history-draw.js", "/v0.16/js/history.js", "/v0.16/js/mapinfo.js", "/v0.16/js/season.js", "/v0.16/js/years.js", "/v0.16/js/regions.js", "/v0.16/js/names.js", "/v0.16/js/night.js", "/v0.16/js/terrain.js", "/v0.16/js/landglyphs.js", "/v0.16/js/landscape.js", "/v0.16/js/list.js", "/v0.16/js/glance.js", "/v0.16/js/explore.js", "/v0.16/js/compare.js", "/v0.16/js/quiz.js", "/v0.16/js/search.js", "/v0.16/js/moai.js", "/v0.16/js/moon.js", "/v0.16/js/nullisland.js", "/v0.16/js/app.js", "/v0.16/js/sheet.js", "/v0.16/js/theme.js", "/v0.16/js/people.js", "/v0.16/js/territories.js", "/v0.16/js/explorers.js", "/v0.16/js/sport.js", "/v0.16/js/families.js", "/v0.16/js/settings.js", "/v0.16/js/truesize.js", "/v0.16/js/panel.js", "/v0.16/js/touch.js",
  "/v0.16/data/world.topo.json", "/v0.16/data/extra.json", "/v0.16/data/fx.json", "/v0.16/data/risk.json", "/v0.16/data/advice-de.json", "/v0.16/data/climate2.json", "/v0.16/data/regions.json", "/v0.16/data/regions.topo.json", "/v0.16/data/politics.json", "/v0.16/data/tz.json", "/v0.16/data/v07.json", "/v0.16/data/v09.json", "/v0.16/data/tz.topo.json", "/v0.16/data/physical.topo.json", "/v0.16/data/landscape.json", "/v0.16/data/places.json", "/v0.16/data/people.json", "/v0.16/data/breakaway.json", "/v0.16/data/regions-data.json", "/v0.16/data/regions-visited.topo.json",
  "/v0.16/data/core/entities.json", "/v0.16/data/core/countries.json",
  "/v0.16/data/core/visa-all.json", "/v0.16/data/core/demonyms.json", "/v0.16/data/core/wonders.json", "/v0.16/data/core/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith("trial-")).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/v0.16/")) return;
  // v0.10: network first (fixes showed only on the second visit before), cache when offline or slow
  const key = url.pathname.endsWith("/v0.16/index.html") ? "/v0.16/" : url.pathname;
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
