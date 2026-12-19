/* Offline support for /v0.9 (Explore 2). Serves from cache at once and refreshes in the background,
   so the app opens without a connection and picks up new data on the next visit. */
const CACHE = "atlas-v0.9.2";
const CORE = [
  "/v0.9/", "/v0.9/explore.css", "/v0.9/manifest.webmanifest", "/v0.9/icon.svg",
  "/v0.9/css/tokens.css", "/v0.9/css/app.css", "/v0.9/css/dark.css", "/v0.9/css/v09.css",
  "/map/vendor/d3.min.js", "/map/vendor/topojson-client.min.js", "/v0.9/vendor/topojson-simplify.min.js",
  "/v0.9/js/modes.js", "/v0.9/js/card.js", "/v0.9/js/profile.js", "/v0.9/js/x2.js", "/v0.9/js/flags.js", "/v0.9/js/v07maps.js", "/v0.9/js/v09.js", "/v0.9/js/mapinfo.js", "/v0.9/js/moai.js", "/v0.9/js/app.js", "/v0.9/js/theme.js",
  "/v0.9/data/world.topo.json", "/v0.9/data/extra.json", "/v0.9/data/fx.json", "/v0.9/data/risk.json", "/v0.9/data/regions.json", "/v0.9/data/regions.topo.json", "/v0.9/data/politics.json", "/v0.9/data/tz.json", "/v0.9/data/v07.json", "/v0.9/data/v09.json", "/v0.9/data/tz.topo.json",
  "/map/data/entities.json", "/map/data/countries.json",
  "/map/data/visa-all.json", "/map/data/demonyms.json", "/map/data/wonders.json", "/map/data/history.json",
];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith("atlas-v0.9"))).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  if (!url.pathname.startsWith("/map/") && !url.pathname.startsWith("/v0.9/")) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const key = url.pathname.endsWith("/v0.9/index.html") ? "/v0.9/" : url.pathname;
    const hit = await cache.match(key);
    const net = fetch(ev.request).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
