// Service worker Groupe 7M Services.
// Sécurité : aucune réponse d'API, de l'administration, de formulaire (POST) ni de page de suivi n'est mise en cache.
// Les données personnelles et les candidatures ne transitent donc jamais par le cache de l'appareil.
const V = 'g7m-20261217c';
const BASE = ['/', '/hors-ligne/', '/assets/site.css?v=20261217c', '/assets/site.js?v=20261217c', '/assets/app.js?v=20261217c', '/assets/motion.js?v=20261217c', '/assets/logo.png', '/assets/logo-w.png', '/assets/favicon.png'];
const EXCLUS = /^\/(api|admin)\b|\/suivi\/?$|^\/sw\.js$/;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || EXCLUS.test(u.pathname) || r.headers.has('range')) return;
  const page = r.mode === 'navigate' || (r.headers.get('accept') || '').includes('text/html');
  if (page) {
    // Pages : réseau d'abord, copie de secours, puis page hors ligne.
    e.respondWith(fetch(r).then((res) => {
      if (res.ok && !res.headers.get('cache-control')?.includes('no-store')) { const c = res.clone(); caches.open(V).then((ca) => ca.put(r, c)); }
      return res;
    }).catch(() => caches.match(r).then((m) => m || caches.match('/hors-ligne/'))));
    return;
  }
  if (u.pathname.startsWith('/assets/') || u.pathname === '/recherche.json' || u.pathname === '/manifest.webmanifest') {
    // Fichiers statiques : cache, mis à jour en arrière-plan.
    e.respondWith(caches.open(V).then((c) => c.match(r).then((m) => {
      const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => m);
      return m || net;
    })));
  }
});
