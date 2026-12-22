// The production build supplies version and files.
// Workers redirects /index.html to /. Cache the final URL for offline navigation.
const assetPaths = files.map((file) => (file === '/index.html' ? '/' : file));
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          assetPaths.map((file) => new Request(file, { cache: 'reload' })),
        ),
      ),
  );
});
self.addEventListener('message', (event) => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('lumina-') && key !== version)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (assetPaths.includes(path))
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(path))
        .then((hit) => hit || fetch(request)),
    );
});
