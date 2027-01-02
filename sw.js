// Keeps Press working offline. Large vendor files come from the cache; the rest is fetched fresh when online.
const CACHE = 'press-2';
const FILES = ['./', 'index.html', 'press.css', 'app.js', 'block.js', 'sound.js', 'strata.js', 'store.js', 'camera.js', 'counter.js', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  'vendor/anybody.woff2', 'vendor/face.bin', 'vendor/vision_bundle.mjs', 'vendor/vision_wasm_internal.js', 'vendor/vision_wasm_internal.wasm'];
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('press-') && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit && e.request.url.includes('/vendor/')) return hit;
    try {
      const r = await fetch(e.request, { signal: hit ? AbortSignal.timeout(3000) : undefined });
      if (r.ok) await cache.put(e.request, r.clone());
      return r;
    } catch (err) { if (hit) return hit; throw err; }
  })());
});
