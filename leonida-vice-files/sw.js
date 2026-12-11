/* Leonida Vice Files service worker: cache the whole app on install, serve it offline. */
var CACHE = "lvf-d0937c1e28"; // stamped by tools/build-single.js from a hash of ASSETS
var ASSETS = [
  "./", "index.html", "manifest.webmanifest",
  "css/app.css", "fonts/anton.woff2",
  "js/data.js", "js/gta6-data.js", "js/art.js", "js/store.js", "js/app.js", "js/views-collect.js", "js/views-play.js", "js/views-ref.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-512-maskable.png", "icons/apple-touch-icon.png",
  "icons/skyline.svg", "icons/mapgrid.svg"
];

/* Official art lives in its own cache, kept across app updates: every small picture is saved
   on install, and the large ones as they are viewed (or all at once from the Gallery). */
var ART_CACHE = "lvf-art-1";
importScripts("js/art.js");
var ART = [];
Object.keys(self.LVF_ART || {}).forEach(function (k) {
  self.LVF_ART[k].forEach(function (slug, i) { ART.push("art/" + slug + "-s.webp"); if (k === "home" && i === 0) ART.push("art/" + slug + "-l.webp"); });
});

/* Always fetch fresh copies from the server when installing: the host lets browsers reuse files
   for a few minutes, and a reused (older) file must never be saved as part of a new version. */
function fresh(u) { return new Request(u, { cache: "reload" }); }
self.addEventListener("install", function (e) {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS.map(fresh)); }),
    caches.open(ART_CACHE).then(function (c) {
      return Promise.all(ART.map(function (u) { return c.match(u).then(function (hit) { return hit || c.add(fresh(u)); }); }));
    })
  ]).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== ART_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("message", function (e) {
  if (e.data === "version" && e.ports && e.ports[0]) e.ports[0].postMessage(CACHE);
});

/* Cache first, then network; anything fetched from this origin is added to the cache
   (e.g. images a data pack references by relative path). */
self.addEventListener("fetch", function (e) {
  var req = e.request;
  var url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (/\/art\/[^/]+\.webp$/.test(url.pathname)) {
    e.respondWith(caches.open(ART_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { if (res && res.ok) c.put(req, res.clone()); return res; })
          .catch(function () {
            // Offline and this large picture was never viewed: show the small one instead.
            return c.match(url.pathname.replace(/-l\.webp$/, "-s.webp"), { ignoreSearch: true }).then(function (small) {
              return small || new Response("", { status: 504, statusText: "Offline" });
            });
          });
      });
    }));
    return;
  }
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
