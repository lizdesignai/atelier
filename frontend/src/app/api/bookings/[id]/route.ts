import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { cancelBookingByClient, rescheduleBooking } from '@/lib/bookings/operations';
import { isBookingActive } from '@/lib/featureFlags';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  if (body.action === 'reschedule') {
    try {
      const booking = await rescheduleBooking(id, {
        startsAt: String(body.startsAt || ''),
        actor: user,
        isAdmin: false,
        note: typeof body.note === 'string' ? body.note.slice(0, 500) : undefined,
      });
      return NextResponse.json({ booking });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Não foi possível reagendar a reserva.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }
  if (body.action !== 'cancel') {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  }
  try {
    await cancelBookingByClient(id, user.sub, typeof body.reason === 'string' ? body.reason.slice(0, 500) : undefined);
    return NextResponse.json({ cancelled: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível cancelar a reserva.' }, { status: 400 });
  }
}
