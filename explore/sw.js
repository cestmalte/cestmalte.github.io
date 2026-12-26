/* Keeps the redirect page at /explore/ for offline starts of the installed app. Always asks the network first, so a new
   version is picked up at once. The cache name must not start with "atlas-": the versions delete those of each other. */
const CACHE = "explore-start";
const OLD = ["worldmap-v1", "worldmap-v2", "explore2-v1", "explore2-v2"];   // from the time when the whole app lived here
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.add("/explore/")).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil((async () => {
    let old = false;
    for (const k of OLD) old = await caches.delete(k) || old;
    await self.clients.claim();
    if (old) for (const c of await self.clients.matchAll({ type: "window" })) if (new URL(c.url).pathname.startsWith("/explore/")) c.navigate(c.url);
  })());
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.mode !== "navigate" || !["/explore/", "/explore/index.html"].includes(url.pathname)) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(ev.request, { signal: AbortSignal.timeout(4000) });
      if (res.ok) await cache.put("/explore/", res.clone());
      return res;
    } catch {
      return await cache.match("/explore/") || Response.error();
    }
  })());
});
