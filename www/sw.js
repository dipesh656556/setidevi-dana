// Offline cache for the web version
const CACHE = 'setidevi-dana-v27';
const FILES = ['./', './index.html', './style.css', './manifest.webmanifest', './js/bs.js', './js/core.js', './js/image.js', './js/screens.js', './js/screens2.js', './js/reports.js', './js/i18n.js', './js/export.js', './js/biz.js', './js/prod.js', './js/comm.js', './js/rep.js', './js/home.js', './js/branch.js', './js/farm.js', './js/veh.js', './js/members.js', './js/msales.js', './js/period.js', './js/smpc.js', './js/counter.js', './js/config.js', './vendor/firebase-bundle.js', './js/fbsrv.js', './js/cloud.js', './js/app.js', './icons/icon-192.png', './icons/icon-512.png', './icons/logo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
