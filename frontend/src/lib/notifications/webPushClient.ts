// src/lib/notifications/webPushClient.ts
// Helpers de navegador para registro do Service Worker e assinatura Web Push.

export interface PushSubscriptionItem {
  id: string;
  endpoint: string;
  device_label: string | null;
  created_at: string;
  last_used_at: string | null;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosStandaloneNeeded(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true;
  return isIos && !isStandalone;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Dispositivo Web';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows';
  return 'Navegador Web';
}

export async function getCurrentEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return null;
  const existing = await registration.pushManager.getSubscription();
  return existing?.endpoint || null;
}

export async function subscribeCurrentDevice(
  deviceLabel?: string
): Promise<PushSubscriptionItem> {
  if (!isWebPushSupported()) {
    throw new Error('Este navegador não suporta notificações push.');
  }

  const configRes = await fetch('/api/push/config', { credentials: 'include' });
  const config = await configRes.json().catch(() => ({}));
  if (!configRes.ok || !config?.configured || !config?.publicKey) {
    throw new Error(
      'Notificações push ainda não foram configuradas no servidor (chaves VAPID ausentes).'
    );
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      'Permissão de notificações bloqueada. Libere nas configurações do navegador.'
    );
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  const existing = await registration.pushManager.getSubscription();
  const appServerKey = urlBase64ToUint8Array(config.publicKey);
  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey.buffer as ArrayBuffer,
    }));

  const json = subscription.toJSON();
  const res = await fetch('/api/push/subscriptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      deviceLabel: deviceLabel || detectDeviceLabel(),
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || 'Não foi possível registrar este dispositivo.');
  }
  return body.subscription as PushSubscriptionItem;
}

export async function unsubscribeCurrentDevice(endpoint?: string): Promise<void> {
  const targetEndpoint = endpoint || (await getCurrentEndpoint());
  if (!targetEndpoint) return;

  if (isWebPushSupported()) {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const existing = await registration?.pushManager.getSubscription();
    if (existing && existing.endpoint === targetEndpoint) {
      await existing.unsubscribe().catch(() => {});
    }
  }

  await fetch('/api/push/subscriptions', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ endpoint: targetEndpoint }),
  });
}
