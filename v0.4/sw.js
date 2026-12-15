/* Offline support for /v0.4 (Travel Atlas). Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit. */
const CACHE = "atlas-v0.4";
const CORE = [
  "/v0.4/", "/v0.4/explore.css", "/v0.4/manifest.webmanifest", "/v0.4/icon.svg",
  "/map/css/tokens.css", "/map/css/app.css",
  "/map/vendor/d3.min.js", "/map/vendor/topojson-client.min.js",
  "/map/js/modes.js", "/map/js/card.js", "/map/js/profile.js", "/map/js/app.js",
  "/map/data/world.topo.json", "/map/data/entities.json", "/map/data/countries.json",
  "/map/data/visa-all.json", "/map/data/demonyms.json", "/map/data/wonders.json", "/map/data/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith("worldmap-") || k.startsWith("atlas-v0.4"))).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/map/") && !url.pathname.startsWith("/v0.4/")) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const key = url.pathname.endsWith("/v0.4/index.html") ? "/v0.4/" : url.pathname;
    const hit = await cache.match(key);
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
