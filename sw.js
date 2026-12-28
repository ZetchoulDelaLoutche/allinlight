// Hors ligne : on sert le réseau d'abord, et la dernière copie connue sinon.
const CACHE = 'allin-light-8';
const FICHIERS = ['./', 'index.html', 'style.css', 'js/app.js', 'js/calculs.js', 'js/commun.js', 'js/catalogue.js', 'js/outils.js', 'js/couleur.js', 'js/filtres.js', 'js/sync.js', 'data/catalogue.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('allin-light-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
