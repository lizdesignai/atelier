// src/app/api/bookings/specialists/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import {
  ensureBookingCaptureSchema,
  listCaptureSpecialists,
  type CaptureModality,
} from '@/lib/bookings/captureSchema';
import { isUuid } from '@/lib/tessera/errors';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const mod = request.nextUrl.searchParams.get('modality');
  const modality: CaptureModality | null =
    mod === 'video' || mod === 'photo' ? mod : null;
  const includeAll =
    (user.role === 'admin' || user.role === 'gestor') &&
    request.nextUrl.searchParams.get('all') === '1';

  const sql = getDb();
  const specialists = await listCaptureSpecialists(sql, modality, includeAll);
  return NextResponse.json({ specialists });
}

export async function PATCH(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || (user.role !== 'admin' && user.role !== 'gestor')) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const profileId = typeof body?.profileId === 'string' ? body.profileId.trim() : '';
  if (!isUuid(profileId)) {
    return NextResponse.json({ error: 'Colaborador inválido.' }, { status: 400 });
  }

  const canVideo = false; // elegibilidade vem da tag do Tessera; mantido só por compatibilidade de schema
  const canPhoto = false;
  const isActive = body?.isActive === undefined ? true : Boolean(body.isActive);
  const bioShort =
    typeof body?.bioShort === 'string' ? body.bioShort.trim().slice(0, 140) || null : null;

  const sql = getDb();
  await ensureBookingCaptureSchema(sql);

  await sql`
    INSERT INTO public.booking_capture_specialists (
      profile_id, can_video, can_photo, bio_short, is_active, updated_at
    ) VALUES (
      ${profileId}::uuid, ${canVideo}, ${canPhoto}, ${bioShort}, ${isActive}, NOW()
    )
    ON CONFLICT (profile_id) DO UPDATE SET
      can_video = EXCLUDED.can_video,
      can_photo = EXCLUDED.can_photo,
      bio_short = EXCLUDED.bio_short,
      is_active = EXCLUDED.is_active,
      updated_at = NOW()
  `;

  const updated = await listCaptureSpecialists(sql, null, true);
  const specialist = updated.find(s => s.id === profileId) || null;
  return NextResponse.json({ specialist });
}
