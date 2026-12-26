/* ParisarLekhan Service Worker Kill Switch (/sw.js) */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) =>
        Promise.all(
          clients.map((client) => {
            if ('navigate' in client) {
              return client.navigate(client.url).catch(() => undefined);
            }
            return undefined;
          }),
        ),
      ),
  );
});
