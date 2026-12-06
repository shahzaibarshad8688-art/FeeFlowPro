/* FeeFlow Pro service worker.
   - The app page is fetched NETWORK-FIRST, so every update you publish reaches
     users straight away; the cached copy is only used when they are offline.
   - Static files (icons, manifest) and the public library files (Firebase SDK,
     Chart.js, fonts) are cached so the app opens fast and starts offline.
   - Anything else is left alone, so Firestore / Firebase Auth traffic and all
     school data always go straight to the network and are never cached here. */
const CACHE = 'feeflow-pwa-v1';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isLib(url){
  return LIB_HOSTS.includes(url.hostname) || (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);

  // The app page itself: network first, cached copy only as an offline fallback.
  if(req.mode === 'navigate' && url.origin === location.origin){
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return res; })
        .catch(() => caches.match('./').then(r => r || caches.match(req)))
    );
    return;
  }

  // Same-origin static files and public library files: serve from cache, refresh in the background.
  if((url.origin === location.origin && !url.pathname.endsWith('sw.js')) || isLib(url)){
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if(res && (res.ok || res.type === 'opaque')){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
