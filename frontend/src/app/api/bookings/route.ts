import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { ensureBookingCaptureSchema } from '@/lib/bookings/captureSchema';
import { createBooking } from '@/lib/bookings/service';
import { notifyBookingRequested, projectBooking } from '@/lib/bookings/operations';
import { syncConfirmedBookingToCalendars } from '@/lib/calendar/service';
import { getDb } from '@/lib/db';
import { isBookingActive } from '@/lib/featureFlags';
import { ensureLeadFromCapture, normalizePhone } from '@/lib/bookings/leadFromCapture';
import { sendBookingReceiptEmail } from '@/lib/bookings/receipt';

export async function GET() {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  const bookings = await sql`
    SELECT b.id, b.booking_code, b.service_code, b.capture_modality, b.status,
           b.starts_at, b.ends_at, b.location_kind, b.location_name, b.location_address,
           b.client_notes, b.google_event_url, b.assigned_staff_id, b.created_at,
           staff.nome AS staff_name, staff.avatar_url AS staff_avatar
    FROM bookings b
    LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
    WHERE b.profile_id = ${user.sub}
    ORDER BY b.starts_at DESC
    LIMIT 30
  `;
  return NextResponse.json({ bookings });
}

export async function POST(request: NextRequest) {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  try {
    const body = await request.json();
    if (!body?.serviceCode || !body?.startsAt) {
      return NextResponse.json({ error: 'Serviço e horário são obrigatórios.' }, { status: 400 });
    }
    const sql = getDb();
    await ensureBookingCaptureSchema(sql);

    const contactPhone = normalizePhone(body.contactPhone);
    if (body.serviceCode === 'content_capture' && !contactPhone) {
      return NextResponse.json(
        { error: 'Informe um WhatsApp válido (com DDD) para receber a confirmação.' },
        { status: 400 },
      );
    }

    const booking = await createBooking({
      contactPhone,
      user,
      serviceCode: String(body.serviceCode),
      startsAt: String(body.startsAt),
      projectId: body.projectId ? String(body.projectId) : null,
      locationKind: typeof body.locationKind === 'string' ? body.locationKind : 'to_define',
      locationName: typeof body.locationName === 'string' ? body.locationName.slice(0, 180) : '',
      locationAddress: typeof body.locationAddress === 'string' ? body.locationAddress.slice(0, 1000) : '',
      clientNotes: typeof body.clientNotes === 'string' ? body.clientNotes.slice(0, 3000) : '',
      captureModality:
        body.captureModality === 'video' || body.captureModality === 'photo'
          ? body.captureModality
          : null,
      preferredStaffId: typeof body.preferredStaffId === 'string' ? body.preferredStaffId : null,
    });

    try {
      if (contactPhone) {
        await ensureLeadFromCapture(user, contactPhone, typeof body.clientNotes === 'string' ? body.clientNotes : '');
      }
      await projectBooking(booking.id);
      if (booking.status === 'confirmed') {
        await syncConfirmedBookingToCalendars(booking.id);
      }
      await notifyBookingRequested(booking.id);
    } catch (projectionError) {
      console.error('[booking] operational projection or calendar sync failed', projectionError);
    }
    await sendBookingReceiptEmail(booking.id);

    const latest = (await sql`
      SELECT google_event_url FROM public.bookings WHERE id = ${booking.id} LIMIT 1
    `) as Array<{ google_event_url?: string | null }>;

    return NextResponse.json(
      {
        booking: {
          ...booking,
          googleEventUrl: latest[0]?.google_event_url || null,
        },
      },
      { status: 201 },
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível criar a reserva.' }, { status: 400 });
  }
}
