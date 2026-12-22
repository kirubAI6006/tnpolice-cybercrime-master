// Safe Service Worker v2: caches app shell ONLY. NEVER caches /api/* (§21.4).
// Uses relative paths so it works cleanly both at / and under GitHub Pages subpath.
const SHELL_CACHE = "tnciip-shell-v2";
const SHELL_ASSETS = ["./", "./manifest.webmanifest", "./icons/tnp-shield.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.includes("/api/") || event.request.method !== "GET") {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => res)
      .catch(() => caches.match(event.request).then((res) => res || caches.match("./")))
  );
});
