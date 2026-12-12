import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { isBookingActive } from '@/lib/featureFlags';

export async function GET() {
  if (!isBookingActive()) return NextResponse.json({ error: 'Indisponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const sql = getDb();
  return NextResponse.json({
    entries: await sql`SELECT * FROM booking_waitlist WHERE profile_id = ${user.sub} ORDER BY created_at DESC`,
  });
}

export async function POST(request: NextRequest) {
  if (!isBookingActive()) return NextResponse.json({ error: 'Indisponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const body = await request.json();
  const sql = getDb();
  const valid = await sql`SELECT code FROM booking_service_types WHERE code = ${String(body.serviceCode || '')} AND is_active = TRUE`;
  if (!valid[0]) return NextResponse.json({ error: 'Serviço inválido.' }, { status: 400 });
  if (body.projectId) {
    const project = await sql`SELECT id FROM projects WHERE id = ${String(body.projectId)} AND client_id = ${user.sub}`;
    if (!project[0]) return NextResponse.json({ error: 'Projeto inválido.' }, { status: 400 });
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.preferredDate || '') ? body.preferredDate : null;
  const rows = await sql`
    INSERT INTO booking_waitlist (profile_id, project_id, service_code, preferred_date, preferred_region, notes)
    VALUES (
      ${user.sub},
      ${body.projectId || null},
      ${body.serviceCode},
      ${date},
      ${typeof body.region === 'string' ? body.region.slice(0, 120) : null},
      ${typeof body.notes === 'string' ? body.notes.slice(0, 1000) : null}
    )
    RETURNING id, status
  `;
  return NextResponse.json({ entry: rows[0] }, { status: 201 });
}
