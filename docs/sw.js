"use strict";

const cacheName = "cybertron-web-v2";
const app = new URL("./", self.location);
const files = new Set([
  "./", "index.html", "popup.css", "popup.js", "gate.js", "keys.js", "app.webmanifest",
  "Modern Cybertronic.otf", "icon-192.png", "icon-512.png", "OFL.txt",
].map(file => new URL(file, app).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(async cache => {
    await cache.addAll([...files]);
    await self.skipWaiting();
  }));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("cybertron-web-") && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== app.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(app.href, { cacheName })));
  } else if (files.has(request.url)) {
    event.respondWith(caches.match(request, { cacheName }).then(cached => cached ?? fetch(request)));
  }
});
