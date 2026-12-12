// src/lib/tessera/timesheetBreakdown.ts
// Consulta SQL de sessões e breakdown de Timesheet por período, colaborador e projeto.
import { badRequest, isUuid } from './errors';
import { sqlClient } from './itemQueries';
import {
  DEFAULT_FALLBACK_HOURLY_COST,
  OVERHEAD_DEFAULT,
  type AvailableMonthOption,
  type RawTimesheetRow,
  type TimesheetPayload,
  type TimesheetPeriod,
} from './intelligenceTypes';
import {
  resolveMemberCompensation,
  resolvePeriodMonthRatio,
} from './memberCompensation';
import {
  aggregateTimesheetRows,
  formatYearMonthLabel,
  isValidYearMonth,
  resolveTimesheetPeriodLabel,
} from './timesheetAggregator';
import { resolveMemberWorkProfile } from './workProfile';

export {
  aggregateTimesheetRows,
  formatYearMonthLabel,
  isValidYearMonth,
  resolveTimesheetPeriodLabel,
};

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

  const rateExpr = (userAlias: string) => `ROUND(
    COALESCE(
      NULLIF(cr.hourly_rate, 0),
      CASE WHEN COALESCE(cr.monthly_base_salary, 0) > 0
           THEN (cr.monthly_base_salary * COALESCE(cr.overhead_multiplier, ${OVERHEAD_DEFAULT})) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
           ELSE NULL END,
      CASE WHEN COALESCE(${userAlias}.base_salary, 0) > 0
           THEN (${userAlias}.base_salary * ${OVERHEAD_DEFAULT}) / (COALESCE(tm.weekly_capacity_hours, 30) * 4.333)
           ELSE NULL END,
      ${DEFAULT_FALLBACK_HOURLY_COST}
    ),
    2
  )::numeric(10,2) AS hourly_rate`;

  const [sessionRows, staffRows, availableMonthRows] = await Promise.all([
    sql.query(
      `SELECT s.id, s.work_item_id,
         COALESCE(w.title, 'Demanda sem título') AS task_title,
         COALESCE(w.type, 'design') AS task_type,
         w.status_id,
         COALESCE(w.estimate_minutes, 60)::int AS estimate_minutes,
         COALESCE(w.actual_minutes, 0)::int AS item_actual_minutes,
         w.completed_at, w.project_id,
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
         ${rateExpr('pr_user')},
         s.started_at, s.ended_at, s.source,
         CASE WHEN s.ended_at IS NULL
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
          WHERE f.user_id = s.user_id AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
          ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC LIMIT 1
       ) cr ON TRUE
       LEFT JOIN public.projects p ON p.id = w.project_id
       LEFT JOIN public.profiles pr_client ON pr_client.id = p.client_id
       LEFT JOIN public.agencies ag ON ag.id = w.agency_id
       LEFT JOIN public.agency_subclients sub ON sub.id = w.subclient_id
       WHERE w.organization_id = $1::uuid ${dateFilterSql} ${entityFilterClause}
       ORDER BY s.started_at DESC;`,
      queryParams,
    ),
    sql.query(
      `SELECT p.id, COALESCE(p.nome, p.email, 'Membro') AS name, p.role, p.avatar_url,
         p.base_salary,
         COALESCE(tm.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
         COALESCE(tm.settings, '{}'::jsonb) AS settings,
         ${rateExpr('p')},
         COALESCE((
           SELECT SUM(CASE WHEN s2.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s2.started_at))/60)::int, 0), 480) ELSE COALESCE(s2.minutes, 0) END)
           FROM public.tessera_work_sessions s2
           WHERE s2.user_id = p.id AND s2.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
         ), 0)::int AS min_today,
         COALESCE((
           SELECT SUM(CASE WHEN s2.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s2.started_at))/60)::int, 0), 480) ELSE COALESCE(s2.minutes, 0) END)
           FROM public.tessera_work_sessions s2
           WHERE s2.user_id = p.id AND s2.started_at >= (date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
         ), 0)::int AS min_week
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships tm ON tm.user_id = p.id AND tm.organization_id = $1::uuid
       LEFT JOIN LATERAL (
         SELECT hourly_rate, monthly_base_salary, overhead_multiplier
           FROM public.fin_cost_rates f
          WHERE f.user_id = p.id AND (f.effective_to IS NULL OR f.effective_to >= CURRENT_DATE)
          ORDER BY f.effective_from DESC NULLS LAST, f.created_at DESC LIMIT 1
       ) cr ON TRUE
       WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
         AND COALESCE(p.contract_status, 'active') <> 'dismissed'
       ORDER BY p.nome ASC NULLS LAST;`,
      [orgId],
    ),
    sql.query(
      `SELECT to_char(s.started_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS ym,
         COUNT(*)::int AS sessions_count,
         ROUND(COALESCE(SUM(COALESCE(s.minutes, 0)), 0) / 60.0, 1)::numeric(10,1) AS total_hours
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       WHERE w.organization_id = $1::uuid AND s.ended_at IS NOT NULL
       GROUP BY 1 ORDER BY 1 DESC LIMIT 12;`,
      [orgId],
    ),
  ]);

  const filteredStaff = (options.memberId
    ? (staffRows as any[]).filter(st => st.id === options.memberId)
    : (staffRows as any[])
  ).map(st => {
    const wp = resolveMemberWorkProfile(st.settings);
    const activeClients = wp.assigned_client_ids.length || wp.assigned_project_ids.length;
    return {
      ...st,
      compensation: resolveMemberCompensation(st.settings),
      active_clients_count: activeClients,
    };
  });

  const agg = aggregateTimesheetRows(
    sessionRows as RawTimesheetRow[],
    filteredStaff,
    viewerRole,
    {
      includeZeroHourMembers: !options.projectId,
      periodRatio: resolvePeriodMonthRatio(String(period)),
    },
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
