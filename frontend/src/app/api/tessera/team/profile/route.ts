import { NextRequest, NextResponse } from 'next/server';
import { can } from '@/lib/rbac';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';
import {
  resolveMemberCompensation,
  sanitizeMemberCompensation,
  type MemberCompensationConfig,
} from '@/lib/tessera/memberCompensation';
import { updateMemberCalibration } from '@/lib/tessera/tesseraIntelligence';
import { resolveMemberWorkProfile, sanitizeWorkProfilePatch } from '@/lib/tessera/workProfile';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const includeDismissed = request.nextUrl.searchParams.get('include_dismissed') === 'true';
    const sql = sqlClient();
    const canViewSalaries = can(auth.user.role, 'view_individual_salaries');

    const [memberRows, projectRows, clientRows] = await Promise.all([
      sql.query(
        `SELECT
           p.id,
           COALESCE(p.nome, p.email, 'Membro') AS name,
           p.role,
           p.cargo,
           p.avatar_url,
           COALESCE(p.contract_status, 'active') AS contract_status,
           COALESCE(p.deadline_buffer_days, 0)::int AS deadline_buffer_days,
           COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
           COALESCE(m.skills, ARRAY[]::text[]) AS skills,
           COALESCE(m.settings, '{}'::jsonb) AS settings,
           cr.hourly_rate AS hourly_cost_rate,
           cr.monthly_base_salary
         FROM public.profiles p
         LEFT JOIN public.tessera_memberships m ON m.organization_id = $1::uuid AND m.user_id = p.id
         LEFT JOIN LATERAL (
           SELECT hourly_rate, monthly_base_salary
           FROM public.fin_cost_rates f
           WHERE f.user_id = p.id AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
           ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC
           LIMIT 1
         ) cr ON TRUE
         WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
           AND ($2::boolean = TRUE OR COALESCE(p.contract_status, 'active') <> 'dismissed')
         ORDER BY name ASC;`,
        [auth.organization.id, includeDismissed],
      ),
      sql.query(
        `SELECT
           pr.id,
           pr.client_id,
           COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto Ativo') AS title,
           COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Cliente') AS client_name,
           COALESCE(pr.service_type, pr.type, 'idv') AS service_type
         FROM public.projects pr
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         WHERE pr.status NOT IN ('archived', 'canceled', 'cancelled', 'delivered', 'completed')
         ORDER BY title ASC
         LIMIT 150;`,
      ),
      sql.query(
        `SELECT DISTINCT
           pc.id,
           COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pc.email, 'Cliente') AS name
         FROM public.profiles pc
         WHERE pc.role = 'client'
            OR EXISTS (SELECT 1 FROM public.projects pr WHERE pr.client_id = pc.id)
         ORDER BY name ASC
         LIMIT 150;`,
      ),
    ]);

    const members = (memberRows as any[]).map(row => ({
      id: String(row.id),
      name: String(row.name),
      role: String(row.role),
      cargo: row.cargo ? String(row.cargo) : null,
      avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      contract_status: String(row.contract_status || 'active'),
      hr: row.settings?.hr || null,
      deadline_buffer_days: Number(row.deadline_buffer_days) || 0,
      weekly_capacity_hours: Number(row.weekly_capacity_hours) || 30,
      skills: Array.isArray(row.skills) ? row.skills : [],
      work_profile: resolveMemberWorkProfile(row.settings),
      ...(canViewSalaries
        ? {
            hourly_cost_rate: row.hourly_cost_rate != null ? Number(row.hourly_cost_rate) : null,
            monthly_base_salary: row.monthly_base_salary != null ? Number(row.monthly_base_salary) : null,
            compensation: resolveMemberCompensation(
              row.settings,
              row.monthly_base_salary != null ? Number(row.monthly_base_salary) : null,
              row.hourly_cost_rate != null ? Number(row.hourly_cost_rate) : null,
            ),
          }
        : {}),
    }));

    return NextResponse.json({
      viewer_role: auth.user.role,
      can_view_salaries: canViewSalaries,
      members,
      projects: (projectRows as any[]).map(p => ({
        id: String(p.id),
        client_id: p.client_id ? String(p.client_id) : null,
        title: String(p.title),
        client_name: String(p.client_name),
        service_type: String(p.service_type),
      })),
      clients: (clientRows as any[]).map(c => ({
        id: String(c.id),
        name: String(c.name),
      })),
    });
  } catch (error) {
    return toResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const userId = body.user_id;
    if (!isUuid(userId)) throw badRequest('user_id inválido.');

    const sql = sqlClient();
    const existingRows = await sql.query(
      `SELECT p.id, p.role, COALESCE(m.settings, '{}'::jsonb) AS settings
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships m ON m.organization_id = $1::uuid AND m.user_id = p.id
       WHERE p.id = $2::uuid
       LIMIT 1;`,
      [auth.organization.id, userId],
    );
    if (!existingRows.length) throw badRequest('Colaborador não encontrado.');

    const targetRole = String(existingRows[0].role || 'colaborador');
    const membershipRole = targetRole === 'admin' ? 'admin' : targetRole === 'gestor' ? 'gestor' : 'colaborador';

    const currentProfile = resolveMemberWorkProfile(existingRows[0].settings);
    const profilePatch = sanitizeWorkProfilePatch(body.work_profile ?? body);
    const restrictedSet = new Set(profilePatch.restricted_project_ids ?? currentProfile.restricted_project_ids);
    const nextProfile = {
      ...currentProfile,
      ...profilePatch,
      assigned_project_ids: (profilePatch.assigned_project_ids ?? currentProfile.assigned_project_ids)
        .filter(id => !restrictedSet.has(id)),
    };

    let skills: string[] | null = null;
    if (body.skills !== undefined) {
      if (!Array.isArray(body.skills)) throw badRequest('skills deve ser uma lista.');
      skills = Array.from(
        new Set(
          body.skills
            .filter((s): s is string => typeof s === 'string')
            .map(s => s.trim().toLowerCase())
            .filter(s => s.length >= 2 && s.length <= 60),
        ),
      ).slice(0, 20);
    }

    let weeklyCapacity: number | null = null;
    if (body.weekly_capacity_hours !== undefined) {
      const parsed = Number(body.weekly_capacity_hours);
      if (!Number.isFinite(parsed) || parsed < 5 || parsed > 60) {
        throw badRequest('A capacidade semanal deve ficar entre 5 e 60 horas.');
      }
      weeklyCapacity = parsed;
    }

    let compensationPatch: MemberCompensationConfig | null = null;
    if (body.compensation !== undefined && can(auth.user.role, 'view_individual_salaries')) {
      compensationPatch = sanitizeMemberCompensation(body.compensation);
    }

    const settingsPatch: Record<string, unknown> = { work_profile: nextProfile };
    if (compensationPatch) settingsPatch.compensation = compensationPatch;

    await sql.query(
      `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, skills, settings)
       VALUES ($1::uuid, $2::uuid, $3::text, COALESCE($4::numeric, 30), COALESCE($5::text[], ARRAY[]::text[]), $6::jsonb)
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET weekly_capacity_hours = COALESCE($4::numeric, public.tessera_memberships.weekly_capacity_hours),
             skills = COALESCE($5::text[], public.tessera_memberships.skills),
             settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || $6::jsonb,
             updated_at = NOW();`,
      [auth.organization.id, userId, membershipRole, weeklyCapacity, skills, JSON.stringify(settingsPatch)],
    );

    const effectiveSalary =
      body.monthly_base_salary !== undefined
        ? body.monthly_base_salary
        : compensationPatch && compensationPatch.monthly_fixed_value > 0
          ? compensationPatch.monthly_fixed_value
          : undefined;
    const effectiveRate =
      body.hourly_cost_rate !== undefined
        ? body.hourly_cost_rate
        : compensationPatch?.hourly_rate_override != null
          ? compensationPatch.hourly_rate_override
          : undefined;

    if (
      body.deadline_buffer_days !== undefined
      || effectiveRate !== undefined
      || effectiveSalary !== undefined
    ) {
      await updateMemberCalibration(auth.organization.id, auth.user.role, {
        user_id: userId,
        deadline_buffer_days: body.deadline_buffer_days,
        hourly_cost_rate: effectiveRate,
        monthly_base_salary: effectiveSalary,
      });
    }

    return NextResponse.json({
      ok: true,
      work_profile: nextProfile,
      ...(compensationPatch ? { compensation: compensationPatch } : {}),
    });
  } catch (error) {
    return toResponse(error);
  }
}
