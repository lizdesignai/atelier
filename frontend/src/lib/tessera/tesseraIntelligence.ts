// src/lib/tessera/tesseraIntelligence.ts
// Inteligência Operacional e Financeira do Tessera (SQL nativo sobre Neon PostgreSQL):
// Substitui integralmente os clones legados que usavam NeonProxyBuilder (.or() no-op e joins removidos)
// e elimina qualquer dependência do servidor externo na Render.
import { badRequest, forbidden, isUuid } from './errors';
import { sqlClient } from './itemQueries';
import { can, isManagementRole } from '@/lib/rbac';
import {
  computeEmpiricalProjectHealth,
  computePercentiles,
  evaluateAccountEconomics,
  evaluateUtilizationZone,
  forecastRemainingBacklogDays,
  type EconomicsStatusTone,
  type PercentileStats,
} from './flowMetrics';

export type PeriodKey = 'month' | '30d' | '90d';

const DEFAULT_FALLBACK_HOURLY_COST = 65; // R$ 65/h quando nem fin_cost_rates nem base_salary estiverem preenchidos
const OVERHEAD_DEFAULT = 1.25;

export interface LiveSessionEntry {
  session_id: string;
  work_item_id: string;
  item_title: string;
  project_title: string | null;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  started_at: string;
  elapsed_minutes: number;
}

export interface WeeklyFlowPoint {
  week_start: string;
  label: string;
  completed_count: number;
  on_time_count: number;
  with_deadline_count: number;
  on_time_pct: number;
  logged_hours: number;
}

export interface ReferenceClassRow {
  type: string;
  completed_count: number;
  timed_count: number;
  avg_estimated_minutes: number;
  p50_actual_minutes: number;
  p85_actual_minutes: number;
  p50_lead_days: number;
  p85_lead_days: number;
}

export interface RetainerAccountRow {
  id: string;
  kind: 'instagram' | 'agency_wl';
  name: string;
  package_label: string;
  subclients_count: number;
  monthly_fee: number;
  hours_worked: number;
  appetite_hours: number;
  burn_pct: number;
  operational_cost: number;
  gross_margin: number;
  margin_pct: number;
  effective_hourly_rate: number | null;
  completed_period: number;
  open_items: number;
  overdue_items: number;
  diagnosis: string;
  tone: EconomicsStatusTone;
}

export interface FixedScopeProjectRow {
  id: string;
  name: string;
  service_type: string;
  stage_label: string;
  contract_fee: number;
  total_hours_logged: number;
  appetite_hours: number;
  burn_pct: number;
  accumulated_cost: number;
  accumulated_margin: number;
  margin_pct: number;
  completed_items: number;
  open_items: number;
  overdue_items: number;
  blocked_items: number;
  progress_pct: number;
  health_score: number;
  health: 'green' | 'yellow' | 'red';
  health_summary: string;
  target_due_date: string | null;
  forecast_p50_days: number;
  forecast_p85_days: number;
}

export interface WorkforceMemberRow {
  id: string;
  name: string;
  role: string;
  cargo: string | null;
  avatar_url: string | null;
  skills: string[];
  weekly_capacity_hours: number;
  deadline_buffer_days: number;
  hours_today: number;
  hours_week: number;
  hours_period: number;
  period_capacity_hours: number;
  utilization_pct: number;
  utilization_zone: 'under' | 'optimal' | 'high' | 'burnout';
  utilization_label: string;
  completed_period: number;
  on_time_pct: number | null;
  open_assigned: number;
  overdue_assigned: number;
  in_progress_now: number;
  cost_source: 'fin_cost_rates' | 'base_salary' | 'studio_default';
  /** Preenchidos exclusivamente quando viewer tem capacidade `view_individual_salaries` (admin). */
  hourly_cost_rate?: number;
  monthly_base_salary?: number | null;
}

export interface IntelligencePayload {
  period: PeriodKey;
  period_start: string;
  can_view_salaries: boolean;
  pulse: {
    live_sessions: LiveSessionEntry[];
    worked_today_minutes: number;
    worked_week_minutes: number;
    completed_today: number;
    completed_period: number;
    active_wip: number;
    in_review_qa: number;
    waiting_client: number;
    triage_inbox: number;
    on_time_pct_period: number;
    rework_items_period: number;
    lead_time_days: PercentileStats;
    littles_law_implied_days: number | null;
  };
  weekly_flow: WeeklyFlowPoint[];
  reference_classes: ReferenceClassRow[];
  retainers: {
    total_mrr: number;
    total_cost: number;
    blended_margin_pct: number;
    accounts: RetainerAccountRow[];
  };
  fixed_projects: FixedScopeProjectRow[];
  workforce: WorkforceMemberRow[];
}

function resolvePeriodStart(period: PeriodKey, now = new Date()): { start: Date; businessDays: number } {
  if (period === '90d') {
    return { start: new Date(now.getTime() - 90 * 86_400_000), businessDays: 64 };
  }
  if (period === '30d') {
    return { start: new Date(now.getTime() - 30 * 86_400_000), businessDays: 22 };
  }
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 3, 0, 0));
  // Dias úteis corridos até hoje no mês (mínimo 1 para evitar divisão por zero no dia 1)
  let bDays = 0;
  const cursor = new Date(monthStart.getTime());
  while (cursor <= now) {
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) bDays++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return { start: monthStart, businessDays: Math.max(bDays, 1) };
}

export async function getIntelligenceDashboard(
  orgId: string,
  viewerRole: string,
  period: PeriodKey = 'month',
): Promise<IntelligencePayload> {
  const sql = sqlClient();
  const now = new Date();
  const { start: periodStart, businessDays } = resolvePeriodStart(period, now);
  const periodStartIso = periodStart.toISOString();
  const canViewSalaries = can(viewerRole, 'view_individual_salaries');

  // 1. Equipe + Taxas de Custo (Cascata: fin_cost_rates ativo -> base_salary * 1.25 / (cap * 4.333) -> R$ 65/h)
  const staffRows = await sql.query(
    `SELECT
       p.id,
       COALESCE(p.nome, p.email, 'Membro') AS name,
       p.role,
       p.cargo,
       p.avatar_url,
       p.base_salary,
       COALESCE(p.deadline_buffer_days, 0)::int AS deadline_buffer_days,
       COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
       COALESCE(m.skills, ARRAY[]::text[]) AS skills,
       cr.hourly_rate AS fin_hourly_rate,
       cr.monthly_base_salary AS fin_monthly_salary,
       cr.overhead_multiplier AS fin_overhead
     FROM public.profiles p
     LEFT JOIN public.tessera_memberships m
       ON m.user_id = p.id AND m.organization_id = $1::uuid
     LEFT JOIN LATERAL (
       SELECT hourly_rate, monthly_base_salary, overhead_multiplier
         FROM public.fin_cost_rates f
        WHERE f.user_id = p.id
          AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
        ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC
        LIMIT 1
     ) cr ON TRUE
    WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
      AND COALESCE(p.contract_status, 'active') <> 'dismissed'
    ORDER BY p.nome ASC NULLS LAST;`,
    [orgId],
  );

  const memberRateMap = new Map<
    string,
    { rate: number; source: 'fin_cost_rates' | 'base_salary' | 'studio_default'; baseSalary: number | null }
  >();

  for (const s of staffRows as any[]) {
    const capWeek = Number(s.weekly_capacity_hours) || 30;
    const monthlyHours = capWeek * 4.333;
    const finHourly = Number(s.fin_hourly_rate || 0);
    const finSalary = Number(s.fin_monthly_salary || 0);
    const finOverhead = Number(s.fin_overhead || OVERHEAD_DEFAULT);
    const profSalary = Number(s.base_salary || 0);

    if (finHourly > 0) {
      memberRateMap.set(s.id, {
        rate: Number(finHourly.toFixed(2)),
        source: 'fin_cost_rates',
        baseSalary: finSalary > 0 ? finSalary : profSalary > 0 ? profSalary : null,
      });
    } else if (finSalary > 0) {
      memberRateMap.set(s.id, {
        rate: Number(((finSalary * finOverhead) / monthlyHours).toFixed(2)),
        source: 'fin_cost_rates',
        baseSalary: finSalary,
      });
    } else if (profSalary > 0) {
      memberRateMap.set(s.id, {
        rate: Number(((profSalary * OVERHEAD_DEFAULT) / monthlyHours).toFixed(2)),
        source: 'base_salary',
        baseSalary: profSalary,
      });
    } else {
      memberRateMap.set(s.id, {
        rate: DEFAULT_FALLBACK_HOURLY_COST,
        source: 'studio_default',
        baseSalary: null,
      });
    }
  }

  const allRates = Array.from(memberRateMap.values()).map(v => v.rate);
  const referenceStudioRate =
    allRates.length > 0
      ? Number((allRates.reduce((a, b) => a + b, 0) / allRates.length).toFixed(2))
      : DEFAULT_FALLBACK_HOURLY_COST;

  // 2. Consultas paralelas de Sessões Deduplicadas, Fluxo Semanal, Contas, Projetos e Equipe
  const [
    liveSessionRows,
    pulseCounterRows,
    weeklyRows,
    completedSampleRows,
    periodSessionsRows,
    allTimeProjectSessionsRows,
    projectsRows,
    agenciesRows,
    memberTaskStatsRows,
    memberSessionStatsRows,
  ] = await Promise.all([
    // 2.1 Sessões abertas neste exato segundo
    sql.query(
      `SELECT
         s.id AS session_id,
         s.work_item_id,
         w.title AS item_title,
         COALESCE(asb.name || ' · ' || ag.name, ag.name, NULLIF(TRIM(pc.empresa), ''), pc.nome) AS project_title,
         s.user_id,
         COALESCE(u.nome, 'Membro') AS user_name,
         u.avatar_url AS user_avatar,
         s.started_at,
         GREATEST(0, ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at)) / 60))::int AS elapsed_minutes
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       LEFT JOIN public.profiles u ON u.id = s.user_id
       LEFT JOIN public.projects pr ON pr.id = w.project_id
       LEFT JOIN public.profiles pc ON pc.id = pr.client_id
       LEFT JOIN public.agencies ag ON ag.id = w.agency_id
       LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
      WHERE w.organization_id = $1::uuid AND s.ended_at IS NULL
      ORDER BY s.started_at DESC;`,
      [orgId],
    ),

    // 2.2 Contadores executivos do Pulso
    sql.query(
      `SELECT
         (SELECT COALESCE(SUM(CASE WHEN ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at))/60), 480) ELSE minutes END), 0)::int
            FROM public.tessera_work_sessions
           WHERE started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')) AS worked_today_minutes,
         (SELECT COALESCE(SUM(CASE WHEN ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at))/60), 480) ELSE minutes END), 0)::int
            FROM public.tessera_work_sessions
           WHERE started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')) AS worked_week_minutes,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'))::int AS completed_today,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL)::int AS completed_with_due_period,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL AND completed_at <= due_at)::int AS completed_on_time_period,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id IN ('ready', 'in_progress'))::int AS active_wip,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id = 'internal_review')::int AS in_review_qa,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id = 'client_approval')::int AS waiting_client,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled') AND (status_id = 'inbox' OR owner_id IS NULL))::int AS triage_inbox,
         COUNT(*) FILTER (WHERE updated_at >= $2::timestamptz AND COALESCE(NULLIF(metadata->>'ig_revision_round', '')::int, 0) > 0)::int AS rework_items_period
       FROM public.tessera_work_items
      WHERE organization_id = $1::uuid;`,
      [orgId, periodStartIso],
    ),

    // 2.3 Série histórica semanal (últimas 8 semanas: Throughput + Pontualidade + Horas)
    sql.query(
      `WITH weeks AS (
         SELECT generate_series(
           date_trunc('week', NOW() - INTERVAL '7 weeks'),
           date_trunc('week', NOW()),
           INTERVAL '1 week'
         ) AS wk
       )
       SELECT
         to_char(weeks.wk, 'YYYY-MM-DD') AS week_start,
         to_char(weeks.wk, 'DD/MM') AS label,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w
           WHERE w.organization_id = $1::uuid AND w.status_id = 'done'
             AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS completed_count,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w
           WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND w.due_at IS NOT NULL
             AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS with_deadline_count,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w
           WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND w.due_at IS NOT NULL AND w.completed_at <= w.due_at
             AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS on_time_count,
         (SELECT COALESCE(ROUND(SUM(s.minutes) / 60.0, 1), 0)::numeric FROM public.tessera_work_sessions s
            JOIN public.tessera_work_items w ON w.id = s.work_item_id
           WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL
             AND s.started_at >= weeks.wk AND s.started_at < weeks.wk + INTERVAL '1 week') AS logged_hours
       FROM weeks
       ORDER BY weeks.wk ASC;`,
      [orgId],
    ),

    // 2.4 Amostras de itens concluídos (últimos 90 dias) para Lead Time P50/P85 e Reference Classes por Tipo
    sql.query(
      `SELECT
         type,
         estimate_minutes,
         actual_minutes,
         GREATEST(0, EXTRACT(EPOCH FROM (completed_at - created_at)) / 86400.0)::float AS lead_days
       FROM public.tessera_work_items
      WHERE organization_id = $1::uuid
        AND status_id = 'done'
        AND completed_at IS NOT NULL
        AND completed_at >= NOW() - INTERVAL '90 days';`,
      [orgId],
    ),

    // 2.5 Sessões fechadas no período (com atribuição exata a projeto OU agência White-Label via subcliente)
    sql.query(
      `SELECT
         s.user_id,
         s.minutes,
         w.project_id,
         COALESCE(w.agency_id, sub.agency_id) AS resolved_agency_id
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
      WHERE w.organization_id = $1::uuid
        AND s.ended_at IS NOT NULL
        AND s.started_at >= $2::timestamptz;`,
      [orgId, periodStartIso],
    ),

    // 2.6 Sessões acumuladas de TODO o contrato por projeto (para projetos de escopo fechado: IDV / Mapa)
    sql.query(
      `SELECT
         w.project_id,
         s.user_id,
         SUM(s.minutes)::int AS minutes
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
      WHERE w.organization_id = $1::uuid
        AND s.ended_at IS NOT NULL
        AND w.project_id IS NOT NULL
      GROUP BY w.project_id, s.user_id;`,
      [orgId],
    ),

    // 2.7 Todos os projetos ativos com estatísticas agregadas de itens
    sql.query(
      `SELECT
         pr.id,
         COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto') AS name,
         COALESCE(pr.service_type, pr.type, 'Identidade Visual') AS service_type,
         COALESCE(pr.type, pr.service_type, 'Plano') AS package_label,
         COALESCE(pr.idv_phase, pr.fase, pr.phase, 'Em Produção') AS stage_label,
         COALESCE(GREATEST(pr.financial_value, 0), 0)::numeric AS financial_value,
         COALESCE(pr.delivery_target_date, pr.deadline, pr.data_limite) AS target_due_date,
         COUNT(w.id) FILTER (WHERE w.status_id = 'done')::int AS total_completed_items,
         COUNT(w.id) FILTER (WHERE w.status_id = 'done' AND w.completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled'))::int AS open_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND w.internal_due_at < NOW())::int AS overdue_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND w.blocked_at IS NOT NULL)::int AS blocked_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND w.owner_id IS NULL)::int AS unassigned_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id = 'client_approval')::int AS waiting_client_items,
         COALESCE(MAX(NULLIF(w.metadata->>'ig_revision_round', '')::int), 0)::int AS max_rev_rounds
       FROM public.projects pr
       LEFT JOIN public.profiles pc ON pc.id = pr.client_id
       LEFT JOIN public.tessera_work_items w ON w.project_id = pr.id AND w.organization_id = $1::uuid
      WHERE pr.status NOT IN ('archived', 'canceled', 'cancelled', 'delivered', 'completed')
      GROUP BY pr.id, pc.empresa, pc.nome
      ORDER BY pr.financial_value DESC NULLS LAST, name ASC;`,
      [orgId, periodStartIso],
    ),

    // 2.8 Agências White-Label ativas + itens de todos os subclientes vinculados (sem fan-out de JOIN)
    sql.query(
      `WITH agency_items AS (
         SELECT
           w.id,
           w.status_id,
           w.completed_at,
           w.archived_at,
           w.internal_due_at,
           COALESCE(w.agency_id, sub.agency_id) AS resolved_agency_id
         FROM public.tessera_work_items w
         LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
        WHERE w.organization_id = $1::uuid
          AND COALESCE(w.agency_id, sub.agency_id) IS NOT NULL
       )
       SELECT
         ag.id,
         ag.name,
         COALESCE(GREATEST(ag.financial_value, 0), 0)::numeric AS financial_value,
         (SELECT COUNT(*)::int FROM public.agency_subclients s WHERE s.agency_id = ag.id) AS subclients_count,
         COUNT(ai.id) FILTER (WHERE ai.status_id = 'done' AND ai.completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(ai.id) FILTER (WHERE ai.archived_at IS NULL AND ai.status_id NOT IN ('done', 'canceled'))::int AS open_items,
         COUNT(ai.id) FILTER (WHERE ai.archived_at IS NULL AND ai.status_id NOT IN ('done', 'canceled') AND ai.internal_due_at < NOW())::int AS overdue_items
       FROM public.agencies ag
       LEFT JOIN agency_items ai ON ai.resolved_agency_id = ag.id
      WHERE ag.status = 'active'
      GROUP BY ag.id
      ORDER BY ag.financial_value DESC NULLS LAST, ag.name ASC;`,
      [orgId, periodStartIso],
    ),

    // 2.9 Métricas individuais de entrega por colaborador
    sql.query(
      `SELECT
         owner_id,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL)::int AS with_due,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL AND completed_at <= due_at)::int AS on_time,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled'))::int AS open_assigned,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled') AND internal_due_at < NOW())::int AS overdue_assigned,
         COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id = 'in_progress')::int AS in_progress_now
       FROM public.tessera_work_items
      WHERE organization_id = $1::uuid AND owner_id IS NOT NULL
      GROUP BY owner_id;`,
      [orgId, periodStartIso],
    ),

    // 2.10 Minutos cronometrados por colaborador (Hoje / Semana / Período)
    sql.query(
      `SELECT
         s.user_id,
         COALESCE(SUM(CASE WHEN s.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END
                           ELSE 0 END), 0)::int AS min_today,
         COALESCE(SUM(CASE WHEN s.started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END
                           ELSE 0 END), 0)::int AS min_week,
         COALESCE(SUM(CASE WHEN s.started_at >= $2::timestamptz
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END
                           ELSE 0 END), 0)::int AS min_period
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
      WHERE w.organization_id = $1::uuid
      GROUP BY s.user_id;`,
      [orgId, periodStartIso],
    ),
  ]);

  // 3. Processar Fluxo Semanal, Lei de Little e Reference Classes
  const weeklyFlow: WeeklyFlowPoint[] = (weeklyRows as any[]).map(r => {
    const withDue = Number(r.with_deadline_count || 0);
    const onTime = Number(r.on_time_count || 0);
    return {
      week_start: r.week_start,
      label: r.label,
      completed_count: Number(r.completed_count || 0),
      on_time_count: onTime,
      with_deadline_count: withDue,
      on_time_pct: withDue > 0 ? Math.round((onTime / withDue) * 100) : 0,
      logged_hours: Number(r.logged_hours || 0),
    };
  });

  const throughputSamples = weeklyFlow.map(w => w.completed_count);
  const avgWeeklyThroughput =
    throughputSamples.length > 0
      ? throughputSamples.reduce((a, b) => a + b, 0) / throughputSamples.length
      : 0;

  const leadStats = computePercentiles((completedSampleRows as any[]).map(r => Number(r.lead_days || 0)));
  const pc = (pulseCounterRows[0] || {}) as any;
  const activeWip = Number(pc.active_wip || 0);
  const littlesLawImpliedDays =
    avgWeeklyThroughput > 0 ? Number(((activeWip / avgWeeklyThroughput) * 7).toFixed(1)) : null;

  // Reference Classes por Tipo (apenas tipos com >= 3 entregas nos últimos 90 dias)
  const byType = new Map<string, { est: number[]; act: number[]; lead: number[] }>();
  for (const r of completedSampleRows as any[]) {
    const t = String(r.type || 'task');
    let g = byType.get(t);
    if (!g) {
      g = { est: [], act: [], lead: [] };
      byType.set(t, g);
    }
    g.est.push(Number(r.estimate_minutes || 60));
    if (Number(r.actual_minutes) > 0) g.act.push(Number(r.actual_minutes));
    g.lead.push(Number(r.lead_days || 0));
  }

  const referenceClasses: ReferenceClassRow[] = Array.from(byType.entries())
    .filter(([, g]) => g.est.length >= 3)
    .map(([type, g]) => {
      const actStats = computePercentiles(g.act);
      const leadTypeStats = computePercentiles(g.lead);
      const avgEst = Math.round(g.est.reduce((a, b) => a + b, 0) / g.est.length);
      return {
        type,
        completed_count: g.est.length,
        timed_count: g.act.length,
        avg_estimated_minutes: avgEst,
        p50_actual_minutes: Math.round(actStats.p50),
        p85_actual_minutes: Math.round(actStats.p85),
        p50_lead_days: leadTypeStats.p50,
        p85_lead_days: leadTypeStats.p85,
      };
    })
    .sort((a, b) => b.completed_count - a.completed_count);

  // 4. Agregar Custo & Horas do Período por Projeto e Agência WL
  const projPeriodAcc = new Map<string, { minutes: number; cost: number }>();
  const agencyPeriodAcc = new Map<string, { minutes: number; cost: number }>();

  for (const s of periodSessionsRows as any[]) {
    const mins = Number(s.minutes || 0);
    if (mins <= 0) continue;
    const rate = memberRateMap.get(s.user_id)?.rate ?? referenceStudioRate;
    const cost = (mins / 60) * rate;

    if (s.resolved_agency_id) {
      const cur = agencyPeriodAcc.get(s.resolved_agency_id) || { minutes: 0, cost: 0 };
      cur.minutes += mins;
      cur.cost += cost;
      agencyPeriodAcc.set(s.resolved_agency_id, cur);
    } else if (s.project_id) {
      const cur = projPeriodAcc.get(s.project_id) || { minutes: 0, cost: 0 };
      cur.minutes += mins;
      cur.cost += cost;
      projPeriodAcc.set(s.project_id, cur);
    }
  }

  // Acumulado histórico por projeto (para escopo fechado IDV / O Mapa)
  const projAllTimeAcc = new Map<string, { minutes: number; cost: number }>();
  for (const s of allTimeProjectSessionsRows as any[]) {
    const mins = Number(s.minutes || 0);
    if (mins <= 0 || !s.project_id) continue;
    const rate = memberRateMap.get(s.user_id)?.rate ?? referenceStudioRate;
    const cur = projAllTimeAcc.get(s.project_id) || { minutes: 0, cost: 0 };
    cur.minutes += mins;
    cur.cost += (mins / 60) * rate;
    projAllTimeAcc.set(s.project_id, cur);
  }

  // 5. Separar Retainers MRR (Instagram + Agências WL) vs Projetos de Escopo Fechado (IDV + Mapa)
  const retainerAccounts: RetainerAccountRow[] = [];
  const fixedProjects: FixedScopeProjectRow[] = [];
  const nowMs = now.getTime();

  for (const pr of projectsRows as any[]) {
    const svc = String(pr.service_type || pr.package_label || '').toLowerCase();
    const isRetainer = svc.includes('instagram') || svc.includes('gestão') || svc.startsWith('pacote');
    const fee = Number(pr.financial_value || 0);

    if (isRetainer) {
      const acc = projPeriodAcc.get(pr.id) || { minutes: 0, cost: 0 };
      const hoursWorked = Number((acc.minutes / 60).toFixed(1));
      const opCost = Number(acc.cost.toFixed(2));
      const completedPeriod = Number(pr.completed_period || 0);
      const econ = evaluateAccountEconomics({
        fee,
        hoursWorked,
        operationalCost: opCost,
        completedDeliveries: completedPeriod,
        referenceHourlyCost: referenceStudioRate,
      });

      retainerAccounts.push({
        id: pr.id,
        kind: 'instagram',
        name: pr.name,
        package_label: pr.package_label,
        subclients_count: 0,
        monthly_fee: fee,
        hours_worked: hoursWorked,
        appetite_hours: econ.appetiteHours,
        burn_pct: econ.burnPct,
        operational_cost: opCost,
        gross_margin: econ.grossMargin,
        margin_pct: econ.marginPct,
        effective_hourly_rate: econ.effectiveHourlyRate,
        completed_period: completedPeriod,
        open_items: Number(pr.open_items || 0),
        overdue_items: Number(pr.overdue_items || 0),
        diagnosis: econ.diagnosis,
        tone: econ.tone,
      });
    } else {
      const acc = projAllTimeAcc.get(pr.id) || { minutes: 0, cost: 0 };
      const totalHours = Number((acc.minutes / 60).toFixed(1));
      const totalCost = Number(acc.cost.toFixed(2));
      const totalDone = Number(pr.total_completed_items || 0);
      const openItems = Number(pr.open_items || 0);
      const overdueItems = Number(pr.overdue_items || 0);
      const blockedItems = Number(pr.blocked_items || 0);
      const unassignedItems = Number(pr.unassigned_items || 0);
      const waitingClientItems = Number(pr.waiting_client_items || 0);

      const econ = evaluateAccountEconomics({
        fee,
        hoursWorked: totalHours,
        operationalCost: totalCost,
        completedDeliveries: totalDone,
        referenceHourlyCost: referenceStudioRate,
      });

      const dueMs = pr.target_due_date ? new Date(pr.target_due_date).getTime() : null;
      const empHealth = computeEmpiricalProjectHealth({
        openItems,
        overdueItems,
        blockedItems,
        unassignedItems,
        waitingClientItems,
        maxRevisionRounds: Number(pr.max_rev_rounds || 0),
        budgetBurnPct: econ.appetiteHours > 0 ? econ.burnPct : null,
        isContractPastDue: Boolean(dueMs && dueMs < nowMs),
      });

      const mc = forecastRemainingBacklogDays(openItems, throughputSamples);
      const totalScope = totalDone + openItems;
      const progressPct = totalScope > 0 ? Math.round((totalDone / totalScope) * 100) : 0;

      fixedProjects.push({
        id: pr.id,
        name: pr.name,
        service_type: pr.service_type,
        stage_label: pr.stage_label,
        contract_fee: fee,
        total_hours_logged: totalHours,
        appetite_hours: econ.appetiteHours,
        burn_pct: econ.burnPct,
        accumulated_cost: totalCost,
        accumulated_margin: econ.grossMargin,
        margin_pct: econ.marginPct,
        completed_items: totalDone,
        open_items: openItems,
        overdue_items: overdueItems,
        blocked_items: blockedItems,
        progress_pct: progressPct,
        health_score: empHealth.score,
        health: empHealth.health,
        health_summary: empHealth.summary,
        target_due_date: pr.target_due_date || null,
        forecast_p50_days: mc.p50Days,
        forecast_p85_days: mc.p85Days,
      });
    }
  }

  for (const ag of agenciesRows as any[]) {
    const fee = Number(ag.financial_value || 0);
    const acc = agencyPeriodAcc.get(ag.id) || { minutes: 0, cost: 0 };
    const hoursWorked = Number((acc.minutes / 60).toFixed(1));
    const opCost = Number(acc.cost.toFixed(2));
    const completedPeriod = Number(ag.completed_period || 0);
    const econ = evaluateAccountEconomics({
      fee,
      hoursWorked,
      operationalCost: opCost,
      completedDeliveries: completedPeriod,
      referenceHourlyCost: referenceStudioRate,
    });

    retainerAccounts.push({
      id: ag.id,
      kind: 'agency_wl',
      name: ag.name,
      package_label: `White-Label (${ag.subclients_count || 0} marcas)`,
      subclients_count: Number(ag.subclients_count || 0),
      monthly_fee: fee,
      hours_worked: hoursWorked,
      appetite_hours: econ.appetiteHours,
      burn_pct: econ.burnPct,
      operational_cost: opCost,
      gross_margin: econ.grossMargin,
      margin_pct: econ.marginPct,
      effective_hourly_rate: econ.effectiveHourlyRate,
      completed_period: completedPeriod,
      open_items: Number(ag.open_items || 0),
      overdue_items: Number(ag.overdue_items || 0),
      diagnosis: econ.diagnosis,
      tone: econ.tone,
    });
  }

  retainerAccounts.sort((a, b) => b.monthly_fee - a.monthly_fee || b.hours_worked - a.hours_worked);
  fixedProjects.sort((a, b) => a.health_score - b.health_score || b.open_items - a.open_items);

  const totalMrr = Number(retainerAccounts.reduce((s, r) => s + r.monthly_fee, 0).toFixed(2));
  const totalRetainerCost = Number(retainerAccounts.reduce((s, r) => s + r.operational_cost, 0).toFixed(2));
  const blendedMarginPct = totalMrr > 0 ? Math.round(((totalMrr - totalRetainerCost) / totalMrr) * 100) : 0;

  // 6. Consolidar Equipe / Workforce com Zona SPI Research e RBAC salarial
  const taskMap = new Map<string, any>();
  for (const t of memberTaskStatsRows as any[]) taskMap.set(t.owner_id, t);
  const sessMap = new Map<string, any>();
  for (const s of memberSessionStatsRows as any[]) sessMap.set(s.user_id, s);

  const workforce: WorkforceMemberRow[] = (staffRows as any[]).map(m => {
    const weeklyCap = Number(m.weekly_capacity_hours) || 30;
    const dailyCap = weeklyCap / 5;
    const periodCapHours = Number((dailyCap * businessDays).toFixed(1));

    const sess = sessMap.get(m.id) || {};
    const tStats = taskMap.get(m.id) || {};

    const hoursToday = Number(((Number(sess.min_today || 0)) / 60).toFixed(1));
    const hoursWeek = Number(((Number(sess.min_week || 0)) / 60).toFixed(1));
    const hoursPeriod = Number(((Number(sess.min_period || 0)) / 60).toFixed(1));
    const utilizationPct = periodCapHours > 0 ? Math.round((hoursPeriod / periodCapHours) * 100) : 0;
    const zone = evaluateUtilizationZone(utilizationPct);

    const withDue = Number(tStats.with_due || 0);
    const onTime = Number(tStats.on_time || 0);
    const rateInfo = memberRateMap.get(m.id)!;

    const row: WorkforceMemberRow = {
      id: m.id,
      name: m.name,
      role: m.role,
      cargo: m.cargo || null,
      avatar_url: m.avatar_url || null,
      skills: Array.isArray(m.skills) ? m.skills : [],
      weekly_capacity_hours: weeklyCap,
      deadline_buffer_days: Number(m.deadline_buffer_days || 0),
      hours_today: hoursToday,
      hours_week: hoursWeek,
      hours_period: hoursPeriod,
      period_capacity_hours: periodCapHours,
      utilization_pct: utilizationPct,
      utilization_zone: zone.zone,
      utilization_label: zone.label,
      completed_period: Number(tStats.completed_period || 0),
      on_time_pct: withDue > 0 ? Math.round((onTime / withDue) * 100) : null,
      open_assigned: Number(tStats.open_assigned || 0),
      overdue_assigned: Number(tStats.overdue_assigned || 0),
      in_progress_now: Number(tStats.in_progress_now || 0),
      cost_source: rateInfo.source,
    };

    if (canViewSalaries) {
      row.hourly_cost_rate = rateInfo.rate;
      row.monthly_base_salary = rateInfo.baseSalary;
    }

    return row;
  });

  const compWithDue = Number(pc.completed_with_due_period || 0);
  const compOnTime = Number(pc.completed_on_time_period || 0);

  return {
    period,
    period_start: periodStartIso,
    can_view_salaries: canViewSalaries,
    pulse: {
      live_sessions: liveSessionRows as LiveSessionEntry[],
      worked_today_minutes: Number(pc.worked_today_minutes || 0),
      worked_week_minutes: Number(pc.worked_week_minutes || 0),
      completed_today: Number(pc.completed_today || 0),
      completed_period: Number(pc.completed_period || 0),
      active_wip: activeWip,
      in_review_qa: Number(pc.in_review_qa || 0),
      waiting_client: Number(pc.waiting_client || 0),
      triage_inbox: Number(pc.triage_inbox || 0),
      on_time_pct_period: compWithDue > 0 ? Math.round((compOnTime / compWithDue) * 100) : 0,
      rework_items_period: Number(pc.rework_items_period || 0),
      lead_time_days: leadStats,
      littles_law_implied_days: littlesLawImpliedDays,
    },
    weekly_flow: weeklyFlow,
    reference_classes: referenceClasses,
    retainers: {
      total_mrr: totalMrr,
      total_cost: totalRetainerCost,
      blended_margin_pct: blendedMarginPct,
      accounts: retainerAccounts,
    },
    fixed_projects: fixedProjects,
    workforce,
  };
}

export interface UpdateMemberCalibrationInput {
  user_id: unknown;
  weekly_capacity_hours?: unknown;
  deadline_buffer_days?: unknown;
  hourly_cost_rate?: unknown;
  monthly_base_salary?: unknown;
  skills?: unknown;
}

/**
 * Permite ajustar Capacidade Semanal e Buffer (gestor/admin) e Taxa de Custo-Hora em `fin_cost_rates` (apenas admin).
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
    skills = Array.from(new Set(input.skills.filter((skill): skill is string => typeof skill === 'string').map(skill => skill.trim().toLowerCase()).filter(skill => skill.length >= 2 && skill.length <= 60))).slice(0, 20);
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
      [orgId, input.user_id, targetRole === 'admin' ? 'admin' : targetRole === 'gestor' ? 'gestor' : 'colaborador', cap, skills],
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
    const rate = input.hourly_cost_rate !== undefined && input.hourly_cost_rate !== ''
      ? Number(input.hourly_cost_rate)
      : null;
    const salary = input.monthly_base_salary !== undefined && input.monthly_base_salary !== ''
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

// ---------------------------------------------------------------------------
// 8. Timesheet Detalhado: Horas & Custo por Demanda, Colaborador, Dia, Semana e Mês
// ---------------------------------------------------------------------------

export type TimesheetPeriod = 'today' | 'week' | 'month' | 'prev_month' | '30d' | '90d' | string;

export interface TimesheetSessionRow {
  id: string;
  work_item_id: string;
  task_title: string;
  task_type: string;
  project_id: string | null;
  project_title: string;
  client_name: string;
  user_id: string;
  user_name: string;
  user_role: string;
  user_avatar: string | null;
  started_at: string;
  ended_at: string | null;
  is_live: boolean;
  source: string;
  duration_minutes: number;
  duration_hours: number;
  hourly_rate?: number;
  session_cost?: number;
  session_date: string;
  week_start: string;
  week_label: string;
}

export interface TimesheetDayGroup {
  date: string;
  date_label: string;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  by_member_hours: Record<string, number>;
  sessions: TimesheetSessionRow[];
}

export interface TimesheetWeekGroup {
  week_start: string;
  week_label: string;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  sessions_count: number;
  demands_count: number;
  by_member_hours: Record<string, number>;
}

export interface TimesheetMemberSummary {
  user_id: string;
  user_name: string;
  user_role: string;
  user_avatar: string | null;
  weekly_capacity_hours: number;
  hourly_rate?: number;
  hours_today: number;
  hours_week: number;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  avg_cost_per_demand?: number;
  sessions_count: number;
  tasks_count: number;
}

export interface TimesheetDemandSummary {
  work_item_id: string;
  title: string;
  type: string;
  status_id: string;
  project_title: string;
  client_name: string;
  collaborators: Array<{ id: string; name: string }>;
  period_minutes: number;
  period_hours: number;
  period_cost?: number;
  actual_minutes: number;
  actual_hours: number;
  estimate_minutes: number;
  estimate_hours: number;
  variance_hours: number;
  total_cost?: number;
  completed_at: string | null;
}

export interface AvailableMonthOption {
  ym: string;
  label: string;
  sessions_count: number;
  total_hours: number;
}

export interface TimesheetPayload {
  period: TimesheetPeriod;
  period_label: string;
  is_manager: boolean;
  can_view_salaries: boolean;
  available_months: AvailableMonthOption[];
  team_options: Array<{ id: string; name: string; role: string }>;
  totals: {
    total_minutes: number;
    total_hours: number;
    total_cost?: number;
    avg_cost_per_demand?: number;
    total_sessions: number;
    active_collaborators: number;
    demands_worked_count: number;
  };
  by_member: TimesheetMemberSummary[];
  by_week: TimesheetWeekGroup[];
  by_day: TimesheetDayGroup[];
  by_demand: TimesheetDemandSummary[];
}

export interface RawTimesheetRow {
  id: string;
  work_item_id: string;
  task_title: string;
  task_type: string;
  status_id: string;
  estimate_minutes: number;
  item_actual_minutes: number;
  completed_at: string | null;
  project_id: string | null;
  project_title: string;
  client_name: string;
  user_id: string;
  user_name: string;
  user_role: string;
  avatar_url: string | null;
  weekly_capacity_hours: number;
  hourly_rate: number;
  started_at: string;
  ended_at: string | null;
  source: string | null;
  duration_minutes: number;
  session_date: string;
  week_start: string;
  is_today?: boolean;
  is_this_week?: boolean;
}

export function isValidYearMonth(v: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function formatYearMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  if (!y || Number.isNaN(idx) || idx < 0 || idx > 11) return ym;
  return `${MONTH_NAMES_PT[idx]} ${y}`;
}

export function resolveTimesheetPeriodLabel(period: TimesheetPeriod): string {
  if (period === 'today') return 'Hoje';
  if (period === 'week') return 'Esta Semana';
  if (period === 'month') return 'Mês Atual';
  if (period === 'prev_month') return 'Mês Anterior';
  if (period === '30d') return 'Últimos 30 Dias';
  if (period === '90d') return 'Últimos 90 Dias';
  if (isValidYearMonth(period)) return formatYearMonthLabel(period);
  return 'Mês Atual';
}

export function aggregateTimesheetRows(
  rawRows: RawTimesheetRow[],
  staffMembers: Array<{
    id: string;
    name: string;
    role: string;
    avatar_url: string | null;
    weekly_capacity_hours: number;
    hourly_rate: number;
    min_today?: number;
    min_week?: number;
  }>,
  viewerRole: string,
  options: { includeZeroHourMembers?: boolean } = {},
): Pick<TimesheetPayload, 'is_manager' | 'can_view_salaries' | 'totals' | 'by_member' | 'by_week' | 'by_day' | 'by_demand'> {
  const isManager = isManagementRole(viewerRole);
  const canViewSalaries = can(viewerRole, 'view_individual_salaries');

  let totalMinutes = 0;
  let totalCost = 0;
  const distinctUsers = new Set<string>();
  const distinctTasks = new Set<string>();

  const dayMap = new Map<
    string,
    {
      date: string;
      date_label: string;
      total_minutes: number;
      total_cost: number;
      by_member_mins: Record<string, number>;
      sessions: TimesheetSessionRow[];
    }
  >();

  const weekMap = new Map<
    string,
    {
      week_start: string;
      week_label: string;
      total_minutes: number;
      total_cost: number;
      sessions_count: number;
      demands: Set<string>;
      by_member_mins: Record<string, number>;
    }
  >();

  const memberMap = new Map<
    string,
    {
      user_id: string;
      user_name: string;
      user_role: string;
      user_avatar: string | null;
      weekly_capacity_hours: number;
      hourly_rate: number;
      min_today: number;
      min_week: number;
      total_minutes: number;
      total_cost: number;
      sessions_count: number;
      tasks: Set<string>;
    }
  >();

  if (options.includeZeroHourMembers) {
    for (const st of staffMembers) {
      memberMap.set(st.id, {
        user_id: st.id,
        user_name: st.name,
        user_role: st.role,
        user_avatar: st.avatar_url,
        weekly_capacity_hours: Number(st.weekly_capacity_hours) || 30,
        hourly_rate: Number(st.hourly_rate) || DEFAULT_FALLBACK_HOURLY_COST,
        min_today: Number(st.min_today || 0),
        min_week: Number(st.min_week || 0),
        total_minutes: 0,
        total_cost: 0,
        sessions_count: 0,
        tasks: new Set<string>(),
      });
    }
  }

  const demandMap = new Map<
    string,
    {
      work_item_id: string;
      title: string;
      type: string;
      status_id: string;
      project_title: string;
      client_name: string;
      collaborators: Map<string, string>;
      period_minutes: number;
      period_cost: number;
      item_actual_minutes: number;
      estimate_minutes: number;
      completed_at: string | null;
    }
  >();

  for (const r of rawRows) {
    const mins = Math.max(0, Number(r.duration_minutes) || 0);
    const rate = Number(r.hourly_rate) || DEFAULT_FALLBACK_HOURLY_COST;
    const cost = Math.round(((mins / 60) * rate) * 100) / 100;
    const weekStart = r.week_start || r.session_date;
    const [wy, wm, wd] = weekStart.split('-');
    const weekLabel = wy && wm && wd ? `Sem. ${wd}/${wm}` : weekStart;

    const sessRow: TimesheetSessionRow = {
      id: r.id,
      work_item_id: r.work_item_id,
      task_title: r.task_title,
      task_type: r.task_type,
      project_id: r.project_id,
      project_title: r.project_title,
      client_name: r.client_name,
      user_id: r.user_id,
      user_name: r.user_name,
      user_role: r.user_role,
      user_avatar: r.avatar_url,
      started_at: r.started_at,
      ended_at: r.ended_at,
      is_live: r.ended_at === null,
      source: r.source || 'focus_timer',
      duration_minutes: mins,
      duration_hours: Math.round((mins / 60) * 100) / 100,
      ...(isManager ? { session_cost: cost } : {}),
      ...(canViewSalaries ? { hourly_rate: rate } : {}),
      session_date: r.session_date,
      week_start: weekStart,
      week_label: weekLabel,
    };

    totalMinutes += mins;
    totalCost += cost;
    if (mins > 0) distinctUsers.add(r.user_id);
    distinctTasks.add(r.work_item_id);

    // 1. Agrupar por Dia
    if (!dayMap.has(r.session_date)) {
      const d = new Date(`${r.session_date}T12:00:00Z`);
      const label = Number.isNaN(d.getTime())
        ? r.session_date
        : d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
      dayMap.set(r.session_date, {
        date: r.session_date,
        date_label: label,
        total_minutes: 0,
        total_cost: 0,
        by_member_mins: {},
        sessions: [],
      });
    }
    const dayEntry = dayMap.get(r.session_date)!;
    dayEntry.total_minutes += mins;
    dayEntry.total_cost += cost;
    dayEntry.by_member_mins[r.user_name] = (dayEntry.by_member_mins[r.user_name] || 0) + mins;
    dayEntry.sessions.push(sessRow);

    // 2. Agrupar por Semana
    if (!weekMap.has(weekStart)) {
      weekMap.set(weekStart, {
        week_start: weekStart,
        week_label: weekLabel,
        total_minutes: 0,
        total_cost: 0,
        sessions_count: 0,
        demands: new Set<string>(),
        by_member_mins: {},
      });
    }
    const weekEntry = weekMap.get(weekStart)!;
    weekEntry.total_minutes += mins;
    weekEntry.total_cost += cost;
    weekEntry.sessions_count += 1;
    weekEntry.demands.add(r.work_item_id);
    weekEntry.by_member_mins[r.user_name] = (weekEntry.by_member_mins[r.user_name] || 0) + mins;

    // 3. Agrupar por Colaborador
    if (!memberMap.has(r.user_id)) {
      const staffMatch = staffMembers.find(sm => sm.id === r.user_id);
      memberMap.set(r.user_id, {
        user_id: r.user_id,
        user_name: r.user_name,
        user_role: r.user_role,
        user_avatar: r.avatar_url,
        weekly_capacity_hours: Number(r.weekly_capacity_hours || staffMatch?.weekly_capacity_hours || 30),
        hourly_rate: rate,
        min_today: Number(staffMatch?.min_today || 0),
        min_week: Number(staffMatch?.min_week || 0),
        total_minutes: 0,
        total_cost: 0,
        sessions_count: 0,
        tasks: new Set<string>(),
      });
    }
    const memberEntry = memberMap.get(r.user_id)!;
    memberEntry.total_minutes += mins;
    memberEntry.total_cost += cost;
    memberEntry.sessions_count += 1;
    memberEntry.tasks.add(r.work_item_id);

    // 4. Agrupar por Demanda (Custo / Demanda)
    if (!demandMap.has(r.work_item_id)) {
      demandMap.set(r.work_item_id, {
        work_item_id: r.work_item_id,
        title: r.task_title,
        type: r.task_type,
        status_id: r.status_id || 'ready',
        project_title: r.project_title,
        client_name: r.client_name,
        collaborators: new Map(),
        period_minutes: 0,
        period_cost: 0,
        item_actual_minutes: Number(r.item_actual_minutes || 0),
        estimate_minutes: Number(r.estimate_minutes || 60),
        completed_at: r.completed_at || null,
      });
    }
    const demandEntry = demandMap.get(r.work_item_id)!;
    demandEntry.period_minutes += mins;
    demandEntry.period_cost += cost;
    demandEntry.collaborators.set(r.user_id, r.user_name);
  }

  const byDay: TimesheetDayGroup[] = Array.from(dayMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(d => {
      const byMemberHours: Record<string, number> = {};
      for (const [k, m] of Object.entries(d.by_member_mins)) {
        byMemberHours[k] = Math.round((m / 60) * 10) / 10;
      }
      return {
        date: d.date,
        date_label: d.date_label,
        total_minutes: d.total_minutes,
        total_hours: Math.round((d.total_minutes / 60) * 10) / 10,
        ...(isManager ? { total_cost: Math.round(d.total_cost * 100) / 100 } : {}),
        by_member_hours: byMemberHours,
        sessions: d.sessions,
      };
    });

  const byWeek: TimesheetWeekGroup[] = Array.from(weekMap.values())
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .map(w => {
      const byMemberHours: Record<string, number> = {};
      for (const [k, m] of Object.entries(w.by_member_mins)) {
        byMemberHours[k] = Math.round((m / 60) * 10) / 10;
      }
      return {
        week_start: w.week_start,
        week_label: w.week_label,
        total_minutes: w.total_minutes,
        total_hours: Math.round((w.total_minutes / 60) * 10) / 10,
        ...(isManager ? { total_cost: Math.round(w.total_cost * 100) / 100 } : {}),
        sessions_count: w.sessions_count,
        demands_count: w.demands.size,
        by_member_hours: byMemberHours,
      };
    });

  const byMember: TimesheetMemberSummary[] = Array.from(memberMap.values())
    .map(m => {
      const tCost = Math.round(m.total_cost * 100) / 100;
      const tasksCount = m.tasks.size;
      return {
        user_id: m.user_id,
        user_name: m.user_name,
        user_role: m.user_role,
        user_avatar: m.user_avatar,
        weekly_capacity_hours: m.weekly_capacity_hours,
        ...(canViewSalaries ? { hourly_rate: m.hourly_rate } : {}),
        hours_today: Math.round((m.min_today / 60) * 10) / 10,
        hours_week: Math.round((m.min_week / 60) * 10) / 10,
        total_minutes: m.total_minutes,
        total_hours: Math.round((m.total_minutes / 60) * 10) / 10,
        ...(isManager
          ? {
              total_cost: tCost,
              avg_cost_per_demand: tasksCount > 0 ? Math.round((tCost / tasksCount) * 100) / 100 : 0,
            }
          : {}),
        sessions_count: m.sessions_count,
        tasks_count: tasksCount,
      };
    })
    .sort((a, b) => b.total_minutes - a.total_minutes || a.user_name.localeCompare(b.user_name));

  const byDemand: TimesheetDemandSummary[] = Array.from(demandMap.values())
    .map(d => {
      const actualMins = Math.max(d.period_minutes, d.item_actual_minutes);
      const actHours = Math.round((actualMins / 60) * 10) / 10;
      const perHours = Math.round((d.period_minutes / 60) * 10) / 10;
      const estHours = Math.round((d.estimate_minutes / 60) * 10) / 10;
      const perCost = Math.round(d.period_cost * 100) / 100;
      // Se a demanda acumulou horas em meses anteriores além do período filtrado, projeta o custo total proporcional
      const effectiveRate = d.period_minutes > 0 ? d.period_cost / (d.period_minutes / 60) : DEFAULT_FALLBACK_HOURLY_COST;
      const allTimeCost =
        actualMins > d.period_minutes
          ? Math.round((d.period_cost + ((actualMins - d.period_minutes) / 60) * effectiveRate) * 100) / 100
          : perCost;

      return {
        work_item_id: d.work_item_id,
        title: d.title,
        type: d.type,
        status_id: d.status_id,
        project_title: d.project_title,
        client_name: d.client_name,
        collaborators: Array.from(d.collaborators.entries()).map(([id, name]) => ({ id, name })),
        period_minutes: d.period_minutes,
        period_hours: perHours,
        ...(isManager ? { period_cost: perCost } : {}),
        actual_minutes: actualMins,
        actual_hours: actHours,
        estimate_minutes: d.estimate_minutes,
        estimate_hours: estHours,
        variance_hours: Math.round((actHours - estHours) * 10) / 10,
        ...(isManager ? { total_cost: allTimeCost } : {}),
        completed_at: d.completed_at,
      };
    })
    .sort((a, b) => (b.period_minutes - a.period_minutes) || (b.actual_minutes - a.actual_minutes));

  const roundedTotalCost = Math.round(totalCost * 100) / 100;
  const demandsCount = distinctTasks.size;

  return {
    is_manager: isManager,
    can_view_salaries: canViewSalaries,
    totals: {
      total_minutes: totalMinutes,
      total_hours: Math.round((totalMinutes / 60) * 10) / 10,
      ...(isManager
        ? {
            total_cost: roundedTotalCost,
            avg_cost_per_demand: demandsCount > 0 ? Math.round((roundedTotalCost / demandsCount) * 100) / 100 : 0,
          }
        : {}),
      total_sessions: rawRows.length,
      active_collaborators: distinctUsers.size,
      demands_worked_count: demandsCount,
    },
    by_member: byMember,
    by_week: byWeek,
    by_day: byDay,
    by_demand: byDemand,
  };
}

export async function fetchTimesheetBreakdown(
  orgId: string,
  options: {
    period?: TimesheetPeriod;
    memberId?: string;
    projectId?: string;
  },
  viewerRole: string,
): Promise<TimesheetPayload> {
  const sql = sqlClient();
  const period = options.period || '30d';

  const queryParams: any[] = [orgId];
  let dateFilterSql = `AND s.started_at >= (NOW() - interval '30 days')`;

  if (period === 'today') {
    dateFilterSql = `AND s.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')`;
  } else if (period === 'week') {
    dateFilterSql = `AND s.started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')`;
  } else if (period === 'month') {
    dateFilterSql = `AND s.started_at >= (date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')`;
  } else if (period === 'prev_month') {
    dateFilterSql = `AND s.started_at >= ((date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') - interval '1 month') AT TIME ZONE 'America/Sao_Paulo')
                     AND s.started_at < (date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')`;
  } else if (period === '90d') {
    dateFilterSql = `AND s.started_at >= (NOW() - interval '90 days')`;
  } else if (isValidYearMonth(period)) {
    queryParams.push(`${period}-01`);
    const pIdx = queryParams.length;
    dateFilterSql = `AND s.started_at >= (($${pIdx}::date)::timestamp AT TIME ZONE 'America/Sao_Paulo')
                     AND s.started_at < ((($${pIdx}::date) + interval '1 month')::timestamp AT TIME ZONE 'America/Sao_Paulo')`;
  }

  let entityFilterClause = '';
  if (options.memberId) {
    if (!isUuid(options.memberId)) throw badRequest('memberId inválido.');
    queryParams.push(options.memberId);
    entityFilterClause += ` AND s.user_id = $${queryParams.length}::uuid`;
  }
  if (options.projectId) {
    if (!isUuid(options.projectId)) throw badRequest('projectId inválido.');
    queryParams.push(options.projectId);
    entityFilterClause += ` AND (w.project_id = $${queryParams.length}::uuid OR w.agency_id = $${queryParams.length}::uuid)`;
  }

  const [sessionRows, staffRows, availableMonthRows] = await Promise.all([
    sql.query(
      `SELECT
         s.id,
         s.work_item_id,
         COALESCE(w.title, 'Demanda sem título') AS task_title,
         COALESCE(w.type, 'design') AS task_type,
         w.status_id,
         COALESCE(w.estimate_minutes, 60)::int AS estimate_minutes,
         COALESCE(w.actual_minutes, 0)::int AS item_actual_minutes,
         w.completed_at,
         w.project_id,
         CASE
           WHEN sub.id IS NOT NULL AND ag.id IS NOT NULL THEN sub.name || ' · ' || ag.name
           WHEN sub.id IS NOT NULL THEN sub.name
           WHEN ag.id IS NOT NULL THEN ag.name
           WHEN p.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(pr_client.empresa), ''), pr_client.nome, p.service_type, p.type, 'Projeto')
           ELSE 'Studio / Interno'
         END AS project_title,
         COALESCE(pr_client.nome, sub.name, ag.name, 'Studio Veronna') AS client_name,
         s.user_id,
         COALESCE(pr_user.nome, 'Membro') AS user_name,
         COALESCE(pr_user.role, 'colaborador') AS user_role,
         pr_user.avatar_url,
         COALESCE(tm.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
         ROUND(
           COALESCE(
             NULLIF(cr.hourly_rate, 0),
             CASE WHEN COALESCE(cr.monthly_base_salary, 0) > 0
                  THEN (cr.monthly_base_salary * COALESCE(cr.overhead_multiplier, ${OVERHEAD_DEFAULT})) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
                  ELSE NULL END,
             CASE WHEN COALESCE(pr_user.base_salary, 0) > 0
                  THEN (pr_user.base_salary * ${OVERHEAD_DEFAULT}) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
                  ELSE NULL END,
             ${DEFAULT_FALLBACK_HOURLY_COST}
           ),
           2
         )::numeric(10,2) AS hourly_rate,
         s.started_at,
         s.ended_at,
         s.source,
         CASE
           WHEN s.ended_at IS NULL
             THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at)) / 60)::int, 0), 480)
           ELSE COALESCE(s.minutes, 0)::int
         END AS duration_minutes,
         to_char(s.started_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS session_date,
         to_char(date_trunc('week', s.started_at AT TIME ZONE 'America/Sao_Paulo'), 'YYYY-MM-DD') AS week_start
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       JOIN public.profiles pr_user ON pr_user.id = s.user_id
       LEFT JOIN public.tessera_memberships tm ON tm.user_id = s.user_id AND tm.organization_id = $1::uuid
       LEFT JOIN LATERAL (
         SELECT hourly_rate, monthly_base_salary, overhead_multiplier
           FROM public.fin_cost_rates f
          WHERE f.user_id = s.user_id
            AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
          ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC
          LIMIT 1
       ) cr ON TRUE
       LEFT JOIN public.projects p ON p.id = w.project_id
       LEFT JOIN public.profiles pr_client ON pr_client.id = p.client_id
       LEFT JOIN public.agencies ag ON ag.id = w.agency_id
       LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
       WHERE w.organization_id = $1::uuid
         ${dateFilterSql}
         ${entityFilterClause}
       ORDER BY s.started_at DESC;`,
      queryParams,
    ),

    sql.query(
      `SELECT
         p.id,
         COALESCE(p.nome, p.email, 'Membro') AS name,
         p.role,
         p.avatar_url,
         COALESCE(tm.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
         ROUND(
           COALESCE(
             NULLIF(cr.hourly_rate, 0),
             CASE WHEN COALESCE(cr.monthly_base_salary, 0) > 0
                  THEN (cr.monthly_base_salary * COALESCE(cr.overhead_multiplier, ${OVERHEAD_DEFAULT})) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
                  ELSE NULL END,
             CASE WHEN COALESCE(p.base_salary, 0) > 0
                  THEN (p.base_salary * ${OVERHEAD_DEFAULT}) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
                  ELSE NULL END,
             ${DEFAULT_FALLBACK_HOURLY_COST}
           ),
           2
         )::numeric(10,2) AS hourly_rate,
         COALESCE((
           SELECT SUM(CASE WHEN s2.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s2.started_at))/60)::int, 0), 480) ELSE COALESCE(s2.minutes, 0) END)
           FROM public.tessera_work_sessions s2
           WHERE s2.user_id = p.id
             AND s2.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
         ), 0)::int AS min_today,
         COALESCE((
           SELECT SUM(CASE WHEN s2.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s2.started_at))/60)::int, 0), 480) ELSE COALESCE(s2.minutes, 0) END)
           FROM public.tessera_work_sessions s2
           WHERE s2.user_id = p.id
             AND s2.started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
         ), 0)::int AS min_week
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships tm ON tm.user_id = p.id AND tm.organization_id = $1::uuid
       LEFT JOIN LATERAL (
         SELECT hourly_rate, monthly_base_salary, overhead_multiplier
           FROM public.fin_cost_rates f
          WHERE f.user_id = p.id
            AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
          ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC
          LIMIT 1
       ) cr ON TRUE
       WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
         AND COALESCE(p.contract_status, 'active') <> 'dismissed'
       ORDER BY p.nome ASC NULLS LAST;`,
      [orgId],
    ),

    sql.query(
      `SELECT
         to_char(s.started_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS ym,
         COUNT(*)::int AS sessions_count,
         ROUND(COALESCE(SUM(COALESCE(s.minutes, 0)), 0) / 60.0, 1)::numeric(10,1) AS total_hours
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL
       GROUP BY 1
       ORDER BY 1 DESC
       LIMIT 12;`,
      [orgId],
    ),
  ]);

  const filteredStaff = options.memberId
    ? (staffRows as any[]).filter(st => st.id === options.memberId)
    : (staffRows as any[]);

  const agg = aggregateTimesheetRows(
    sessionRows as RawTimesheetRow[],
    filteredStaff,
    viewerRole,
    { includeZeroHourMembers: !options.projectId },
  );

  const availableMonths: AvailableMonthOption[] = (availableMonthRows as any[]).map(m => ({
    ym: m.ym,
    label: formatYearMonthLabel(m.ym),
    sessions_count: Number(m.sessions_count || 0),
    total_hours: Number(m.total_hours || 0),
  }));

  const teamOptions = (staffRows as any[]).map(st => ({
    id: st.id,
    name: st.name,
    role: st.role,
  }));

  return {
    period,
    period_label: resolveTimesheetPeriodLabel(period),
    ...agg,
    available_months: availableMonths,
    team_options: teamOptions,
  };
}
