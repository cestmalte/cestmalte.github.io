/* This app moved to a version address (/v0.4 or /v0.6). This replaces the old offline helper:
   it clears its saved copy and steps aside, so the next visit lands on the redirect page. */
const OLD = ["worldmap-v1", "worldmap-v2", "explore2-v1", "explore2-v2"];
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (OLD.includes(k)) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url);
  })());
});
