import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { cancelBookingByClient } from '@/lib/bookings/operations';
import { isBookingV1Enabled } from '@/lib/featureFlags';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isBookingV1Enabled()) return NextResponse.json({ error: 'Agenda externa ainda não está disponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user || user.role !== 'client') return NextResponse.json({ error: 'Acesso restrito a clientes.' }, { status: 403 });
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  if (body.action !== 'cancel') return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  try {
    await cancelBookingByClient(id, user.sub, typeof body.reason === 'string' ? body.reason.slice(0, 500) : undefined);
    return NextResponse.json({ cancelled: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível cancelar a reserva.' }, { status: 400 });
  }
}
