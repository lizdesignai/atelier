import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';

function canManage(role?: string) {
  return role === 'admin' || role === 'gestor';
}

const createBlackoutSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  allDay: z.boolean().default(false),
  startsAtTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endsAtTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  reason: z.string().max(300).optional(),
});

export async function GET() {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const sql = getDb();
  const blackouts = await sql`
    SELECT id, staff_profile_id, starts_at, ends_at, reason, created_at
    FROM public.booking_blackouts
    WHERE ends_at >= NOW() - INTERVAL '7 days'
    ORDER BY starts_at ASC
    LIMIT 100
  `;
  return NextResponse.json({ blackouts });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }

  const parsed = createBlackoutSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos para bloqueio.' }, { status: 400 });
  }

  const { date, allDay, startsAtTime, endsAtTime, reason } = parsed.data;
  const startStr = allDay ? '00:00' : startsAtTime || '08:00';
  const endStr = allDay ? '23:59' : endsAtTime || '18:00';
  if (endStr <= startStr) {
    return NextResponse.json({ error: 'O horário final deve ser maior que o inicial.' }, { status: 400 });
  }

  const startsAtIso = new Date(`${date}T${startStr}:00-03:00`).toISOString();
  const endsAtIso = new Date(`${date}T${endStr}:00-03:00`).toISOString();

  const sql = getDb();
  const rows = await sql`
    INSERT INTO public.booking_blackouts (staff_profile_id, starts_at, ends_at, reason, created_by_profile_id)
    VALUES (NULL, ${startsAtIso}, ${endsAtIso}, ${reason?.trim() || (allDay ? 'Bloqueio de dia inteiro' : 'Bloqueio manual')}, ${user.sub})
    RETURNING id, starts_at, ends_at, reason
  `;
  return NextResponse.json({ blackout: rows[0] }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const id = request.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID obrigatório.' }, { status: 400 });
  const sql = getDb();
  await sql`DELETE FROM public.booking_blackouts WHERE id = ${id}`;
  return NextResponse.json({ deleted: true });
}
