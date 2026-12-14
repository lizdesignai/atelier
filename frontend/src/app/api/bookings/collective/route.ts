import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { isBookingActive } from '@/lib/featureFlags';
import { normalizePhone } from '@/lib/bookings/leadFromCapture';
import {
  bookCollectiveSlot,
  createCollectiveSession,
  updateCollectiveSession,
  listOpenCollectiveSessions,
} from '@/lib/bookings/collective';
import { projectBooking, notifyBookingRequested } from '@/lib/bookings/operations';
import { sendBookingReceiptEmail } from '@/lib/bookings/receipt';

export async function GET(request: NextRequest) {
  if (!isBookingActive()) return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  try {
    const all = request.nextUrl.searchParams.get('all') === '1' && ['admin', 'gestor'].includes(user.role);
    return NextResponse.json({ sessions: await listOpenCollectiveSessions(user.sub, all) });
  } catch (error) {
    console.error('[collective] list', error);
    return NextResponse.json({ error: 'Não foi possível carregar os dias coletivos.' }, { status: 500 });
  }
}

/** action=create (admin/gestor) | action=book (qualquer autenticado). */
export async function POST(request: NextRequest) {
  if (!isBookingActive()) return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  try {
    const body = await request.json();
    if (body?.action === 'create') {
      if (!['admin', 'gestor'].includes(user.role)) {
        return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 });
      }
      const id = await createCollectiveSession({
        createdBy: user.sub,
        date: String(body.date || ''),
        startsTime: String(body.startsTime || ''),
        staffId: String(body.staffId || ''),
        captureModality: body.captureModality === 'video' || body.captureModality === 'photo' ? body.captureModality : null,
        locationName: typeof body.locationName === 'string' ? body.locationName.slice(0, 180) : null,
        locationAddress: typeof body.locationAddress === 'string' ? body.locationAddress.slice(0, 500) : null,
        title: typeof body.title === 'string' ? body.title.slice(0, 140) : null,
        description: typeof body.description === 'string' ? body.description.slice(0, 2000) : null,
        coverUrl: typeof body.coverUrl === 'string' && /^(https?:\/\/|\/)/.test(body.coverUrl) ? body.coverUrl.slice(0, 1000) : null,
      });
      return NextResponse.json({ id }, { status: 201 });
    }

    if (body?.action === 'update') {
      if (!['admin', 'gestor'].includes(user.role)) {
        return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 });
      }
      const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : null);
      await updateCollectiveSession(String(body.id || ''), {
        title: str(body.title, 140),
        description: str(body.description, 2000),
        locationName: str(body.locationName, 180),
        locationAddress: str(body.locationAddress, 500),
        coverUrl: typeof body.coverUrl === 'string' && /^(https?:\/\/|\/)/.test(body.coverUrl) ? body.coverUrl.slice(0, 1000) : null,
        status: ['open', 'closed', 'cancelled'].includes(body.status) ? body.status : undefined,
      });
      return NextResponse.json({ ok: true });
    }

    if (body?.action === 'book') {
      const phone = normalizePhone(body.contactPhone);
      if (!phone) {
        return NextResponse.json({ error: 'Informe um WhatsApp válido (com DDD).' }, { status: 400 });
      }
      const booking = await bookCollectiveSlot({
        user,
        sessionId: String(body.sessionId || ''),
        slotIndex: Number(body.slotIndex),
        contactPhone: phone,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 3000) : '',
      });
      try {
        await projectBooking(booking.id);
        await notifyBookingRequested(booking.id);
      } catch (e) {
        console.error('[collective] projeção/notificação falhou', e);
      }
      await sendBookingReceiptEmail(booking.id);
      return NextResponse.json({ booking }, { status: 201 });
    }
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível concluir.' }, { status: 400 });
  }
}
