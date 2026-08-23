const CACHE_NAME = 'copilototvde-v1';
const ASSETS_TO_CACHE = [
  '/index.html',
  '/manifest.json',
  '/sw.js',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'
];

// Install service worker and cache assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(ASSETS_TO_CACHE)
          .then(() => self.skipWaiting());
      })
      .catch((err) => {
        console.error('Failed to cache assets:', err);
      })
  );
});

// Activate service worker and clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    })
    .then(() => self.clients.claim())
  );
});

// Fetch handler - serve cached content offline
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        // Return cached version if available, otherwise fetch from network
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request)
          .then((networkResponse) => {
            // Don't cache non-successful responses or non-HTML
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }

            // Clone the response for caching
            const responseToCache = networkResponse.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                // Don't cache if already exists
                cache.match(event.request).then((cached) => {
                  if (!cached) {
                    cache.put(event.request, responseToCache);
                  }
                });
              });

            return networkResponse;
          })
          .catch(() => {
            // If offline and no cache, return fallback
            if (event.request.headers.get('accept').includes('text/html')) {
              return caches.match('/index.html');
            }
          });
      })
  );
});

// Push notification handler (for future PRO features)
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Copiloto TVDE';
  const body = data.body || 'Nova atualização disponível';
  const icon = data.icon || '/favicon.ico';

  const options = {
    body: body,
    icon: icon,
    badge: '/badge.png',
    vibrate: [200, 100, 200],
    data: {
      dateOf arrival: Date.now()
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      // If there's already a window open, focus it
      for (const client of clientList) {
        if (client.focused) {
          client.navigateTo(event.notification.data.url || '/index.html');
          return;
        }
      }
      // Otherwise, open a new window
      if (clients.openWindow) {
        clients.openWindow(event.notification.data.url || '/index.html');
      }
    })
  );
});