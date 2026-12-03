'use strict';

const VERSION = 'safetap-shell-v56-logic-hardening';
const BUILD = '56-logic-hardening';
const SCRIPTS = [
  '/theme.js', '/app.js', '/js/device-store.js', '/js/assets.js',
  '/js/emergency-scanner.js', '/js/registrations.js', '/js/student-directory.js', '/js/scanners.js', '/js/offline-controller.js', '/js/views.js'
];
const SHELL = [
  '/index.html', '/scanner.html',
  ...[...SCRIPTS, '/styles.css', '/scanner.css', '/fonts.css'].map(file => `${file}?v=${BUILD}`),
  '/assets/fonts/OpenSans-Regular.ttf', '/assets/fonts/OpenSans-Semibold.ttf',
  '/assets/fonts/OpenSans-Bold.ttf', '/manifest.webmanifest', '/assets/spartap-icon.svg', '/assets/spartap-icon-192.png', '/assets/spartap-icon-512.png', '/assets/alangilan-campus-2010.jpg',
  '/assets/cics-floorplan.png', '/socket.io/socket.io.min.js'
];
const gatewayUnavailable = status => [502, 503, 504].includes(status);
const SHELL_PATHS = new Set(SHELL.map(file => file.split('?')[0]));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION)
    .then(async cache => {
      await cache.addAll(SHELL);
      // QR is optional; NFC and offline records remain available without it.
      try { await cache.addAll(['/vendor/html5-qrcode.min.js']); } catch {}
    })
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith('safetap-shell-') && key !== VERSION)
      .map(key => caches.delete(key))))
    .then(async () => {
      const cache = await caches.open('safetap-vendor-v1');
      const requests = await cache.keys();
      // Keep the QR library while removing the retired ID-photo download.
      await Promise.all(requests.filter(request => {
        const pathname = new URL(request.url).pathname;
        return pathname.startsWith('/vendor/') && pathname !== '/vendor/html5-qrcode.min.js';
      }).map(request => cache.delete(request)));
    })
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const socketTransport = url.pathname.startsWith('/socket.io/') && url.pathname !== '/socket.io/socket.io.min.js';
  if (event.request.method !== 'GET' || url.origin !== location.origin ||
    url.pathname.startsWith('/api/') || url.pathname === '/health' || socketTransport) return;

  if (event.request.mode === 'navigate') {
    if (!['/', '/index.html', '/scanner.html'].includes(url.pathname)) return;
    const entry = url.pathname === '/scanner.html' ? '/scanner.html' : '/index.html';
    event.respondWith((async () => {
      const shell = await caches.match(entry);
      try {
        const response = await fetch(event.request);
        return shell && gatewayUnavailable(response.status) ? shell : response;
      } catch (error) {
        if (shell) return shell;
        throw error;
      }
    })());
    return;
  }
  if (SHELL_PATHS.has(url.pathname)) {
    event.respondWith((async () => {
      // Build-versioned files are immutable. Reopening the app should not
      // download identical scripts and styles over mobile data.
      const cached = await caches.match(event.request);
      if (cached && url.searchParams.get('v') === BUILD) return cached;
      try {
        const response = await fetch(event.request);
        if (cached && gatewayUnavailable(response.status)) return cached;
        if (response.ok) {
          const cache = await caches.open(VERSION);
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch (error) {
        const fallback = cached || await caches.match(`${url.pathname}?v=${BUILD}`);
        if (fallback) return fallback;
        throw error;
      }
    })());
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
