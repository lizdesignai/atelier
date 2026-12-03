import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { createBooking } from '@/lib/bookings/service';
import { notifyBookingRequested, projectBooking } from '@/lib/bookings/operations';
import { getDb } from '@/lib/db';
import { isBookingV1Enabled } from '@/lib/featureFlags';

export async function GET() {
  if (!isBookingV1Enabled()) return NextResponse.json({ error: 'Agenda externa ainda não está disponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user || user.role !== 'client') return NextResponse.json({ error: 'Acesso restrito a clientes.' }, { status: 403 });
  const sql = getDb();
  const bookings = await sql`
    SELECT id, booking_code, service_code, status, starts_at, ends_at, location_kind, location_name, location_address, client_notes, created_at
    FROM bookings WHERE profile_id = ${user.sub}
    ORDER BY starts_at DESC LIMIT 20
  `;
  return NextResponse.json({ bookings });
}

export async function POST(request: NextRequest) {
  if (!isBookingV1Enabled()) return NextResponse.json({ error: 'Agenda externa ainda não está disponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user || user.role !== 'client') return NextResponse.json({ error: 'Acesso restrito a clientes.' }, { status: 403 });
  try {
    const body = await request.json();
    if (!body?.serviceCode || !body?.startsAt) return NextResponse.json({ error: 'Serviço e horário são obrigatórios.' }, { status: 400 });
    const booking = await createBooking({
      user,
      serviceCode: String(body.serviceCode),
      startsAt: String(body.startsAt),
      projectId: body.projectId ? String(body.projectId) : null,
      locationKind: typeof body.locationKind === 'string' ? body.locationKind : 'to_define',
      locationName: typeof body.locationName === 'string' ? body.locationName.slice(0, 180) : '',
      locationAddress: typeof body.locationAddress === 'string' ? body.locationAddress.slice(0, 1000) : '',
      clientNotes: typeof body.clientNotes === 'string' ? body.clientNotes.slice(0, 3000) : '',
    });
    // A reserva canônica já foi gravada. Falhas de integração não devem induzir
    // o cliente a repetir a solicitação e criar um conflito de horário.
    try {
      await projectBooking(booking.id);
      await notifyBookingRequested(booking.id);
    } catch (projectionError) {
      console.error('[booking] operational projection failed', projectionError);
    }
    return NextResponse.json({ booking }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível criar a reserva.' }, { status: 400 });
  }
}
