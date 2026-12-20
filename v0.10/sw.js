/* Offline support for /v0.10. Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit.
   v0.10: everything the app needs lives under /v0.10/ (no more /map/), and older atlas-*
   caches from earlier versions are deleted so they don't pile up on visitors' phones. */
const CACHE = "atlas-v0.10.1b";   // v0.10.1 (the earlier name was used while v0.10 was built)
const CORE = [
  "/v0.10/", "/v0.10/explore.css", "/v0.10/manifest.webmanifest", "/v0.10/icon.svg",
  "/v0.10/css/tokens.css", "/v0.10/css/app.css", "/v0.10/css/dark.css", "/v0.10/css/v09.css", "/v0.10/css/v10.css",
  "/v0.10/vendor/d3.min.js", "/v0.10/vendor/topojson-client.min.js", "/v0.10/vendor/topojson-simplify.min.js",
  "/v0.10/js/modes.js", "/v0.10/js/card.js", "/v0.10/js/profile.js", "/v0.10/js/x2.js", "/v0.10/js/flags.js", "/v0.10/js/v07maps.js", "/v0.10/js/v09.js", "/v0.10/js/v10.js", "/v0.10/js/history.js", "/v0.10/js/mapinfo.js", "/v0.10/js/moai.js", "/v0.10/js/app.js", "/v0.10/js/sheet.js", "/v0.10/js/theme.js",
  "/v0.10/data/world.topo.json", "/v0.10/data/extra.json", "/v0.10/data/fx.json", "/v0.10/data/risk.json", "/v0.10/data/regions.json", "/v0.10/data/regions.topo.json", "/v0.10/data/politics.json", "/v0.10/data/tz.json", "/v0.10/data/v07.json", "/v0.10/data/v09.json", "/v0.10/data/tz.topo.json", "/v0.10/data/physical.topo.json",
  "/v0.10/data/core/entities.json", "/v0.10/data/core/countries.json",
  "/v0.10/data/core/visa-all.json", "/v0.10/data/core/demonyms.json", "/v0.10/data/core/wonders.json", "/v0.10/data/core/history.json",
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
  if (!url.pathname.startsWith("/v0.10/")) return;
  // v0.10: network first (fixes showed only on the second visit before), cache when offline or slow
  const key = url.pathname.endsWith("/v0.10/index.html") ? "/v0.10/" : url.pathname;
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
