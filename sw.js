// Garde l'appli disponible hors ligne. Les données météo sont gardées par l'appli elle-même.
const CACHE = 'koumoul-v14';
const SHELL = ['./', 'index.html', 'css/app.css?v=14', 'js/tide.js?v=14', 'js/data.js?v=14', 'js/themes.js?v=14', 'js/app.js?v=14', 'manifest.webmanifest',  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const sameOrigin = u.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(sameOrigin || fonts) || u.pathname.endsWith('atmo.json') || u.pathname.includes('/videos/')) return; // données : toujours en direct
  // Réseau d'abord (pour recevoir les corrections), cache si hors ligne
  e.respondWith(
    (sameOrigin ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then(r => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
