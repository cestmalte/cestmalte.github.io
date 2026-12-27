/* v0.16 moved to /explore/. This replaces its offline helper: it deletes the saved copy of v0.16 and steps aside. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^(atlas-)?v0.16[.-]/.test(k)) await caches.delete(k);
    await self.registration.unregister();
  })());
});
