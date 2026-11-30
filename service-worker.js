
const CACHE_NAME = 'rajput-dairy-milk-shell-v2';

const APP_SHELL = [
  './',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Firebase SDK files
const FIREBASE_SDK = [
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // App ki zaroori files cache karein
    await cache.addAll(APP_SHELL);

    // Firebase files bhi offline ke liye cache karein
    await Promise.all(FIREBASE_SDK.map(async url => {
      try {
        const response = await fetch(url, { mode: 'no-cors' });
        if (response) {
          await cache.put(url, response);
        }
      } catch (error) {
        console.warn('Firebase cache error:', url, error);
      }
    }));

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('rajput-dairy-milk-shell-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  const isFirebaseSDK = FIREBASE_SDK.includes(url.href);

  // Firebase SDK: pehle cache, nahi mile to internet se load
  if (isFirebaseSDK) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);

      if (cached) return cached;

      try {
        const response = await fetch(event.request);
        if (response) {
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch (error) {
        return Response.error();
      }
    })());
    return;
  }

  // Baaki external websites ko Service Worker control nahi karega
  if (url.origin !== self.location.origin) return;

  // App ki same-origin files
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      const response = await fetch(event.request);

      if (response && response.ok) {
        await cache.put(event.request, response.clone());
      }

      return response;
    } catch (error) {
      const cached = await cache.match(event.request);

      if (cached) return cached;

      // Offline hone par app ka saved home page kholein
      return await cache.match('./') || Response.error();
    }
  })());
});

