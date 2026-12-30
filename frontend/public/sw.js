// public/sw.js
// Service Worker minimalista do Atelier — exclusivamente Web Push (sem cache agressivo).

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Atelier · Studio Veronna',
    body: 'Você tem uma nova atualização.',
    url: '/home',
    tag: 'atelier-push',
    icon: '/images/Icone.png',
    badge: '/images/icone-192.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/images/Icone.png',
      badge: payload.badge || '/images/icone-192.png',
      tag: payload.tag || 'atelier-push',
      renotify: true,
      data: { url: payload.url || '/home' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/home';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          try {
            const clientUrl = new URL(client.url);
            if (clientUrl.origin === self.location.origin && 'focus' in client) {
              if ('navigate' in client) {
                return client.navigate(targetUrl).then(() => client.focus());
              }
              return client.focus();
            }
          } catch (err) {
            console.warn('[sw] URL de aba inválida:', err);
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
