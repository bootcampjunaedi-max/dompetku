/* Service worker: aset statis dari cache (instan & offline), API Apps Script selalu ke jaringan. */
const CACHE = 'gas-dompetku-v1.0.0';
const ASET = ['./', './index.html', './css/style.css?v=1.0.0', './js/config.js?v=1.0.0', './js/icons.js?v=1.0.0', './js/api.js?v=1.0.0', './js/demo.js?v=1.0.0', './js/charts.js?v=1.0.0', './js/app.js?v=1.0.0', './js/admin.js?v=1.0.0', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(u.hostname)) return;   // API tidak pernah di-cache
  if (u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((n) => { c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // stale-while-revalidate untuk aset sendiri
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then((r) => {
    const net = fetch(e.request).then((n) => { if (n.ok) c.put(e.request, n.clone()); return n; }).catch(() => r);
    return r || net;
  })));
});
