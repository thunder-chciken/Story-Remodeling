/* Story Remodeling service worker: schedule push alerts (moved over from My Schedule Bot). */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'Story Remodeling', body: event.data ? event.data.text() : '' }
  }
  // Tell the server this alert reached the device, so the app can spot alerts that stop arriving.
  const ack = self.registration.pushManager
    .getSubscription()
    .then((sub) => sub && fetch('/api/schedule/push/ack', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }))
    .catch(() => {})
  event.waitUntil(
    Promise.all([
      ack,
      self.registration.showNotification(data.title || 'Story Remodeling', {
        body: data.body || '',
        icon: '/pwa-icon/192',
        badge: '/pwa-icon/192',
        tag: data.tag,
        renotify: Boolean(data.tag),
        requireInteraction: true,
        vibrate: [200, 100, 200],
        data: { url: data.url || '/schedule' },
      }),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/schedule'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.postMessage({ type: 'open', url })
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
