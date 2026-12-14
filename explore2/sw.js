/* Offline support for /explore2. Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit. */
const CACHE = "explore2-v2";
const CORE = [
  "/explore2/", "/explore2/explore.css", "/explore2/manifest.webmanifest", "/explore2/icon.svg",
  "/explore2/css/tokens.css", "/explore2/css/app.css",
  "/map/vendor/d3.min.js", "/map/vendor/topojson-client.min.js",
  "/explore2/js/modes.js", "/explore2/js/card.js", "/explore2/js/profile.js", "/explore2/js/x2.js", "/explore2/js/app.js",
  "/explore2/data/world.topo.json", "/explore2/data/extra.json", "/explore2/data/fx.json", "/explore2/data/risk.json", "/explore2/data/regions.json", "/explore2/data/regions.topo.json", "/explore2/data/politics.json",
  "/map/data/entities.json", "/map/data/countries.json",
  "/map/data/visa-all.json", "/map/data/demonyms.json", "/map/data/wonders.json", "/map/data/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/map/") && !url.pathname.startsWith("/explore2/")) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const key = url.pathname.endsWith("/explore2/index.html") ? "/explore2/" : url.pathname;
    const hit = await cache.match(key);
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
