/* Offline support for /v0.13. Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit.
   v0.10: everything the app needs lives under /v0.13/ (no more /map/), and older atlas-*
   caches from earlier versions are deleted so they don't pile up on visitors' phones. */
const CACHE = "atlas-v0.13.0";
const CORE = [
  "/v0.13/", "/v0.13/explore.css", "/v0.13/manifest.webmanifest", "/v0.13/icon.svg",
  "/v0.13/css/tokens.css", "/v0.13/css/app.css", "/v0.13/css/dark.css", "/v0.13/css/v09.css", "/v0.13/css/v10.css", "/v0.13/css/v12.css", "/v0.13/css/v13.css",
  "/v0.13/vendor/d3.min.js", "/v0.13/vendor/topojson-client.min.js", "/v0.13/vendor/topojson-simplify.min.js",
  "/v0.13/js/modes.js", "/v0.13/js/card.js", "/v0.13/js/profile.js", "/v0.13/js/x2.js", "/v0.13/js/flags.js", "/v0.13/js/v07maps.js", "/v0.13/js/v09.js", "/v0.13/js/v10.js", "/v0.13/js/v11.js", "/v0.13/js/history.js", "/v0.13/js/mapinfo.js", "/v0.13/js/season.js", "/v0.13/js/years.js", "/v0.13/js/names.js", "/v0.13/js/list.js", "/v0.13/js/glance.js", "/v0.13/js/explore.js", "/v0.13/js/compare.js", "/v0.13/js/quiz.js", "/v0.13/js/search.js", "/v0.13/js/moai.js", "/v0.13/js/app.js", "/v0.13/js/sheet.js", "/v0.13/js/theme.js",
  "/v0.13/data/world.topo.json", "/v0.13/data/extra.json", "/v0.13/data/fx.json", "/v0.13/data/risk.json", "/v0.13/data/regions.json", "/v0.13/data/regions.topo.json", "/v0.13/data/politics.json", "/v0.13/data/tz.json", "/v0.13/data/v07.json", "/v0.13/data/v09.json", "/v0.13/data/tz.topo.json", "/v0.13/data/physical.topo.json", "/v0.13/data/places.json",
  "/v0.13/data/core/entities.json", "/v0.13/data/core/countries.json",
  "/v0.13/data/core/visa-all.json", "/v0.13/data/core/demonyms.json", "/v0.13/data/core/wonders.json", "/v0.13/data/core/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith("atlas-")).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/v0.13/")) return;
  // v0.10: network first (fixes showed only on the second visit before), cache when offline or slow
  const key = url.pathname.endsWith("/v0.13/index.html") ? "/v0.13/" : url.pathname;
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
