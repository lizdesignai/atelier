// src/lib/tessera/intelligenceDashboard.ts
// Painel executivo de Inteligência Operacional e Financeira do Tessera.
// Consome o snapshot canônico (operationalSnapshot.ts) para equipe e projetos.
import { sqlClient } from './itemQueries';
import { can } from '@/lib/rbac';
import { computePercentiles } from './flowMetrics';
import {
  buildAccountsAndProjectsEconomics,
  buildMemberRateMap,
  type ProjectStatsAggregate,
} from './intelligenceEconomics';
import {
  buildReferenceClasses,
  buildWeeklyFlow,
  buildWorkforceRows,
} from './intelligenceMetrics';
import type {
  IntelligencePayload,
  LiveSessionEntry,
  PeriodKey,
} from './intelligenceTypes';
import { loadActiveProjectsSnapshot, loadOrgTeamSnapshot } from './operationalSnapshot';

function resolvePeriodStart(period: PeriodKey, now = new Date()): { start: Date; businessDays: number } {
  if (period === '90d') return { start: new Date(now.getTime() - 90 * 86_400_000), businessDays: 64 };
  if (period === '30d') return { start: new Date(now.getTime() - 30 * 86_400_000), businessDays: 22 };

  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 3, 0, 0));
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

  const [
    teamSnapshot,
    projectsSnapshot,
    finRateRows,
    liveSessionRows,
    pulseCounterRows,
    weeklyRows,
    completedSampleRows,
    periodSessionsRows,
    allTimeProjectSessionsRows,
    projectStatsRows,
    agenciesRows,
    memberDeliveryStatsRows,
    memberSessionStatsRows,
  ] = await Promise.all([
    loadOrgTeamSnapshot(orgId, now),
    loadActiveProjectsSnapshot(),
    sql.query(
      `SELECT DISTINCT ON (user_id) user_id, hourly_rate, monthly_base_salary, overhead_multiplier
         FROM public.fin_cost_rates
        WHERE effective_to IS NULL OR effective_to >= CURRENT_DATE
        ORDER BY user_id, effective_from DESC NULLS LAST, created_at DESC;`,
    ),
    sql.query(
      `SELECT s.id AS session_id, s.work_item_id, w.title AS item_title,
              COALESCE(asb.name || ' · ' || ag.name, ag.name, NULLIF(TRIM(pc.empresa), ''), pc.nome) AS project_title,
              s.user_id, COALESCE(u.nome, 'Membro') AS user_name, u.avatar_url AS user_avatar, s.started_at,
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
    sql.query(
      `WITH weeks AS (
         SELECT generate_series(date_trunc('week', NOW() - INTERVAL '7 weeks'), date_trunc('week', NOW()), INTERVAL '1 week') AS wk
       )
       SELECT to_char(weeks.wk, 'YYYY-MM-DD') AS week_start, to_char(weeks.wk, 'DD/MM') AS label,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS completed_count,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND w.due_at IS NOT NULL AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS with_deadline_count,
         (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND w.due_at IS NOT NULL AND w.completed_at <= w.due_at AND w.completed_at >= weeks.wk AND w.completed_at < weeks.wk + INTERVAL '1 week') AS on_time_count,
         (SELECT COALESCE(ROUND(SUM(s.minutes) / 60.0, 1), 0)::numeric FROM public.tessera_work_sessions s JOIN public.tessera_work_items w ON w.id = s.work_item_id WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL AND s.started_at >= weeks.wk AND s.started_at < weeks.wk + INTERVAL '1 week') AS logged_hours
       FROM weeks ORDER BY weeks.wk ASC;`,
      [orgId],
    ),
    sql.query(
      `SELECT type, estimate_minutes, actual_minutes,
              GREATEST(0, EXTRACT(EPOCH FROM (completed_at - created_at)) / 86400.0)::float AS lead_days
         FROM public.tessera_work_items
        WHERE organization_id = $1::uuid AND status_id = 'done' AND completed_at IS NOT NULL AND completed_at >= NOW() - INTERVAL '90 days';`,
      [orgId],
    ),
    sql.query(
      `SELECT s.user_id, s.minutes, w.project_id, COALESCE(w.agency_id, sub.agency_id) AS resolved_agency_id
         FROM public.tessera_work_sessions s
         JOIN public.tessera_work_items w ON w.id = s.work_item_id
         LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
        WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL AND s.started_at >= $2::timestamptz;`,
      [orgId, periodStartIso],
    ),
    sql.query(
      `SELECT w.project_id, s.user_id, SUM(s.minutes)::int AS minutes
         FROM public.tessera_work_sessions s
         JOIN public.tessera_work_items w ON w.id = s.work_item_id
        WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL AND w.project_id IS NOT NULL
        GROUP BY w.project_id, s.user_id;`,
      [orgId],
    ),
    sql.query(
      `SELECT w.project_id,
         COUNT(w.id) FILTER (WHERE w.status_id = 'done')::int AS total_completed_items,
         COUNT(w.id) FILTER (WHERE w.status_id = 'done' AND w.completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled'))::int AS open_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND COALESCE(w.internal_due_at, w.due_at) < NOW())::int AS overdue_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND w.blocked_at IS NOT NULL)::int AS blocked_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id NOT IN ('done', 'canceled') AND w.owner_id IS NULL)::int AS unassigned_items,
         COUNT(w.id) FILTER (WHERE w.archived_at IS NULL AND w.status_id = 'client_approval')::int AS waiting_client_items,
         COALESCE(MAX(NULLIF(w.metadata->>'ig_revision_round', '')::int), 0)::int AS max_rev_rounds
       FROM public.tessera_work_items w
      WHERE w.organization_id = $1::uuid AND w.project_id IS NOT NULL
      GROUP BY w.project_id;`,
      [orgId, periodStartIso],
    ),
    sql.query(
      `WITH agency_items AS (
         SELECT w.id, w.status_id, w.completed_at, w.archived_at, COALESCE(w.internal_due_at, w.due_at) AS effective_due,
                COALESCE(w.agency_id, sub.agency_id) AS resolved_agency_id
           FROM public.tessera_work_items w
           LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
          WHERE w.organization_id = $1::uuid AND COALESCE(w.agency_id, sub.agency_id) IS NOT NULL
       )
       SELECT ag.id, ag.name, COALESCE(GREATEST(ag.financial_value, 0), 0)::numeric AS financial_value,
         (SELECT COUNT(*)::int FROM public.agency_subclients s WHERE s.agency_id = ag.id) AS subclients_count,
         COUNT(ai.id) FILTER (WHERE ai.status_id = 'done' AND ai.completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(ai.id) FILTER (WHERE ai.archived_at IS NULL AND ai.status_id NOT IN ('done', 'canceled'))::int AS open_items,
         COUNT(ai.id) FILTER (WHERE ai.archived_at IS NULL AND ai.status_id NOT IN ('done', 'canceled') AND ai.effective_due < NOW())::int AS overdue_items
       FROM public.agencies ag
       LEFT JOIN agency_items ai ON ai.resolved_agency_id = ag.id
      WHERE ag.status = 'active'
      GROUP BY ag.id
      ORDER BY ag.financial_value DESC NULLS LAST, ag.name ASC;`,
      [orgId, periodStartIso],
    ),
    sql.query(
      `SELECT owner_id,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz)::int AS completed_period,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL)::int AS with_due,
         COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= $2::timestamptz AND due_at IS NOT NULL AND completed_at <= due_at)::int AS on_time
       FROM public.tessera_work_items
      WHERE organization_id = $1::uuid AND owner_id IS NOT NULL
      GROUP BY owner_id;`,
      [orgId, periodStartIso],
    ),
    sql.query(
      `SELECT s.user_id,
         COALESCE(SUM(CASE WHEN s.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END ELSE 0 END), 0)::int AS min_today,
         COALESCE(SUM(CASE WHEN s.started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END ELSE 0 END), 0)::int AS min_week,
         COALESCE(SUM(CASE WHEN s.started_at >= $2::timestamptz
                           THEN CASE WHEN s.ended_at IS NULL THEN LEAST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at))/60), 480) ELSE s.minutes END ELSE 0 END), 0)::int AS min_period
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
      WHERE w.organization_id = $1::uuid
      GROUP BY s.user_id;`,
      [orgId, periodStartIso],
    ),
  ]);

  const { memberRateMap, referenceStudioRate } = buildMemberRateMap(teamSnapshot, finRateRows as any[]);

  const weeklyFlow = buildWeeklyFlow(weeklyRows as any[]);
  const throughputSamples = weeklyFlow.map(w => w.completed_count);
  const avgWeeklyThroughput =
    throughputSamples.length > 0 ? throughputSamples.reduce((a, b) => a + b, 0) / throughputSamples.length : 0;

  const leadStats = computePercentiles((completedSampleRows as any[]).map(r => Number(r.lead_days || 0)));
  const pc = (pulseCounterRows[0] || {}) as any;
  const activeWip = Number(pc.active_wip || 0);
  const littlesLawImpliedDays =
    avgWeeklyThroughput > 0 ? Number(((activeWip / avgWeeklyThroughput) * 7).toFixed(1)) : null;

  const referenceClasses = buildReferenceClasses(completedSampleRows as any[]);

  const projectStatsMap = new Map<string, ProjectStatsAggregate>(
    (projectStatsRows as any[]).map(r => [String(r.project_id), r as ProjectStatsAggregate]),
  );

  const economics = buildAccountsAndProjectsEconomics({
    projects: projectsSnapshot,
    projectStatsMap,
    agenciesRows: agenciesRows as any[],
    periodSessionsRows: periodSessionsRows as any[],
    allTimeProjectSessionsRows: allTimeProjectSessionsRows as any[],
    memberRateMap,
    referenceStudioRate,
    throughputSamples,
    nowMs: now.getTime(),
  });

  const deliveryMap = new Map((memberDeliveryStatsRows as any[]).map(t => [String(t.owner_id), t]));
  const sessMap = new Map((memberSessionStatsRows as any[]).map(s => [String(s.user_id), s]));
  const workforce = buildWorkforceRows({
    teamSnapshot,
    deliveryMap,
    sessMap,
    memberRateMap,
    businessDays,
    canViewSalaries,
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
    ...economics,
    workforce,
  };
}
