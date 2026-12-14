import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';

/**
 * Tag de captação do colaborador (fonte única de elegibilidade).
 * Guardada em tessera_memberships.settings.capture = { photo, video }.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);
    const userId = request.nextUrl.searchParams.get('user_id');
    if (!isUuid(userId)) throw badRequest('user_id inválido.');
    const rows = await sqlClient().query(
      `SELECT COALESCE(settings->'capture', '{}'::jsonb) AS capture
         FROM public.tessera_memberships
        WHERE organization_id = $1::uuid AND user_id = $2::uuid LIMIT 1;`,
      [auth.organization.id, userId],
    );
    const capture = (rows[0] as { capture?: { photo?: boolean; video?: boolean } } | undefined)?.capture || {};
    return NextResponse.json({ photo: capture.photo === true, video: capture.video === true });
  } catch (error) {
    return toResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);
    const body = await readJson(request);
    if (!isUuid(body.user_id)) throw badRequest('user_id inválido.');
    const capture = { photo: body.photo === true, video: body.video === true };

    const sql = sqlClient();
    const profile = await sql.query(
      `SELECT role FROM public.profiles WHERE id = $1::uuid LIMIT 1;`,
      [body.user_id],
    );
    const role = (profile[0] as { role?: string } | undefined)?.role;
    if (!role || !['admin', 'gestor', 'colaborador'].includes(role)) {
      throw badRequest('Colaborador não encontrado.');
    }
    await sql.query(
      `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, settings)
       VALUES ($1::uuid, $2::uuid, $3::text, 30, jsonb_build_object('capture', $4::jsonb))
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || jsonb_build_object('capture', $4::jsonb),
             updated_at = NOW();`,
      [auth.organization.id, body.user_id, role, JSON.stringify(capture)],
    );
    return NextResponse.json({ ok: true, ...capture });
  } catch (error) {
    return toResponse(error);
  }
}
