// src/lib/notifications/webPushClient.ts
// Helpers de navegador para registro do Service Worker e assinatura Web Push.

export interface PushSubscriptionItem {
  id: string;
  endpoint: string;
  device_label: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface SubscribeDeviceOptions {
  deviceLabel?: string;
  publicKey?: string | null;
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
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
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

async function resolveAtelierRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) return undefined;
  return (
    (await navigator.serviceWorker.getRegistration('/')) ||
    (await navigator.serviceWorker.getRegistration('/sw.js')) ||
    (await navigator.serviceWorker.getRegistration())
  );
}

export async function getCurrentEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  const registration = await resolveAtelierRegistration();
  if (!registration) return null;
  const existing = await registration.pushManager.getSubscription();
  return existing?.endpoint || null;
}

export async function subscribeCurrentDevice(
  deviceLabelOrOptions?: string | SubscribeDeviceOptions
): Promise<PushSubscriptionItem> {
  if (!isWebPushSupported()) {
    if (isIosStandaloneNeeded()) {
      throw new Error(
        'No iPhone/iPad, adicione o Atelier à Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra pelo ícone.'
      );
    }
    throw new Error('Este navegador não suporta notificações push.');
  }

  const options: SubscribeDeviceOptions =
    typeof deviceLabelOrOptions === 'string'
      ? { deviceLabel: deviceLabelOrOptions }
      : deviceLabelOrOptions || {};

  // CRÍTICO (iOS/Safari): solicitar permissão IMEDIATAMENTE dentro do gesto do usuário,
  // antes de qualquer await de rede ou registro do Service Worker.
  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      'Permissão de notificações bloqueada. Libere nas configurações do navegador.'
    );
  }

  let publicKey = options.publicKey?.trim() || null;
  if (!publicKey) {
    const configRes = await fetch('/api/push/config', {
      credentials: 'include',
      signal: AbortSignal.timeout(10000),
    });
    const config = await configRes.json().catch(() => ({}));
    if (!configRes.ok || !config?.configured || !config?.publicKey) {
      throw new Error(
        'Notificações push ainda não foram configuradas no servidor (chaves VAPID ausentes).'
      );
    }
    publicKey = String(config.publicKey).trim();
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  const existing = await registration.pushManager.getSubscription();
  const appServerKey = urlBase64ToUint8Array(publicKey);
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
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      deviceLabel: options.deviceLabel || detectDeviceLabel(),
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
    const registration = await resolveAtelierRegistration();
    const existing = await registration?.pushManager.getSubscription();
    if (existing && existing.endpoint === targetEndpoint) {
      await existing.unsubscribe().catch((err) => {
        console.warn('[WebPush] Falha ao desinscrever pushManager:', err);
      });
    }
  }

  await fetch('/api/push/subscriptions', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ endpoint: targetEndpoint }),
  });
}
