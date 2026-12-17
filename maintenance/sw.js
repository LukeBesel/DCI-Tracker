// Retire previously cached score pages on the next connected visit.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^cadence-v\d+$/.test(key)) await caches.delete(key);
  }
  await self.clients.claim();
})()));
