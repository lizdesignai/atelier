import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';

function canManage(role?: string) { return role === 'admin' || role === 'gestor'; }

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  const status = request.nextUrl.searchParams.get('status');
  const sql = getDb();
  const bookings = await sql`
    SELECT b.id, b.booking_code, b.service_code, b.status, b.starts_at, b.ends_at,
      b.location_kind, b.location_name, b.location_address, b.client_notes, b.decision_note,
      b.created_at, b.task_id, b.prospect_meeting_id,
      client.nome AS client_name, client.email AS client_email,
      staff.nome AS staff_name
    FROM bookings b
    JOIN profiles client ON client.id = b.profile_id
    LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
    WHERE (${status || null}::text IS NULL OR b.status = ${status || null})
    ORDER BY CASE WHEN b.status = 'pending' THEN 0 ELSE 1 END, b.starts_at ASC
    LIMIT 100
  `;
  return NextResponse.json({ bookings });
}
