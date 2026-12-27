/* v0.14 was removed. This replaces its offline helper on devices that still have it: it deletes the saved copy of v0.14
   and steps aside, so the next visit lands on the redirect page. Caches of other versions stay. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k === "atlas-v0.14" || k.startsWith("atlas-v0.14.")) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) if (new URL(c.url).pathname.startsWith("/v0.14/")) c.navigate(c.url);
  })());
});
