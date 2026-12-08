/* Leonida Vice Files service worker: cache the whole app on install, serve it offline. */
var CACHE = "lvf-00b3a72ea3"; // stamped by tools/build-single.js from a hash of ASSETS
var ASSETS = [
  "./", "index.html", "manifest.webmanifest",
  "css/app.css", "fonts/anton.woff2",
  "js/data.js", "js/gta6-data.js", "js/store.js", "js/app.js", "js/views-collect.js", "js/views-play.js", "js/views-ref.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-512-maskable.png", "icons/apple-touch-icon.png",
  "icons/skyline.svg", "icons/mapgrid.svg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Cache first, then network; anything fetched from this origin is added to the cache
   (e.g. images a data pack references by relative path). */
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () {
        if (req.mode === "navigate") return caches.match("index.html");
        return new Response("", { status: 504, statusText: "Offline" });
      });
    })
  );
});
