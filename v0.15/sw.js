/* Offline support for /v0.15. Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit.
   v0.10: everything the app needs lives under /v0.15/ (no more /map/), and older atlas-*
   caches from earlier versions are deleted so they don't pile up on visitors' phones. */
// v0.15 lives next to v0.14 (/explore/). v0.14 deletes every other "atlas-" cache and this one must not delete v0.14's, so it has
// a prefix of its own. Go back to "atlas-" when /explore/ switches to this version.
const CACHE = "next-v0.15.7";
const CORE = [
  "/v0.15/", "/v0.15/explore.css", "/v0.15/manifest.webmanifest", "/v0.15/icon.svg",
  "/v0.15/css/tokens.css", "/v0.15/css/app.css", "/v0.15/css/dark.css", "/v0.15/css/v09.css", "/v0.15/css/v10.css", "/v0.15/css/v12.css", "/v0.15/css/v13.css", "/v0.15/css/v14.css", "/v0.15/css/history.css", "/v0.15/css/v15.css",
  "/v0.15/vendor/d3.min.js", "/v0.15/vendor/topojson-client.min.js", "/v0.15/vendor/topojson-simplify.min.js",
  "/v0.15/js/modes.js", "/v0.15/js/card.js", "/v0.15/js/profile.js", "/v0.15/js/x2.js", "/v0.15/js/flags.js", "/v0.15/js/v07maps.js", "/v0.15/js/v09.js", "/v0.15/js/v10.js", "/v0.15/js/v11.js", "/v0.15/js/climate.js", "/v0.15/js/history-content.js", "/v0.15/js/history-draw.js", "/v0.15/js/history.js", "/v0.15/js/mapinfo.js", "/v0.15/js/season.js", "/v0.15/js/years.js", "/v0.15/js/regions.js", "/v0.15/js/names.js", "/v0.15/js/night.js", "/v0.15/js/list.js", "/v0.15/js/glance.js", "/v0.15/js/explore.js", "/v0.15/js/compare.js", "/v0.15/js/quiz.js", "/v0.15/js/search.js", "/v0.15/js/moai.js", "/v0.15/js/app.js", "/v0.15/js/sheet.js", "/v0.15/js/theme.js", "/v0.15/js/people.js", "/v0.15/js/territories.js", "/v0.15/js/explorers.js", "/v0.15/js/sport.js", "/v0.15/js/families.js", "/v0.15/js/settings.js", "/v0.15/js/truesize.js", "/v0.15/js/panel.js", "/v0.15/js/touch.js",
  "/v0.15/data/world.topo.json", "/v0.15/data/extra.json", "/v0.15/data/fx.json", "/v0.15/data/risk.json", "/v0.15/data/advice-de.json", "/v0.15/data/climate2.json", "/v0.15/data/regions.json", "/v0.15/data/regions.topo.json", "/v0.15/data/politics.json", "/v0.15/data/tz.json", "/v0.15/data/v07.json", "/v0.15/data/v09.json", "/v0.15/data/tz.topo.json", "/v0.15/data/physical.topo.json", "/v0.15/data/places.json", "/v0.15/data/people.json", "/v0.15/data/breakaway.json", "/v0.15/data/regions-data.json", "/v0.15/data/regions-visited.topo.json",
  "/v0.15/data/core/entities.json", "/v0.15/data/core/countries.json",
  "/v0.15/data/core/visa-all.json", "/v0.15/data/core/demonyms.json", "/v0.15/data/core/wonders.json", "/v0.15/data/core/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith("next-")).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/v0.15/")) return;
  // v0.10: network first (fixes showed only on the second visit before), cache when offline or slow
  const key = url.pathname.endsWith("/v0.15/index.html") ? "/v0.15/" : url.pathname;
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
