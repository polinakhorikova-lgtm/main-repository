
const cacheName = "forma-77f3c75e64e437a9";
const files = ["assets/hero-0dMI_E_Y.jpg","assets/collection-B3iYYXRW.jpg","assets/terra-turn-CogJ1Ssn.png","assets/pdf.worker.min-yatZIOMy.mjs","assets/index-DFVTC9HL.css","assets/Showroom-Bw36DrBF.css","assets/Apartment-DGetnsPe.css","assets/Landing-g0IA31hr.css","assets/index-C1DORzie.js","assets/Showroom-CDuIZRKw.js","assets/Apartment-B9EIdU9p.js","assets/layers-Bk8Spq0a.js","assets/Landing-CB4kb28_.js","index.html","manifest.webmanifest","icon.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(cacheName).then(c => c.addAll(files))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("forma-") && k !== cacheName).map(k => caches.delete(k))))));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(cacheName).then(async c => (await c.match(e.request)) || (e.request.mode === "navigate" && await c.match("index.html")) || fetch(e.request)));
});