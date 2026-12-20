// Dish Fight service worker: lets the game install as an app and start fast.
// Game code (html/js/css) is fetched fresh when online so updates show up at once;
// big files (3D models, engine, pictures) come from the cache after the first visit.
const CACHE = 'dishfight-v2';
const CORE = ['./', 'index.html', 'style.css', 'game.js', 'family.js', 'net.js', 'voice.js', 'kitchen.jpg',
  'vendor/three.min.js', 'vendor/peerjs.min.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname);
  const save = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
  if (fresh) e.respondWith(fetch(req).then(save).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
  else e.respondWith(caches.match(req).then(r => r || fetch(req).then(save)));
});
