// src/lib/tessera/operationalSnapshot.ts
// Fonte SQL única no servidor para leitura de equipe, capacidade planejada,
// WIP ativo e catálogo de projetos ativos do Tessera (ADR-04).
import { attachClientTagsToItems, sqlClient } from './itemQueries';
import { resolveMemberCompensation, type MemberCompensationConfig } from './memberCompensation';
import type { ClientTagSummary } from './types';
import {
  getActiveAbsence,
  resolveMemberWorkProfile,
  type MemberWorkProfile,
} from './workProfile';

export interface OrgTeamMemberSnapshot {
  id: string;
  name: string;
  role: string;
  cargo: string | null;
  avatar_url: string | null;
  base_salary: number | null;
  deadline_buffer_days: number;
  skills: string[];
  weekly_capacity_hours: number;
  work_profile: MemberWorkProfile;
  compensation: MemberCompensationConfig;
  is_absent_today: boolean;
  absence_label: string | null;
  planned_minutes: number;
  planned_utilization_pct: number;
  active_wip: number;
  open_items_count: number;
  overdue_items_count: number;
  in_progress_now: number;
}

export interface ActiveProjectSnapshot {
  id: string;
  client_id: string | null;
  title: string;
  client_name: string;
  client_avatar?: string | null;
  client_tags?: ClientTagSummary[];
  service_type: string;
  package_label: string;
  stage_label: string;
  financial_value: number;
  target_due_date: string | null;
}

const numberOf = (value: unknown) => Math.max(0, Number(value) || 0);

export function computePlannedUtilizationPct(plannedMinutes: number, weeklyCapacityHours: number): number {
  const capMinutes = Math.max(1, (numberOf(weeklyCapacityHours) || 30) * 60);
  return Math.round((numberOf(plannedMinutes) / capMinutes) * 100);
}

/**
 * Carrega o snapshot canônico da equipe ativa com capacidade semanal, perfil operacional,
 * carga planejada (7 dias / em andamento) e contadores de WIP e atraso.
 */
export async function loadOrgTeamSnapshot(orgId: string, now = new Date()): Promise<OrgTeamMemberSnapshot[]> {
  const sql = sqlClient();
  const rows = await sql.query(
    `WITH item_stats AS (
       SELECT
         owner_id,
         COALESCE(SUM(COALESCE(estimate_minutes, 60)) FILTER (
           WHERE status_id IN ('in_progress', 'internal_review', 'client_approval')
              OR internal_due_at IS NULL
              OR internal_due_at <= NOW() + INTERVAL '7 days'
         ), 0)::int AS planned_minutes,
         COUNT(*) FILTER (WHERE status_id IN ('in_progress', 'internal_review'))::int AS active_wip,
         COUNT(*)::int AS open_items_count,
         COUNT(*) FILTER (WHERE COALESCE(internal_due_at, due_at) < NOW())::int AS overdue_items_count,
         COUNT(*) FILTER (WHERE status_id = 'in_progress')::int AS in_progress_now
       FROM public.tessera_work_items
       WHERE organization_id = $1::uuid
         AND archived_at IS NULL
         AND status_id NOT IN ('done', 'canceled')
         AND owner_id IS NOT NULL
       GROUP BY owner_id
     )
     SELECT
       p.id,
       COALESCE(p.nome, p.email, 'Membro') AS name,
       COALESCE(p.role, 'colaborador') AS role,
       p.cargo,
       p.avatar_url,
       p.base_salary,
       COALESCE(p.deadline_buffer_days, 0)::int AS deadline_buffer_days,
       COALESCE(m.skills, ARRAY[]::text[]) AS skills,
       COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
       COALESCE(m.settings, '{}'::jsonb) AS settings,
       COALESCE(s.planned_minutes, 0)::int AS planned_minutes,
       COALESCE(s.active_wip, 0)::int AS active_wip,
       COALESCE(s.open_items_count, 0)::int AS open_items_count,
       COALESCE(s.overdue_items_count, 0)::int AS overdue_items_count,
       COALESCE(s.in_progress_now, 0)::int AS in_progress_now
     FROM public.profiles p
     LEFT JOIN public.tessera_memberships m
       ON m.organization_id = $1::uuid AND m.user_id = p.id
     LEFT JOIN item_stats s ON s.owner_id = p.id
     WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
       AND COALESCE(p.contract_status, 'active') <> 'dismissed'
     ORDER BY name ASC;`,
    [orgId],
  );

  return (rows as any[]).map(row => {
    const weekly_capacity_hours = numberOf(row.weekly_capacity_hours) || 30;
    const planned_minutes = numberOf(row.planned_minutes);
    const work_profile = resolveMemberWorkProfile(row.settings);
    const activeAbsence = getActiveAbsence(work_profile, now);

    return {
      id: String(row.id),
      name: String(row.name),
      role: String(row.role),
      cargo: row.cargo ? String(row.cargo) : null,
      avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      base_salary: row.base_salary != null ? Number(row.base_salary) : null,
      deadline_buffer_days: numberOf(row.deadline_buffer_days),
      skills: Array.isArray(row.skills) ? row.skills : [],
      weekly_capacity_hours,
      work_profile,
      compensation: resolveMemberCompensation(row.settings),
      is_absent_today: activeAbsence !== null,
      absence_label: activeAbsence ? `${activeAbsence.reason} (até ${activeAbsence.end_date})` : null,
      planned_minutes,
      planned_utilization_pct: computePlannedUtilizationPct(planned_minutes, weekly_capacity_hours),
      active_wip: numberOf(row.active_wip),
      open_items_count: numberOf(row.open_items_count),
      overdue_items_count: numberOf(row.overdue_items_count),
      in_progress_now: numberOf(row.in_progress_now),
    };
  });
}

/**
 * Carrega o catálogo canônico de projetos ativos (IDV, O Mapa, Retainers Instagram).
 */
export async function loadActiveProjectsSnapshot(): Promise<ActiveProjectSnapshot[]> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT
       pr.id,
       pr.client_id,
       COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto Ativo') AS title,
       COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Cliente') AS client_name,
       pc.avatar_url AS client_avatar,
       COALESCE(pr.service_type, pr.type, 'idv') AS service_type,
       COALESCE(pr.type, pr.service_type, 'Plano') AS package_label,
       COALESCE(pr.idv_phase, pr.fase, pr.phase, 'Em Produção') AS stage_label,
       COALESCE(GREATEST(pr.financial_value, 0), 0)::numeric AS financial_value,
       COALESCE(pr.delivery_target_date, pr.deadline, pr.data_limite) AS target_due_date
     FROM public.projects pr
     LEFT JOIN public.profiles pc ON pc.id = pr.client_id
     WHERE pr.status NOT IN ('archived', 'canceled', 'cancelled', 'delivered', 'completed')
     ORDER BY pr.financial_value DESC NULLS LAST, title ASC
     LIMIT 150;`,
  );

  const mapped: ActiveProjectSnapshot[] = (rows as any[]).map(p => ({
    id: String(p.id),
    client_id: p.client_id ? String(p.client_id) : null,
    title: String(p.title),
    client_name: String(p.client_name),
    client_avatar: p.client_avatar ? String(p.client_avatar) : null,
    service_type: String(p.service_type),
    package_label: String(p.package_label),
    stage_label: String(p.stage_label),
    financial_value: Number(p.financial_value || 0),
    target_due_date: p.target_due_date ? String(p.target_due_date) : null,
  }));

  return attachClientTagsToItems(mapped);
}
