/* i-matoussi.github.io: root service worker, retired.
   The course library moved to /library/ and has its own worker there (scope /library/).
   Visitors who installed the old app still have this file registered; the next time their
   browser checks it, this version deletes the old offline copy (cache "im-v5") and then
   steps aside: it has no fetch handler, so every request goes straight to the network.
   The library saves its booklets again the first time it is opened. */
self.addEventListener("install", function(){ self.skipWaiting(); });
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys()
      .then(function(keys){ return Promise.all(keys.filter(function(k){ return k === "im-v5"; }).map(function(k){ return caches.delete(k); })); })
      .then(function(){ return self.clients.claim(); })
  );
});
