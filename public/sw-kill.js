/* ParisarLekhan Service Worker Kill Switch (/sw-kill.js) */
(function () {
  if (typeof self !== 'undefined' && typeof ServiceWorkerGlobalScope !== 'undefined' && self instanceof ServiceWorkerGlobalScope) {
    self.addEventListener('install', function () {
      self.skipWaiting();
    });
    self.addEventListener('activate', function (event) {
      event.waitUntil(
        caches.keys()
          .then(function (keys) {
            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
          })
          .then(function () {
            return self.registration.unregister();
          })
      );
    });
    return;
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      return Promise.all(regs.map(function (r) { return r.unregister(); }));
    }).then(function () {
      if (typeof caches !== 'undefined') {
        return caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k); }));
        });
      }
    }).catch(function () {});
  }
})();
