// GET /api/push/config
import { NextResponse } from 'next/server';
import { getAppPrincipal } from '@/lib/identity/principal';
import { getVapidConfig } from '@/lib/notifications/webPushServer';

export async function GET() {
  const principal = await getAppPrincipal();
  if (!principal) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const vapid = getVapidConfig();
  return NextResponse.json({
    configured: vapid.configured,
    publicKey: vapid.configured ? vapid.publicKey : null,
  });
}
