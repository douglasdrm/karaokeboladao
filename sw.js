self.addEventListener('install', (e) => {
  e.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) return;
  event.respondWith(fetch(event.request));
});

// Recebe a mensagem do mobile.html e dispara o pop-up nativo
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body } = event.data.payload;

    // Força o Service Worker a mostrar a notificação nativa do sistema
    self.registration.showNotification(title, {
      body: body || 'Aviso do Karaokê!',
      // sw.js está na RAIZ (Web_Version/), então o caminho é relativo à raiz, sem '../'
      icon: '/Assets/brand/icon-512.png',
      badge: '/Assets/brand/favicon-64.png',
      vibrate: [300, 100, 300, 100, 500], // Padrão de vibração
      tag: 'karaoke-alert-' + Date.now(), // Tag única força o celular a tratar como nova notificação
      requireInteraction: true // Mantém a notificação visível até o usuário interagir
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const data = event.notification.data;
    if (data?.type === 'challenge' && typeof data.room === 'string' && typeof data.challengeId === 'string') {
      const target = new URL('App/mobile.html', self.registration.scope);
      target.searchParams.set('room', data.room);
      target.searchParams.set('challenge', data.challengeId);
      const roomClient = clientList.find(client => {
        const url = new URL(client.url);
        const room = url.searchParams.get('room') || url.searchParams.get('sala');
        return url.origin === target.origin && url.pathname === target.pathname && room?.toUpperCase() === data.room.toUpperCase();
      });
      if (roomClient) {
        await roomClient.focus();
        roomClient.postMessage({type: 'OPEN_CHALLENGE', room: data.room, challengeId: data.challengeId});
        return;
      }
      return clients.openWindow(target.href);
    }
    if (clientList.length > 0) return clientList[0].focus();
    return clients.openWindow('./App/mobile.html');
  })());
});


self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = {}; }
  const data = payload.data || {};
  event.waitUntil(self.registration.showNotification(data.title || 'Karaoke Party', {
    body: data.body || '',
    icon: '/Assets/brand/icon-512.png',
    badge: '/Assets/brand/favicon-64.png',
    vibrate: [300, 100, 300, 100, 500],
    requireInteraction: true,
    tag: data.challengeId ? 'challenge-' + data.challengeId : 'karaoke-push',
    data
  }));
});
