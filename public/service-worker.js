// ABL System service worker.
// Responsibilities: cache the app shell for offline use, route push events to
// the Notification API, and open the installed PWA at the deep link carried by
// the push payload when the user taps the notification.
const APP_SHELL_CACHE = "abl-shell-v1";
const APP_SHELL_ASSETS = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== APP_SHELL_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// App-shell caching for navigations. Falls back to the network for everything else.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/index.html").then((r) => r || caches.match("/")))
    );
    return;
  }
  if (["style", "script", "image", "font"].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        const copy = response.clone();
        caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy).catch(() => {}));
        return response;
      }).catch(() => cached))
    );
  }
});

// Web Push: decrypt the payload and show a system notification.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    payload = { title: "ABL System", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "ABL System";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
    image: payload.image || undefined,
    data: { url: payload.url || "/" },
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),
    actions: Array.isArray(payload.actions) ? payload.actions.slice(0, 4) : undefined,
    vibrate: [80, 40, 80],
    requireInteraction: false,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click: focus an open PWA tab if any, otherwise open the deep link.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  const action = event.action;

  if (action === "dismiss") return;

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of allClients) {
        if (client.url.includes(self.location.origin)) {
          if ("focus" in client) {
            client.postMessage({ type: "push-notification-click", url: targetUrl });
            return client.focus();
          }
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })()
  );
});

// Allow the page to trigger immediate activation (waiting() -> claiming).
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});