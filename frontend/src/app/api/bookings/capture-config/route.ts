import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { ensureBookingCaptureSchema, listCaptureSpecialists } from '@/lib/bookings/captureSchema';
import { listOpenCollectiveSessions } from '@/lib/bookings/collective';
import { resolveDefaultStudioStaffId } from '@/lib/bookings/service';
import { getDb } from '@/lib/db';

/**
 * Cliente: o que a Agenda oferece agora.
 * - tipos: só os habilitados no admin E com ao menos um colaborador tagueado e disponível;
 * - coletiva: só aparece se existir evento aberto.
 */
export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  try {
    const sql = getDb();
    await ensureBookingCaptureSchema(sql);
    const [cfg] = (await sql`SELECT photo_enabled, video_enabled FROM booking_capture_config WHERE id = 1`) as Array<{
      photo_enabled: boolean;
      video_enabled: boolean;
    }>;
    const staff = await listCaptureSpecialists(sql, null);
    // Enquanto ninguém tiver tag no Tessera, a Agenda não fica bloqueada: a direção designa o responsável.
    const anyTagged = (await listCaptureSpecialists(sql, null, true)).some((s) => s.tag_photo || s.tag_video);
    const photo = (cfg?.photo_enabled ?? true) && (!anyTagged || staff.some((s) => s.can_photo));
    const video = (cfg?.video_enabled ?? true) && (!anyTagged || staff.some((s) => s.can_video));
    const sessions = await listOpenCollectiveSessions(user.sub);
    const defaultId = await resolveDefaultStudioStaffId();
    const defaultRow = defaultId
      ? ((await sql`SELECT nome FROM profiles WHERE id = ${defaultId}::uuid LIMIT 1`) as Array<{ nome?: string | null }>)
      : [];
    return NextResponse.json({
      defaultStaffName: defaultRow[0]?.nome || null,
      types: { photo, video },
      config: { photo: cfg?.photo_enabled ?? true, video: cfg?.video_enabled ?? true },
      collectiveOpen: sessions.length > 0,
    });
  } catch (error) {
    console.error('[capture-config] get', error);
    return NextResponse.json({ error: 'Não foi possível carregar a Agenda.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUser();
  if (!user || !['admin', 'gestor'].includes(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  await sql`
    UPDATE booking_capture_config
       SET photo_enabled = ${body.photo !== false}, video_enabled = ${body.video !== false}, updated_at = NOW()
     WHERE id = 1
  `;
  return NextResponse.json({ ok: true });
}
