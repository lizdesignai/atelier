// src/app/api/tessera/team/hire/route.ts
// Contratação oficial de colaboradores no Tessera com provisionamento atômico,
// RBAC estrito e registro em auditoria.

import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { hashPassword } from '@/lib/auth';
import { buildAppLikeEmail, sendEmailSafely } from '@/lib/resend';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { conflict, readJson, toResponse } from '@/lib/tessera/errors';
import { escapeHtml, parseHireMemberInput } from '@/lib/tessera/hireMember';
import { OVERHEAD_DEFAULT } from '@/lib/tessera/intelligenceTypes';
import { sqlClient } from '@/lib/tessera/itemQueries';
import { DEFAULT_MEMBER_WORK_PROFILE } from '@/lib/tessera/workProfile';

function isUniqueEmailViolation(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  return code === '23505';
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const input = parseHireMemberInput(body, auth.user.role);
    const sql = sqlClient();

    const existingRows = await sql.query(
      `SELECT id, nome, email, COALESCE(contract_status, 'active') AS contract_status
         FROM public.profiles
        WHERE LOWER(email) = $1::text
        LIMIT 1;`,
      [input.email],
    );

    if (existingRows.length > 0) {
      const existing = existingRows[0] as { nome?: string | null; contract_status?: string };
      if (existing.contract_status === 'dismissed') {
        throw conflict(
          `Este e-mail pertence a um colaborador desligado (${existing.nome || input.email}). Você pode reativá-lo na aba Desligados.`,
          'dismissed_member',
        );
      }
      throw conflict('Este e-mail já está cadastrado no sistema.', 'email_exists');
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(input.password);
    const empresa = input.role === 'contador' ? 'Atelier Contabilidade' : 'Atelier Equipe';
    const baseSalary =
      input.compensation && input.compensation.monthly_fixed_value > 0
        ? input.compensation.monthly_fixed_value
        : null;

    try {
      await sql.query(
        `INSERT INTO public.profiles (
           id, email, nome, role, empresa, cargo, telefone,
           base_salary, deadline_buffer_days, contract_status, skills, password_hash, created_at
         )
         VALUES (
           $1::uuid, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text,
           $8::numeric, $9::int, 'active', $10::text[], $11::text, NOW()
         );`,
        [
          userId,
          input.email,
          input.nome,
          input.role,
          empresa,
          input.cargo,
          input.telefone,
          baseSalary,
          input.deadline_buffer_days,
          input.skills,
          passwordHash,
        ],
      );
    } catch (insertErr) {
      if (isUniqueEmailViolation(insertErr)) {
        throw conflict('Este e-mail já está cadastrado no sistema.', 'email_exists');
      }
      throw insertErr;
    }

    if (input.role !== 'contador') {
      const settingsPayload: Record<string, unknown> = {
        work_profile: {
          ...DEFAULT_MEMBER_WORK_PROFILE,
          max_wip: input.max_wip,
          work_days: input.work_days,
        },
      };
      if (input.compensation) {
        settingsPayload.compensation = input.compensation;
      }
      if (input.capture.photo || input.capture.video) {
        settingsPayload.capture = input.capture;
      }

      await sql.query(
        `INSERT INTO public.tessera_memberships (
           organization_id, user_id, role, weekly_capacity_hours, skills, settings
         )
         VALUES ($1::uuid, $2::uuid, $3::text, $4::numeric, $5::text[], $6::jsonb)
         ON CONFLICT (organization_id, user_id) DO UPDATE
           SET role = EXCLUDED.role,
               weekly_capacity_hours = EXCLUDED.weekly_capacity_hours,
               skills = EXCLUDED.skills,
               settings = COALESCE(public.tessera_memberships.settings, '{}'::jsonb) || EXCLUDED.settings,
               updated_at = NOW();`,
        [
          auth.organization.id,
          userId,
          input.role,
          input.weekly_capacity_hours,
          input.skills,
          JSON.stringify(settingsPayload),
        ],
      );

      try {
        await sql.query(
          `INSERT INTO public.team_performance (
             user_id, exp_points, level_name, total_tasks_completed, avg_tnps
           )
           VALUES ($1::uuid, 0, 'Aprendiz do Cofre', 0, 10.0)
           ON CONFLICT (user_id) DO NOTHING;`,
          [userId],
        );
      } catch (perfErr) {
        console.warn('[tessera/team/hire] team_performance init warning:', perfErr);
      }

      if (
        input.compensation &&
        (input.compensation.monthly_fixed_value > 0 || input.compensation.hourly_rate_override != null)
      ) {
        const monthlySalary =
          input.compensation.monthly_fixed_value > 0 ? input.compensation.monthly_fixed_value : null;
        await sql.query(
          `INSERT INTO public.fin_cost_rates (
             user_id, role_name, hourly_rate, monthly_base_salary, overhead_multiplier, effective_from
           )
           VALUES ($1::uuid, $2::text, $3::numeric, $4::numeric, $5::numeric, CURRENT_DATE);`,
          [userId, input.role, input.compensation.hourly_rate_override, monthlySalary, OVERHEAD_DEFAULT],
        );
      }
    }

    try {
      await sql.query(
        `INSERT INTO public.tessera_audit_events (
           organization_id, entity_type, entity_id, action, actor_id, changes
         )
         VALUES ($1::uuid, 'team_member', $2::uuid, 'hired', $3::uuid, $4::jsonb);`,
        [
          auth.organization.id,
          userId,
          auth.user.id,
          JSON.stringify({
            role: input.role,
            cargo: input.cargo,
            weekly_capacity_hours: input.weekly_capacity_hours,
            contract_model: input.compensation?.contract_model ?? null,
          }),
        ],
      );
    } catch (auditErr) {
      console.warn('[tessera/team/hire] audit warning:', auditErr);
    }

    let emailSent = false;
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      try {
        const resend = new Resend(resendApiKey);
        const loginUrl = `${(process.env.NEXT_PUBLIC_FRONTEND_URL || 'https://atelier.studioveronna.com.br').replace(/\/$/, '')}/login`;
        const safeName = escapeHtml(input.nome);
        const safeEmail = escapeHtml(input.email);
        const safePassword = escapeHtml(input.password);
        const html = buildAppLikeEmail(
          '✦',
          'Bem-vindo ao Atelier',
          `<p>Olá, <strong>${safeName}</strong>!</p>
           <p>Seu acesso ao Atelier está liberado. Utilize as credenciais abaixo para entrar:</p>
           <div style="background-color: #f9f9f9; padding: 14px 18px; border-radius: 12px; margin: 18px 0; border: 1px solid #f0f0f0;">
             <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>E-mail:</strong> ${safeEmail}</p>
             <p style="margin: 0; font-size: 14px;"><strong>Senha inicial:</strong> ${safePassword}</p>
           </div>
           <p style="font-size: 12px; color: #71717a; margin-top: 12px;">Recomendamos alterar sua senha no primeiro acesso nas configurações da conta.</p>`,
          'Acessar Meu Painel',
          loginUrl,
        );
        const result = await sendEmailSafely(resend, input.email, 'Seu Acesso ao Atelier', html, 'Tessera Hire');
        const wasSkipped = 'skipped' in result && Boolean(result.skipped);
        emailSent = !result.error && !wasSkipped;
      } catch (emailErr) {
        console.warn('[tessera/team/hire] email warning:', emailErr);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        user: {
          id: userId,
          nome: input.nome,
          email: input.email,
          role: input.role,
          cargo: input.cargo,
          telefone: input.telefone,
          weekly_capacity_hours: input.weekly_capacity_hours,
          skills: input.skills,
        },
        defaultPassword: input.password,
        email_sent: emailSent,
      },
      { status: 201 },
    );
  } catch (error) {
    return toResponse(error, 'team/hire');
  }
}
