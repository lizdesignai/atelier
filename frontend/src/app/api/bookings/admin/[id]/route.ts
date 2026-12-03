import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { decideBooking } from '@/lib/bookings/operations';

function canManage(role?: string) { return role === 'admin' || role === 'gestor'; }

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  if (body.action !== 'confirm' && body.action !== 'decline') return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  const { id } = await context.params;
  try {
    const booking = await decideBooking(id, body.action, user.sub, typeof body.note === 'string' ? body.note.slice(0, 1000) : undefined);
    return NextResponse.json({ booking });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível atualizar a reserva.' }, { status: 400 });
  }
}
