import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getAuthUser();
  if (!user || !['admin', 'gestor'].includes(user.role)) return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 });
  const sql = getDb();
  const entries = await sql`
    SELECT w.id, w.service_code, w.preferred_date, w.preferred_region, w.notes, w.status, w.created_at,
      p.nome AS client_name, p.email AS client_email, pr.name AS project_name
    FROM booking_waitlist w
    JOIN profiles p ON p.id = w.profile_id
    LEFT JOIN projects pr ON pr.id = w.project_id
    WHERE w.status IN ('waiting', 'offered')
    ORDER BY w.preferred_date NULLS LAST, w.created_at ASC
    LIMIT 100
  `;
  return NextResponse.json({ entries });
}
