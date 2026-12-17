// Offline Service Worker for MULDOON'S LOG: Volume One PWA
const CACHE_NAME = 'muldoons-log-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './vendor/three.module.min.js',
  './src/main.js',
  './src/audio.js',
  './src/vhsPost.js',
  './src/world.js',
  './src/raptors.js',
  './src/weapon.js',
  './src/lore.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
