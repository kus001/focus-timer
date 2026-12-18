/* Offline support for the installed app.
   The page itself is always fetched fresh when you're online (so updates show up right away, no hard refresh);
   scripts and styles are versioned (?v=N), so a cached copy is always the right one. */
const CACHE = "focus-timer-v1", FONTS = "focus-timer-fonts";

async function cacheShell() {
  const c = await caches.open(CACHE);
  const res = await fetch("./", { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await c.put("./", res);
  const urls = [...html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g)].map((m) => new URL(m[1], self.registration.scope).href);
  const extra = ["manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"].map((u) => new URL(u, self.registration.scope).href);
  await Promise.all([...urls, ...extra].map((u) => c.match(u).then((hit) => hit || c.add(u)).catch(() => {})));
  // drop scripts and styles from older versions
  const keep = new Set([...urls, ...extra, new URL("./", self.registration.scope).href]);
  for (const req of await c.keys()) if (!keep.has(req.url)) await c.delete(req);
}

self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(cacheShell().catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  // the page: network first, cached copy when offline
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { caches.open(CACHE).then((c) => c.put("./", res.clone())); cacheShell().catch(() => {}); }
      return res;
    }).catch(() => caches.match("./", { ignoreSearch: true })));
    return;
  }
  // our own files: cache first (versioned), then network
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && (/\?v=\d+$/.test(url.search) || /\/icons\//.test(url.pathname))) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // Google Fonts: show the saved copy, refresh it in the background
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
});
