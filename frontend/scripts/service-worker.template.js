const PREFIX = "smartfridge-static-";
const CACHE = PREFIX + "__BUILD_ID__";
const ASSETS = __PRECACHE__;
const STATIC = new Set(ASSETS);
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(ASSETS.map(path => new Request(new URL(path, self.location.origin), {cache:"reload"})));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
// Do not skipWaiting: the old version can finish its open sessions.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:"no-store"});
        if (response.status < 500) return response;
      } catch { /* Network unavailable. */ }
      const cache = await caches.open(CACHE);
      return (await cache.match("/offline.html")) || new Response("SmartFridge non raggiungibile", {status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
    })());
  } else if (STATIC.has(url.pathname) && !url.search) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) || fetch(request);
    })());
  }
});
