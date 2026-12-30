// GET / POST / DELETE /api/push/subscriptions
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAppPrincipal } from '@/lib/identity/principal';
import { ensureWebPushSchema } from '@/lib/notifications/webPushSchema';

function isValidHttpsEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || !endpoint.trim()) return false;
  try {
    const parsed = new URL(endpoint.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const sql = getDb();
    await ensureWebPushSchema(sql);

    const subscriptions = await sql`
      SELECT id, endpoint, device_label, created_at, last_used_at
      FROM public.user_push_subscriptions
      WHERE user_id = ${principal.profileId}::uuid
      ORDER BY COALESCE(last_used_at, created_at) DESC
    `;

    return NextResponse.json({ subscriptions });
  } catch (err: any) {
    console.error('[Push Subscriptions GET] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao carregar dispositivos push.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const endpoint = body?.endpoint;
    const p256dh = typeof body?.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
    const auth = typeof body?.keys?.auth === 'string' ? body.keys.auth.trim() : '';
    const deviceLabel =
      typeof body?.deviceLabel === 'string' && body.deviceLabel.trim()
        ? body.deviceLabel.trim().slice(0, 80)
        : 'Dispositivo Web';

    if (!isValidHttpsEndpoint(endpoint) || !p256dh || !auth) {
      return NextResponse.json(
        { error: 'Assinatura push inválida. Endpoint HTTPS e chaves são obrigatórios.' },
        { status: 400 }
      );
    }

    const userAgent = (request.headers.get('user-agent') || '').slice(0, 260) || null;
    const sql = getDb();
    await ensureWebPushSchema(sql);

    const [saved] = await sql`
      INSERT INTO public.user_push_subscriptions (
        user_id, endpoint, p256dh, auth, device_label, user_agent, last_used_at
      ) VALUES (
        ${principal.profileId}::uuid,
        ${endpoint.trim()},
        ${p256dh},
        ${auth},
        ${deviceLabel},
        ${userAgent},
        NOW()
      )
      ON CONFLICT (endpoint) DO UPDATE SET
        user_id = EXCLUDED.user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        device_label = EXCLUDED.device_label,
        user_agent = EXCLUDED.user_agent,
        last_used_at = NOW()
      RETURNING id, endpoint, device_label, created_at, last_used_at
    `;

    return NextResponse.json({ subscription: saved }, { status: 201 });
  } catch (err: any) {
    console.error('[Push Subscriptions POST] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao salvar assinatura push.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';

    if (!id && !endpoint) {
      return NextResponse.json(
        { error: 'Informe id ou endpoint para remover a assinatura.' },
        { status: 400 }
      );
    }

    const sql = getDb();
    await ensureWebPushSchema(sql);

    if (id) {
      await sql`
        DELETE FROM public.user_push_subscriptions
        WHERE user_id = ${principal.profileId}::uuid
          AND id = ${id}::uuid
      `;
    } else {
      await sql`
        DELETE FROM public.user_push_subscriptions
        WHERE user_id = ${principal.profileId}::uuid
          AND endpoint = ${endpoint}
      `;
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('[Push Subscriptions DELETE] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao remover assinatura push.' },
      { status: 500 }
    );
  }
}
