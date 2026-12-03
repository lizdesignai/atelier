import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';

function canManage(role?: string) { return role === 'admin' || role === 'gestor'; }

export async function GET() {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  const sql = getDb();
  const [staff, rules] = await Promise.all([
    sql`SELECT id, nome, email FROM profiles WHERE role IN ('admin', 'gestor', 'colaborador') AND COALESCE(contract_status, 'active') <> 'dismissed' ORDER BY nome`,
    sql`SELECT r.*, p.nome AS staff_name FROM booking_availability_rules r JOIN profiles p ON p.id = r.staff_profile_id ORDER BY r.weekday, r.starts_at`,
  ]);
  return NextResponse.json({ staff, rules });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  const body = await request.json();
  const weekday = Number(body.weekday);
  const allowedServices = new Set(['content_capture', 'strategy_meeting', 'discovery_call']);
  if (!body.staffProfileId || !allowedServices.has(body.serviceCode) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !/^\d{2}:\d{2}$/.test(body.startsAt || '') || !/^\d{2}:\d{2}$/.test(body.endsAt || '') || body.endsAt <= body.startsAt) {
    return NextResponse.json({ error: 'Dados de disponibilidade inválidos.' }, { status: 400 });
  }
  const sql = getDb();
  const rows = await sql`
    INSERT INTO booking_availability_rules (staff_profile_id, service_code, weekday, starts_at, ends_at, slot_interval_minutes, capacity)
    VALUES (${body.staffProfileId}, ${body.serviceCode}, ${weekday}, ${body.startsAt}, ${body.endsAt}, ${Number(body.slotIntervalMinutes) || 30}, 1)
    RETURNING id
  `;
  return NextResponse.json({ id: rows[0].id }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  const id = request.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Regra não informada.' }, { status: 400 });
  const sql = getDb();
  await sql`DELETE FROM booking_availability_rules WHERE id = ${id}`;
  return NextResponse.json({ deleted: true });
}
