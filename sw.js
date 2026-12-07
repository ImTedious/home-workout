/* Service worker for the 15-min workout app.
   Strategy: network first (so updates arrive as soon as you're online), cache as offline fallback.
   Bump VERSION whenever the file list changes; old caches are removed on activate.
   localStorage (ticks, week, settings) is never touched by this file. */
const VERSION = 'v3';
const CACHE = 'hw-' + VERSION;
const ASSETS = [
  './',
  'index.html',
  'workout-overview.html',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'fonts/PixelifySans.ttf',
  'fonts/AtkinsonHyperlegible-Regular.ttf',
  'fonts/AtkinsonHyperlegible-Bold.ttf'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hw-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromCache(req) {
  return caches.match(req, { ignoreSearch: true })
    .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
    .then(r => r || new Response('Offline', { status: 503, statusText: 'Offline' }));
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(new Promise(resolve => {
    let settled = false;
    // On a very slow connection, fall back to the cached copy after 4 s.
    const t = setTimeout(() => { if (!settled) { settled = true; resolve(fromCache(req)); } }, 4000);
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      if (!settled) { settled = true; clearTimeout(t); resolve(res); }
    }).catch(() => {
      if (!settled) { settled = true; clearTimeout(t); resolve(fromCache(req)); }
    });
  }));
});
