import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';

function canManage(role?: string) {
  return role === 'admin' || role === 'gestor';
}

const upsertOverrideSchema = z.object({
  overrideDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isClosed: z.boolean(),
  startsAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endsAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  reason: z.string().max(300).nullable().optional(),
});

export async function GET() {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const sql = getDb();
  const overrides = await sql`
    SELECT override_date::text AS override_date, is_closed, starts_at::text, ends_at::text, reason, updated_at
    FROM public.booking_date_overrides
    WHERE override_date >= CURRENT_DATE - INTERVAL '7 days'
    ORDER BY override_date ASC
    LIMIT 100
  `;
  return NextResponse.json({ overrides });
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }

  const parsed = upsertOverrideSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos para ajuste de data.' }, { status: 400 });
  }

  const { overrideDate, isClosed, startsAt, endsAt, reason } = parsed.data;
  if (!isClosed && (!startsAt || !endsAt || endsAt <= startsAt)) {
    return NextResponse.json({ error: 'Informe um intervalo válido (fim maior que início).' }, { status: 400 });
  }

  const sql = getDb();
  const rows = await sql`
    INSERT INTO public.booking_date_overrides (override_date, is_closed, starts_at, ends_at, reason, updated_by_profile_id, updated_at)
    VALUES (
      ${overrideDate}::date,
      ${isClosed},
      ${isClosed ? null : startsAt},
      ${isClosed ? null : endsAt},
      ${reason?.trim() || null},
      ${user.sub},
      NOW()
    )
    ON CONFLICT (override_date) DO UPDATE SET
      is_closed = EXCLUDED.is_closed,
      starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at,
      reason = EXCLUDED.reason,
      updated_by_profile_id = EXCLUDED.updated_by_profile_id,
      updated_at = NOW()
    RETURNING override_date::text AS override_date, is_closed, starts_at::text, ends_at::text, reason
  `;
  return NextResponse.json({ override: rows[0] });
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const date = request.nextUrl.searchParams.get('date');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Data inválida.' }, { status: 400 });
  }
  const sql = getDb();
  await sql`DELETE FROM public.booking_date_overrides WHERE override_date = ${date}::date`;
  return NextResponse.json({ deleted: true });
}
