/* Offline support for /v0.7 (Explore 2). Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit. */
const CACHE = "atlas-v0.7";
const CORE = [
  "/v0.7/", "/v0.7/explore.css", "/v0.7/manifest.webmanifest", "/v0.7/icon.svg",
  "/v0.7/css/tokens.css", "/v0.7/css/app.css",
  "/map/vendor/d3.min.js", "/map/vendor/topojson-client.min.js",
  "/v0.7/js/modes.js", "/v0.7/js/card.js", "/v0.7/js/profile.js", "/v0.7/js/x2.js", "/v0.7/js/flags.js", "/v0.7/js/v07maps.js", "/v0.7/js/mapinfo.js", "/v0.7/js/moai.js", "/v0.7/js/app.js",
  "/v0.7/data/world.topo.json", "/v0.7/data/extra.json", "/v0.7/data/fx.json", "/v0.7/data/risk.json", "/v0.7/data/regions.json", "/v0.7/data/regions.topo.json", "/v0.7/data/politics.json", "/v0.7/data/tz.json", "/v0.7/data/v07.json", "/v0.7/data/tz.topo.json",
  "/map/data/entities.json", "/map/data/countries.json",
  "/map/data/visa-all.json", "/map/data/demonyms.json", "/map/data/wonders.json", "/map/data/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith("atlas-v0.7"))).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/map/") && !url.pathname.startsWith("/v0.7/")) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const key = url.pathname.endsWith("/v0.7/index.html") ? "/v0.7/" : url.pathname;
    const hit = await cache.match(key);
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
