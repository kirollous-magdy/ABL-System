import { apiRequest, ApiError, API_BASE_URL } from './api';

// Web Push (VAPID) client service. Calls the backend's /api/push endpoints to
// retrieve the public key and persist/refresh the browser subscription. The
// service worker (/service-worker.js, registered lazily below) handles the
// actual push event + notification display when the app is closed.

const SW_SCOPE_PATH = '/service-worker.js';
type PushPermission = 'granted' | 'denied' | 'default' | 'unknown';

export interface PushSubscriptionSummary {
  id: string;
  platform: string;
  deviceLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PushSupportStatus =
  | 'supported'
  | 'unsupported-no-sw'
  | 'unsupported-no-push'
  | 'unsupported-insecure';

let vapidPublicKey: string | null = null;
let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let pendingSubscribe: Promise<boolean> | null = null;

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const fullPadded = padded + '='.repeat((4 - (padded.length % 4)) % 4);
  const raw = atob(fullPadded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function detectPlatform(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'web';
}

function detectDeviceLabel(): string {
  const ua = navigator.userAgent;
  const browserMatch = ua.match(/(Chrome|Firefox|Safari|Edge|SamsungBrowser|Opera|Brave)\/[\d.]+/i);
  const browser = browserMatch ? browserMatch[1] : 'Browser';
  const platformMatch = ua.match(/\(([^)]+)\)/);
  const platform = platformMatch ? platformMatch[1].split(';')[0].trim() : '';
  return `${browser}${platform ? ' on ' + platform : ''}`;
}

export function getPushSupportStatus(): PushSupportStatus {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return 'unsupported-no-sw';
  if (!('PushManager' in window)) return 'unsupported-no-push';
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
    return 'unsupported-insecure';
  }
  return 'supported';
}

export function getNotificationPermission(): PushPermission {
  if (!('Notification' in window)) return 'unknown';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'default';
}

async function getVapidPublicKey(): Promise<string> {
  if (vapidPublicKey) return vapidPublicKey;
  const result = await apiRequest<{ publicKey: string }>('/push/vapid-public-key');
  if (!result.publicKey) throw new Error('VAPID public key missing.');
  vapidPublicKey = result.publicKey;
  return vapidPublicKey;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (getPushSupportStatus() !== 'supported') return null;
  if (registrationPromise) return registrationPromise;
  registrationPromise = (async () => {
    try {
      const registration = await navigator.serviceWorker.register(SW_SCOPE_PATH, { scope: '/' });
      await navigator.serviceWorker.ready;
      return registration;
    } catch (error) {
      console.error('Service Worker registration failed.', error);
      return null;
    }
  })();
  return registrationPromise;
}

export async function ensureSubscribed(): Promise<boolean> {
  if (pendingSubscribe) return pendingSubscribe;
  pendingSubscribe = (async () => {
    if (getPushSupportStatus() !== 'supported') return false;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;

    const registration = await registerServiceWorker();
    if (!registration) return false;

    const publicKey = await getVapidPublicKey();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      try {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToUint8Array(publicKey),
        });
      } catch (error) {
        console.error('Unable to subscribe to push.', error);
        return false;
      }
    }
    await persistSubscription(subscription);
    return true;
  })().finally(() => {
    pendingSubscribe = null;
  });
  return pendingSubscribe;
}

async function persistSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Push subscription is missing required fields.');
  }
  await apiRequest<{ id: string }>('/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint: json.endpoint,
      p256Dh: json.keys.p256dh,
      auth: json.keys.auth,
      platform: detectPlatform(),
      deviceLabel: detectDeviceLabel(),
    }),
  });
}

export async function unsubscribeCurrentDevice(): Promise<void> {
  if (getPushSupportStatus() !== 'supported') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const json = subscription.toJSON();
      await subscription.unsubscribe();
      if (json.endpoint) {
        try {
          await apiRequest<{ removed: number }>('/push/subscribe', {
            method: 'DELETE',
            body: JSON.stringify({ endpoint: json.endpoint }),
          });
        } catch (error) {
          // Network/backend delete failure is non-fatal; the subscription is gone locally.
          if (!(error instanceof ApiError && (error.status === 401 || error.status === 403))) {
            console.warn('Backend unsubscribe failed.', error);
          }
        }
      }
    }
  } catch (error) {
    console.warn('Service Worker unsubscribe failed.', error);
  }
}

export async function listMySubscriptions(): Promise<PushSubscriptionSummary[]> {
  try {
    return await apiRequest<PushSubscriptionSummary[]>('/push/subscriptions');
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return [];
    throw error;
  }
}

export async function deleteSubscription(id: string): Promise<void> {
  await apiRequest<void>(`/push/subscriptions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Open a deep-link target routed via the in-app navigator. Sent to an open tab
// so the user lands on the correct page when the PWA is already running.
export function setupPushClickDispatcher(navigate: (path: string) => void): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
  const handler = (event: MessageEvent) => {
    if (event.data && event.data.type === 'push-notification-click' && typeof event.data.url === 'string') {
      navigate(event.data.url);
    }
  };
  navigator.serviceWorker.addEventListener('message', handler);
  return () => navigator.serviceWorker.removeEventListener('message', handler);
}

// Resolve the absolute deep-link URL passed to the SW when opening the PWA from
// a notification. The SW uses clients.openWindow(targetUrl), so we prefix with
// the origin and strip any leading api base.
export function buildDeepLink(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (normalized.startsWith(`${API_BASE_URL}/`)) return normalized.slice(API_BASE_URL.length);
  return normalized;
}

// iOS PWA: Safari does not auto-register the SW in the standalone context until
// the next reload. Calling this once after a successful subscribe makes the
// permission+SW state stable on iOS 16.4+.
export async function refreshServiceWorkerAfterIosInstall(): Promise<void> {
  if (getPushSupportStatus() !== 'supported') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
  } catch {
    // Updates are best-effort; ignore failures silently.
  }
}
