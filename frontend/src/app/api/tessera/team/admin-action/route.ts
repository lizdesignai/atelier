import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';
import {
  ABSENCE_CATEGORY_LABELS,
  resolveMemberWorkProfile,
  sanitizeWorkProfilePatch,
  type MemberAbsenceCategory,
} from '@/lib/tessera/workProfile';

type AdminAction = 'dismiss' | 'reactivate' | 'schedule_absence' | 'remove_absence';

const ALLOWED_ACTIONS = new Set<AdminAction>([
  'dismiss',
  'reactivate',
  'schedule_absence',
  'remove_absence',
]);

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const action = body.action as AdminAction;
    const userId = body.user_id;

    if (!ALLOWED_ACTIONS.has(action)) {
      throw badRequest('Ação administrativa inválida.');
    }
    if (!isUuid(userId)) {
      throw badRequest('user_id inválido.');
    }

    const sql = sqlClient();
    const existingRows = await sql.query(
      `SELECT p.id, p.role, COALESCE(p.contract_status, 'active') AS contract_status,
              COALESCE(m.settings, '{}'::jsonb) AS settings
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships m
         ON m.organization_id = $1::uuid AND m.user_id = p.id
       WHERE p.id = $2::uuid
       LIMIT 1;`,
      [auth.organization.id, userId],
    );

    const member = existingRows[0] as
      | { id: string; role: string; contract_status: string; settings: Record<string, unknown> }
      | undefined;
    if (!member) throw badRequest('Colaborador não encontrado.');

    const targetRole = member.role === 'admin' ? 'admin' : member.role === 'gestor' ? 'gestor' : 'colaborador';

    if (action === 'dismiss') {
      if (userId === auth.user.id) {
        throw badRequest('Você não pode desligar a sua própria conta.');
      }
      const reason = typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 300)
        : 'Desligamento administrativo';
      const effectiveDate = typeof body.effective_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.effective_date)
        ? body.effective_date
        : new Date().toISOString().slice(0, 10);

      // Revoga acesso e remove da lista ativa sem reescrever histórico ou demandas abertas (realocação manual).
      await sql.query(
        `UPDATE public.profiles SET contract_status = 'dismissed' WHERE id = $1::uuid;`,
        [userId],
      );

      const hrMeta = {
        dismissed_at: effectiveDate,
        dismissal_reason: reason,
        dismissed_by: auth.user.id,
      };
      await sql.query(
        `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, settings)
         VALUES ($1::uuid, $2::uuid, $3::text, 30, jsonb_build_object('hr', $4::jsonb))
         ON CONFLICT (organization_id, user_id) DO UPDATE
           SET settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || jsonb_build_object('hr', $4::jsonb),
               updated_at = NOW();`,
        [auth.organization.id, userId, targetRole, JSON.stringify(hrMeta)],
      );

      return NextResponse.json({ ok: true, action, contract_status: 'dismissed', hr: hrMeta });
    }

    if (action === 'reactivate') {
      await sql.query(
        `UPDATE public.profiles SET contract_status = 'active' WHERE id = $1::uuid;`,
        [userId],
      );
      await sql.query(
        `UPDATE public.tessera_memberships
         SET settings = COALESCE(settings, '{}'::jsonb) - 'hr', updated_at = NOW()
         WHERE organization_id = $1::uuid AND user_id = $2::uuid;`,
        [auth.organization.id, userId],
      );
      return NextResponse.json({ ok: true, action, contract_status: 'active' });
    }

    const currentProfile = resolveMemberWorkProfile(member.settings);

    if (action === 'schedule_absence') {
      const category = (typeof body.category === 'string' ? body.category : 'ferias') as MemberAbsenceCategory;
      const defaultReason = ABSENCE_CATEGORY_LABELS[category] || 'Ausência programada';
      const reason = typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 120)
        : defaultReason;

      const patch = sanitizeWorkProfilePatch({
        absences: [
          ...currentProfile.absences,
          {
            id: `abs-${Date.now().toString(36)}`,
            start_date: body.start_date,
            end_date: body.end_date,
            category,
            reason,
          },
        ],
      });

      const nextProfile = { ...currentProfile, absences: patch.absences ?? currentProfile.absences };
      if (nextProfile.absences.length === currentProfile.absences.length) {
        throw badRequest('Informe datas de início e fim válidas para a ausência.');
      }

      await sql.query(
        `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, settings)
         VALUES ($1::uuid, $2::uuid, $3::text, 30, jsonb_build_object('work_profile', $4::jsonb))
         ON CONFLICT (organization_id, user_id) DO UPDATE
           SET settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || jsonb_build_object('work_profile', $4::jsonb),
               updated_at = NOW();`,
        [auth.organization.id, userId, targetRole, JSON.stringify(nextProfile)],
      );

      return NextResponse.json({ ok: true, action, work_profile: nextProfile });
    }

    // remove_absence
    const absenceId = typeof body.absence_id === 'string' ? body.absence_id.trim() : '';
    if (!absenceId) throw badRequest('absence_id é obrigatório.');
    const nextProfile = {
      ...currentProfile,
      absences: currentProfile.absences.filter(a => a.id !== absenceId),
    };

    await sql.query(
      `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, settings)
       VALUES ($1::uuid, $2::uuid, $3::text, 30, jsonb_build_object('work_profile', $4::jsonb))
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || jsonb_build_object('work_profile', $4::jsonb),
             updated_at = NOW();`,
      [auth.organization.id, userId, targetRole, JSON.stringify(nextProfile)],
    );

    return NextResponse.json({ ok: true, action, work_profile: nextProfile });
  } catch (error) {
    return toResponse(error);
  }
}
