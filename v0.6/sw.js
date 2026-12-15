/* Offline support for /v0.6 (Explore 2). Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit. */
const CACHE = "atlas-v0.6";
const CORE = [
  "/v0.6/", "/v0.6/explore.css", "/v0.6/manifest.webmanifest", "/v0.6/icon.svg",
  "/v0.6/css/tokens.css", "/v0.6/css/app.css",
  "/map/vendor/d3.min.js", "/map/vendor/topojson-client.min.js",
  "/v0.6/js/modes.js", "/v0.6/js/card.js", "/v0.6/js/profile.js", "/v0.6/js/x2.js", "/v0.6/js/app.js",
  "/v0.6/data/world.topo.json", "/v0.6/data/extra.json", "/v0.6/data/fx.json", "/v0.6/data/risk.json", "/v0.6/data/regions.json", "/v0.6/data/regions.topo.json", "/v0.6/data/politics.json",
  "/map/data/entities.json", "/map/data/countries.json",
  "/map/data/visa-all.json", "/map/data/demonyms.json", "/map/data/wonders.json", "/map/data/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith("explore2-") || k.startsWith("atlas-v0.6"))).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/map/") && !url.pathname.startsWith("/v0.6/")) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const key = url.pathname.endsWith("/v0.6/index.html") ? "/v0.6/" : url.pathname;
    const hit = await cache.match(key);
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
