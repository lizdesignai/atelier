// src/lib/notifications/webPushServer.ts
// Disparo servidor-side de Web Push (VAPID) com limpeza automática de endpoints expirados.

import * as webpush from 'web-push';
import { getDb } from '@/lib/db';
import { stripHtmlForPush } from './channelPolicy';
import { ensureWebPushSchema } from './webPushSchema';

export interface VapidConfig {
  configured: boolean;
  publicKey: string | null;
  privateKey: string | null;
  subject: string;
}

export function getVapidConfig(): VapidConfig {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim() || null;
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim() || null;
  const subject =
    (process.env.VAPID_SUBJECT || '').trim() || 'mailto:sistema@lizdesign.com.br';

  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

export interface WebPushPayloadInput {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

export interface WebPushDispatchResult {
  sent: number;
  failed: number;
  removed: number;
  skipped: boolean;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function sendWebPushToUsers(
  userIds: string[],
  payload: WebPushPayloadInput
): Promise<WebPushDispatchResult> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }

  const vapid = getVapidConfig();
  if (!vapid.configured || !vapid.publicKey || !vapid.privateKey) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }

  try {
    const sql = getDb();
    await ensureWebPushSchema(sql);

    const rows = (await sql`
      SELECT id, endpoint, p256dh, auth
      FROM public.user_push_subscriptions
      WHERE user_id = ANY(${uniqueIds}::uuid[])
    `) as SubscriptionRow[];

    if (!rows || rows.length === 0) {
      return { sent: 0, failed: 0, removed: 0, skipped: true };
    }

    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    const serialized = JSON.stringify({
      title: stripHtmlForPush(payload.title, 90) || 'Atelier · Studio Veronna',
      body: stripHtmlForPush(payload.body, 180) || 'Nova atualização no Atelier.',
      url: payload.url || '/home',
      tag: payload.tag || 'atelier-notification',
      icon: payload.icon || '/images/Icone.png',
      badge: payload.badge || '/images/icone-192.png',
    });

    const settled = await Promise.allSettled(
      rows.map(async (sub) => {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          serialized,
          { TTL: 86400, timeout: 8000 }
        );
        return sub.id;
      })
    );

    const succeededIds: string[] = [];
    const expiredIds: string[] = [];
    let failed = 0;

    settled.forEach((result, index) => {
      const sub = rows[index];
      if (result.status === 'fulfilled') {
        succeededIds.push(sub.id);
      } else {
        const statusCode = Number((result.reason as any)?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        } else {
          failed++;
          console.warn('[WebPush] Falha ao enviar push:', statusCode || result.reason);
        }
      }
    });

    if (succeededIds.length > 0) {
      await sql`
        UPDATE public.user_push_subscriptions
        SET last_used_at = NOW()
        WHERE id = ANY(${succeededIds}::uuid[])
      `;
    }

    if (expiredIds.length > 0) {
      await sql`
        DELETE FROM public.user_push_subscriptions
        WHERE id = ANY(${expiredIds}::uuid[])
      `;
    }

    return {
      sent: succeededIds.length,
      failed,
      removed: expiredIds.length,
      skipped: false,
    };
  } catch (err) {
    console.warn('[WebPush] Erro em sendWebPushToUsers:', err);
    return { sent: 0, failed: 0, removed: 0, skipped: false };
  }
}
