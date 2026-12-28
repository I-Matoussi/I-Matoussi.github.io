/* i-matoussi.github.io: offline copy of the welcome page.
   It only answers for the welcome page and its own files. The course library, the Dutch app
   and the quiz have their own workers in their own folders and are left alone. */
var CACHE = "home-v1";
var FILES = ["./", "world.css?4", "world.js?2", "music.js", "manifest.webmanifest", "icon-192.png",
  "assets/wall-wide.webp", "assets/vine-wide.webp", "assets/wall-tall.webp", "assets/vine-tall.webp",
  "assets/door.webp", "assets/ulysses.webp", "assets/icon-library.png", "assets/icon-dutch.png", "assets/icon-dinar.png",
  "assets/forum.woff2", "assets/figtree-400.woff2", "assets/figtree-600.woff2", "assets/ruqaa.woff2"];
var ROOT = new URL("./", self.location).pathname;

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return (/^home-/.test(k) && k !== CACHE) || k === "im-v5"; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  var path = url.pathname, home = path === ROOT || path === ROOT + "index.html";
  var own = home || path.indexOf(ROOT + "assets/") === 0 || /^(world\.(css|js)|music\.js|manifest\.webmanifest|icon-192\.png)$/.test(path.slice(ROOT.length));
  if (!own) return;
  // newest version first; the saved copy only when there is no connection
  e.respondWith(fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(home ? "./" : req, copy); }); }
    return res;
  }).catch(function () { return caches.match(home ? "./" : req, { ignoreSearch: true }); }));
});
