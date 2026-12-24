const CACHE = "classpulse-teacher-v9-20261224-distinct-icons-8800";
const PREFIXES = ["classpulse-teacher-", "shadschool-teacher-", "sadeqischool-teacher-"];
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "../vendor/sql-wasm-inline.js"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key !== CACHE && PREFIXES.some(prefix => key.toLowerCase().startsWith(prefix))).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === "navigate" || request.destination === "document") {
      try {
        const fresh = await fetch(request, {cache: "no-store"});
        if (fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch { return (await cache.match(request)) || (await cache.match("./index.html")) || Response.error(); }
    }
    const hit = await cache.match(request);
    if (hit) return hit;
    try { const response = await fetch(request); if (response.ok) await cache.put(request, response.clone()); return response; }
    catch { return Response.error(); }
  })());
});
