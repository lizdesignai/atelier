// POST /api/push/test
import { NextResponse } from 'next/server';
import { getAppPrincipal } from '@/lib/identity/principal';
import { getVapidConfig, sendWebPushToUsers } from '@/lib/notifications/webPushServer';

export async function POST() {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const vapid = getVapidConfig();
    if (!vapid.configured) {
      return NextResponse.json(
        {
          error:
            'Chaves VAPID ainda não configuradas no servidor (NEXT_PUBLIC_VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY).',
        },
        { status: 503 }
      );
    }

    const result = await sendWebPushToUsers([principal.profileId], {
      title: 'Atelier · Studio Veronna',
      body: 'Notificações push ativadas neste dispositivo.',
      url: '/configuracoes?tab=seguranca',
      tag: 'atelier-push-test',
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err: any) {
    console.error('[Push Test POST] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao disparar notificação de teste.' },
      { status: 500 }
    );
  }
}
