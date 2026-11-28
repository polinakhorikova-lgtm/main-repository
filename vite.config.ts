import { defineConfig } from "vite";
import { createHash } from "node:crypto";

export default defineConfig({
  base: "./",
  plugins: [{
    name: "offline-project",
    generateBundle: { order:"post", handler(_, bundle) {
      const files = [...Object.keys(bundle), "manifest.webmanifest", "icon.svg"];
      const cache = "forma-" + createHash("sha256").update(files.join("|")).digest("hex").slice(0,16);
      this.emitFile({type:"asset",fileName:"sw.js",source:`
const cacheName = ${JSON.stringify(cache)};
const files = ${JSON.stringify(files)};
self.addEventListener("install", e => e.waitUntil(caches.open(cacheName).then(c => c.addAll(files))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("forma-") && k !== cacheName).map(k => caches.delete(k))))));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(cacheName).then(async c => (await c.match(e.request)) || (e.request.mode === "navigate" && await c.match("index.html")) || fetch(e.request)));
});`});
    }}
  }]
});
