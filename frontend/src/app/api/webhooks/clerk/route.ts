import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhook } from '@clerk/nextjs/webhooks';
import { getDb } from '@/lib/db';
import { syncClerkUserWebhookEvent } from '@/lib/identity/profileSync';

/** Webhook assinado do Clerk. Eventos são guardados de forma idempotente. */
export async function POST(request: NextRequest) {
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) {
    return NextResponse.json({ error: 'Webhook Clerk não configurado.' }, { status: 503 });
  }

  try {
    const event = await verifyWebhook(request);
    const svixId = request.headers.get('svix-id');
    if (!svixId) return NextResponse.json({ error: 'Evento sem identificador Svix.' }, { status: 400 });

    const data = event.data as any;
    const clerkUserId = data?.id || data?.user_id || null;
    // Clerk normalmente envia milissegundos; exemplos antigos podem trazer segundos.
    const eventSeconds = event.timestamp > 100_000_000_000 ? event.timestamp / 1000 : event.timestamp;
    const sql = getDb();
    await sql`
      INSERT INTO clerk_webhook_receipts (svix_id, event_type, clerk_user_id, event_timestamp, processed_at, payload)
      VALUES (${svixId}, ${event.type}, ${clerkUserId}, to_timestamp(${eventSeconds}), NOW(), ${JSON.stringify(data || {})}::jsonb)
      ON CONFLICT (svix_id) DO NOTHING
    `;

    try {
      await syncClerkUserWebhookEvent(event.type, data);
    } catch (syncError) {
      console.error('[Clerk Webhook] Falha ao sincronizar perfil:', syncError);
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Assinatura do webhook inválida.' }, { status: 400 });
  }
}
