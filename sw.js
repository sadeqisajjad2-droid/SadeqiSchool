const CACHE_NAME = "classpulse-manager-v1-20261222-teacher-actions-admin-rtl-8790";
const PREFIXES = ["shadschool-manager-", "sadeqischool-manager-", "sadeqischool-"];
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./vendor/xlsx-reader.js", "./vendor/sql-wasm-inline.js"];
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(CORE);
  await self.skipWaiting();
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key !== CACHE_NAME && PREFIXES.some(prefix => key.toLowerCase().startsWith(prefix))).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const isNavigation = request.mode === "navigate" || (request.destination === "document");
    if (isNavigation) {
      try {
        const fresh = await fetch(request, {cache: "no-store"});
        if (fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch {
        return (await cache.match(request)) || (await cache.match("./index.html")) || Response.error();
      }
    }
    const hit = await cache.match(request);
    if (hit) return hit;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch { return Response.error(); }
  })());
});
