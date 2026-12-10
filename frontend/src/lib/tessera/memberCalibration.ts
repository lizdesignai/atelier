// src/lib/tessera/memberCalibration.ts
// Calibração de capacidade semanal, buffer de prazo, skills e taxa-hora por membro.
import { badRequest, forbidden, isUuid } from './errors';
import { sqlClient } from './itemQueries';
import { can } from '@/lib/rbac';
import { OVERHEAD_DEFAULT, type UpdateMemberCalibrationInput } from './intelligenceTypes';

/**
 * Permite ajustar Capacidade Semanal, Skills e Buffer (gestor/admin)
 * e Taxa de Custo-Hora em `fin_cost_rates` (apenas admin).
 */
export async function updateMemberCalibration(
  orgId: string,
  viewerRole: string,
  input: UpdateMemberCalibrationInput,
) {
  if (!isUuid(input.user_id)) throw badRequest('user_id inválido.');
  const sql = sqlClient();

  const memberRows = await sql.query(
    `SELECT id, role FROM public.profiles WHERE id = $1::uuid LIMIT 1;`,
    [input.user_id],
  );
  if (!memberRows.length) throw badRequest('Membro não encontrado.');
  const targetRole = memberRows[0].role as string;

  let skills: string[] | undefined;
  if (input.skills !== undefined) {
    if (!Array.isArray(input.skills)) throw badRequest('skills deve ser uma lista de especialidades.');
    skills = Array.from(
      new Set(
        input.skills
          .filter((skill): skill is string => typeof skill === 'string')
          .map(skill => skill.trim().toLowerCase())
          .filter(skill => skill.length >= 2 && skill.length <= 60),
      ),
    ).slice(0, 20);
  }

  if (input.weekly_capacity_hours !== undefined || skills !== undefined) {
    const cap = input.weekly_capacity_hours === undefined ? null : Number(input.weekly_capacity_hours);
    if (cap !== null && (!Number.isFinite(cap) || cap < 5 || cap > 60)) {
      throw badRequest('weekly_capacity_hours deve estar entre 5 e 60 horas.');
    }
    await sql.query(
      `INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours, skills)
       VALUES ($1::uuid, $2::uuid, $3::text, COALESCE($4::numeric, 30), COALESCE($5::text[], ARRAY[]::text[]))
       ON CONFLICT (organization_id, user_id) DO UPDATE
         SET weekly_capacity_hours = COALESCE($4::numeric, public.tessera_memberships.weekly_capacity_hours),
             skills = COALESCE($5::text[], public.tessera_memberships.skills), updated_at = NOW();`,
      [
        orgId,
        input.user_id,
        targetRole === 'admin' ? 'admin' : targetRole === 'gestor' ? 'gestor' : 'colaborador',
        cap,
        skills,
      ],
    );
  }

  if (input.deadline_buffer_days !== undefined) {
    const buf = Number(input.deadline_buffer_days);
    if (!Number.isInteger(buf) || buf < 0 || buf > 10) {
      throw badRequest('deadline_buffer_days deve ser um inteiro de 0 a 10.');
    }
    await sql.query(
      `UPDATE public.profiles SET deadline_buffer_days = $2::int WHERE id = $1::uuid;`,
      [input.user_id, buf],
    );
  }

  if (input.hourly_cost_rate !== undefined || input.monthly_base_salary !== undefined) {
    if (!can(viewerRole, 'view_individual_salaries')) {
      throw forbidden('Apenas administradores podem calibrar custos salariais e taxas-hora.');
    }
    const rate =
      input.hourly_cost_rate !== undefined && input.hourly_cost_rate !== ''
        ? Number(input.hourly_cost_rate)
        : null;
    const salary =
      input.monthly_base_salary !== undefined && input.monthly_base_salary !== ''
        ? Number(input.monthly_base_salary)
        : null;

    if (rate !== null && (!Number.isFinite(rate) || rate < 10 || rate > 1000)) {
      throw badRequest('hourly_cost_rate deve estar entre R$ 10 e R$ 1.000.');
    }
    if (salary !== null && (!Number.isFinite(salary) || salary < 0 || salary > 100000)) {
      throw badRequest('monthly_base_salary inválido.');
    }

    if (salary !== null) {
      await sql.query(`UPDATE public.profiles SET base_salary = $2::numeric WHERE id = $1::uuid;`, [
        input.user_id,
        salary,
      ]);
    }

    if (rate !== null || salary !== null) {
      await sql.query(
        `UPDATE public.fin_cost_rates
            SET effective_to = CURRENT_DATE - 1
          WHERE user_id = $1::uuid AND effective_to IS NULL;`,
        [input.user_id],
      );
      await sql.query(
        `INSERT INTO public.fin_cost_rates (user_id, role_name, hourly_rate, monthly_base_salary, overhead_multiplier, effective_from)
         VALUES ($1::uuid, $2::text, $3::numeric, $4::numeric, $5::numeric, CURRENT_DATE);`,
        [input.user_id, targetRole, rate, salary, OVERHEAD_DEFAULT],
      );
    }
  }

  return { ok: true };
}
