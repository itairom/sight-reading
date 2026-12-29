// The app is one file: keep a copy so it opens without a connection.
const CACHE = 'prima-__VERSION__';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'/*cloud*/])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('prima-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = u.host.endsWith('fonts.googleapis.com') || u.host.endsWith('fonts.gstatic.com');
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  const nav = e.request.mode === 'navigate', key = nav ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(key, r.clone()); return r; });
    if (!hit) return net;
    if (!nav) { e.waitUntil(net.catch(() => {})); return hit; }
    // the page itself: newest version if the network answers quickly, otherwise the saved one
    return Promise.race([net, new Promise(r => setTimeout(() => r(hit), 2500))]).catch(() => hit);
  }));
});
