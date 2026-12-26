// VERSION is stamped from the files by scripts/stamp.mjs on every deploy.
const VERSION = 'dev';
const FILES = ['./', 'style.css', 'theme.js', 'app.js', 'plan.js', 'exercises.js', 'my-plan.js', 'store.js', 'charts.js', 'config.js', 'manifest.webmanifest',
  'vendor/barlow-600.woff2', 'vendor/barlow-700.woff2', 'vendor/inter.woff2', 'img/plates.webp', 'img/knurl.webp', 'vendor/supabase.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
