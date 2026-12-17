import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { ensureBookingCaptureSchema } from '@/lib/bookings/captureSchema';
import { syncActiveBookingsToTessera } from '@/lib/bookings/tesseraSync';
import { getDb } from '@/lib/db';

function isTeamMember(role?: string) {
  return role === 'admin' || role === 'gestor' || role === 'colaborador';
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !isTeamMember(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à equipe do Studio.' }, { status: 403 });
  }

  const status = request.nextUrl.searchParams.get('status');
  const scope = request.nextUrl.searchParams.get('scope');
  const onlyMine = scope === 'mine';
  const isManager = user.role === 'admin' || user.role === 'gestor';

  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  await syncActiveBookingsToTessera().catch((err) => console.warn('[bookings-admin:booking-sync]', err));

  const bookings = await sql`
    SELECT b.id, b.booking_code, b.service_code, b.capture_modality, b.status, b.starts_at, b.ends_at,
      b.location_kind, b.location_name, b.location_address, b.client_notes, b.decision_note,
      b.google_event_url, b.contact_phone, b.booking_kind, b.assigned_staff_id, b.created_at, b.task_id, b.work_item_id, b.prospect_meeting_id,
      client.nome AS client_name, client.email AS client_email, client.avatar_url AS client_avatar,
      staff.nome AS staff_name, staff.avatar_url AS staff_avatar
    FROM bookings b
    JOIN profiles client ON client.id = b.profile_id
    LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
    WHERE (${status || null}::text IS NULL OR b.status = ${status || null})
      AND (${onlyMine}::boolean = FALSE OR b.assigned_staff_id = ${user.sub}::uuid)
    ORDER BY CASE WHEN b.status = 'pending' THEN 0 ELSE 1 END, b.starts_at ASC
    LIMIT 120
  `;

  return NextResponse.json({
    viewer: { id: user.sub, role: user.role, isManager },
    bookings,
  });
}
