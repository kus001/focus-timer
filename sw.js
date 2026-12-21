/* Opens instantly and works offline.
   The page is shown from the saved copy right away while the newest one is fetched in the background. When that
   turns out to be a new version, all of its files are saved first and then the open page is told (see app.js).
   Scripts and styles are versioned (?v=N), so a cached copy is always the right one. */
const CACHE = "focus-timer-v1", FONTS = "focus-timer-fonts";
const abs = (u) => new URL(u, self.registration.scope).href;

// Fetch the newest page and save it with its files. Returns true when it replaced an older version.
async function refresh() {
  const c = await caches.open(CACHE);
  const res = await fetch("./", { cache: "no-store" });
  if (!res.ok) return false;
  const html = await res.clone().text();
  const old = await c.match("./").then((r) => r && r.text());
  const urls = [...html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g)].map((m) => abs(m[1]));
  const extra = ["manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"].map(abs);
  const add = (u) => c.match(u).then((hit) => hit || c.add(u));
  await Promise.all(urls.map(add)); // if one can't be fetched, keep the old version whole and try again next time
  await Promise.all(extra.map((u) => add(u).catch(() => {})));
  if (old === html) return false;
  await c.put("./", res);
  // drop scripts and styles from older versions
  const keep = new Set([...urls, ...extra, abs("./")]);
  for (const req of await c.keys()) if (!keep.has(req.url)) await c.delete(req);
  return !!old;
}
async function refreshAndTell() {
  if (!(await refresh())) return;
  for (const w of await self.clients.matchAll({ type: "window" })) w.postMessage("new-version");
}

// a page says which app.js it runs: tell it if the saved copy has moved on since
self.addEventListener("message", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.match("./")).then((r) => r && r.text()).then((html) => {
  if (html && typeof e.data === "string" && !html.includes(`"${e.data}"`)) e.source.postMessage("new-version");
})));

self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(refresh().catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  // the page: saved copy first, refreshed in the background
  if (req.mode === "navigate") {
    if (url.origin + url.pathname !== abs("./") && url.href.split(/[?#]/)[0] !== abs("index.html")) return;
    const fresh = refreshAndTell().catch(() => {});
    e.waitUntil(fresh);
    e.respondWith(caches.open(CACHE).then((c) => c.match("./")).then((hit) => hit || fetch(req)));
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
