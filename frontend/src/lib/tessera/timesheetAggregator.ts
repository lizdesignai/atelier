// src/lib/tessera/timesheetAggregator.ts
// Agregador puro de sessões de timesheet por Dia, Semana, Colaborador e Demanda.
import { can, isManagementRole } from '@/lib/rbac';
import {
  DEFAULT_FALLBACK_HOURLY_COST,
  type RawTimesheetRow,
  type TimesheetDayGroup,
  type TimesheetDemandSummary,
  type TimesheetMemberSummary,
  type TimesheetPayload,
  type TimesheetPeriod,
  type TimesheetSessionRow,
  type TimesheetWeekGroup,
} from './intelligenceTypes';
import {
  computeMemberPeriodCost,
  deriveEffectiveHourlyRate,
  formatCompensationSummary,
  hasConfiguredCompensation,
  type MemberCompensationConfig,
} from './memberCompensation';

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function isValidYearMonth(v: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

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
    compensation?: MemberCompensationConfig;
    active_clients_count?: number;
  }>,
  viewerRole: string,
  options: { includeZeroHourMembers?: boolean; periodRatio?: number } = {},
): Pick<TimesheetPayload, 'is_manager' | 'can_view_salaries' | 'totals' | 'by_member' | 'by_week' | 'by_day' | 'by_demand'> {
  const isManager = isManagementRole(viewerRole);
  const canViewSalaries = can(viewerRole, 'view_individual_salaries');
  const periodRatio = options.periodRatio ?? 1;

  let totalMinutes = 0;
  const distinctUsers = new Set<string>();
  const distinctTasks = new Set<string>();

  const dayMap = new Map<string, { date: string; date_label: string; total_minutes: number; total_cost: number; by_member_mins: Record<string, number>; sessions: TimesheetSessionRow[] }>();
  const weekMap = new Map<string, { week_start: string; week_label: string; total_minutes: number; total_cost: number; sessions_count: number; demands: Set<string>; by_member_mins: Record<string, number> }>();
  const memberMap = new Map<string, { user_id: string; user_name: string; user_role: string; user_avatar: string | null; weekly_capacity_hours: number; hourly_rate: number; min_today: number; min_week: number; total_minutes: number; total_cost: number; sessions_count: number; tasks: Set<string>; clients: Set<string>; compensation?: MemberCompensationConfig; active_clients_count: number }>();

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
        clients: new Set<string>(),
        compensation: st.compensation,
        active_clients_count: Number(st.active_clients_count || 0),
      });
    }
  }

  const demandMap = new Map<string, { work_item_id: string; title: string; type: string; status_id: string; project_title: string; client_name: string; collaborators: Map<string, string>; member_minutes: Map<string, number>; member_fallback_rates: Map<string, number>; period_minutes: number; period_cost: number; item_actual_minutes: number; estimate_minutes: number; completed_at: string | null }>();

  for (const r of rawRows) {
    const mins = Math.max(0, Number(r.duration_minutes) || 0);
    const rate = Number(r.hourly_rate) || DEFAULT_FALLBACK_HOURLY_COST;
    const cost = Math.round((mins / 60) * rate * 100) / 100;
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
    if (mins > 0) distinctUsers.add(r.user_id);
    distinctTasks.add(r.work_item_id);

    if (!dayMap.has(r.session_date)) {
      const d = new Date(`${r.session_date}T12:00:00Z`);
      const label = Number.isNaN(d.getTime())
        ? r.session_date
        : d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
      dayMap.set(r.session_date, { date: r.session_date, date_label: label, total_minutes: 0, total_cost: 0, by_member_mins: {}, sessions: [] });
    }
    const dayEntry = dayMap.get(r.session_date)!;
    dayEntry.total_minutes += mins;
    dayEntry.total_cost += cost;
    dayEntry.by_member_mins[r.user_name] = (dayEntry.by_member_mins[r.user_name] || 0) + mins;
    dayEntry.sessions.push(sessRow);

    if (!weekMap.has(weekStart)) {
      weekMap.set(weekStart, { week_start: weekStart, week_label: weekLabel, total_minutes: 0, total_cost: 0, sessions_count: 0, demands: new Set<string>(), by_member_mins: {} });
    }
    const weekEntry = weekMap.get(weekStart)!;
    weekEntry.total_minutes += mins;
    weekEntry.total_cost += cost;
    weekEntry.sessions_count += 1;
    weekEntry.demands.add(r.work_item_id);
    weekEntry.by_member_mins[r.user_name] = (weekEntry.by_member_mins[r.user_name] || 0) + mins;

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
        clients: new Set<string>(),
        compensation: staffMatch?.compensation,
        active_clients_count: Number(staffMatch?.active_clients_count || 0),
      });
    }
    const memberEntry = memberMap.get(r.user_id)!;
    memberEntry.total_minutes += mins;
    memberEntry.total_cost += cost;
    memberEntry.sessions_count += 1;
    memberEntry.tasks.add(r.work_item_id);
    if (r.client_name && r.client_name !== 'Studio Veronna') memberEntry.clients.add(r.client_name);

    if (!demandMap.has(r.work_item_id)) {
      demandMap.set(r.work_item_id, {
        work_item_id: r.work_item_id,
        title: r.task_title,
        type: r.task_type,
        status_id: r.status_id || 'ready',
        project_title: r.project_title,
        client_name: r.client_name,
        collaborators: new Map(),
        member_minutes: new Map(),
        member_fallback_rates: new Map(),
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
    demandEntry.member_minutes.set(r.user_id, (demandEntry.member_minutes.get(r.user_id) || 0) + mins);
    if (!demandEntry.member_fallback_rates.has(r.user_id)) {
      demandEntry.member_fallback_rates.set(r.user_id, rate);
    }
  }

  const toHoursMap = (minsMap: Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const [k, m] of Object.entries(minsMap)) out[k] = Math.round((m / 60) * 10) / 10;
    return out;
  };

  const byDay: TimesheetDayGroup[] = Array.from(dayMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(d => ({
      date: d.date,
      date_label: d.date_label,
      total_minutes: d.total_minutes,
      total_hours: Math.round((d.total_minutes / 60) * 10) / 10,
      ...(isManager ? { total_cost: Math.round(d.total_cost * 100) / 100 } : {}),
      by_member_hours: toHoursMap(d.by_member_mins),
      sessions: d.sessions,
    }));

  const byWeek: TimesheetWeekGroup[] = Array.from(weekMap.values())
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .map(w => ({
      week_start: w.week_start,
      week_label: w.week_label,
      total_minutes: w.total_minutes,
      total_hours: Math.round((w.total_minutes / 60) * 10) / 10,
      ...(isManager ? { total_cost: Math.round(w.total_cost * 100) / 100 } : {}),
      sessions_count: w.sessions_count,
      demands_count: w.demands.size,
      by_member_hours: toHoursMap(w.by_member_mins),
    }));

  const byMember: TimesheetMemberSummary[] = Array.from(memberMap.values())
    .map(m => {
      const hoursWorked = Math.round((m.total_minutes / 60) * 10) / 10;
      const tasksCount = m.tasks.size;
      const effectiveClients = m.active_clients_count > 0 ? m.active_clients_count : m.clients.size;
      const costCalc = computeMemberPeriodCost(m.compensation, {
        hoursWorked,
        demandsCount: tasksCount,
        activeClientsCount: effectiveClients,
        periodRatio,
        fallbackHourlyRate: m.hourly_rate,
      });
      const tCost = costCalc.usedContractModel ? costCalc.totalCost : Math.round(m.total_cost * 100) / 100;

      return {
        user_id: m.user_id,
        user_name: m.user_name,
        user_role: m.user_role,
        user_avatar: m.user_avatar,
        weekly_capacity_hours: m.weekly_capacity_hours,
        ...(canViewSalaries
          ? {
              hourly_rate: m.hourly_rate,
              ...(m.compensation ? { compensation: m.compensation, compensation_summary: formatCompensationSummary(m.compensation) } : {}),
            }
          : {}),
        hours_today: Math.round((m.min_today / 60) * 10) / 10,
        hours_week: Math.round((m.min_week / 60) * 10) / 10,
        total_minutes: m.total_minutes,
        total_hours: hoursWorked,
        active_clients_count: effectiveClients,
        ...(isManager
          ? {
              total_cost: tCost,
              avg_cost_per_demand: tasksCount > 0 ? Math.round((tCost / tasksCount) * 100) / 100 : 0,
              cost_breakdown: costCalc.breakdownLabel,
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

      let perCostRaw = 0;
      let hourlyOnlyCost = 0;
      let hourlyOnlyMins = 0;
      let hasPerDemand = false;
      let hasFixedPlusDemand = false;
      let allPerDemandOnly = d.member_minutes.size > 0;

      for (const [uid, mMins] of d.member_minutes.entries()) {
        const m = memberMap.get(uid);
        const comp = m?.compensation;
        const effectiveClients = m ? (m.active_clients_count > 0 ? m.active_clients_count : m.clients.size) : 0;
        const fallbackRate = m?.hourly_rate || d.member_fallback_rates.get(uid) || DEFAULT_FALLBACK_HOURLY_COST;

        if (comp?.contract_model === 'per_demand' && comp.per_demand_value > 0) {
          perCostRaw += comp.per_demand_value;
          hasPerDemand = true;
        } else if (comp?.contract_model === 'fixed_plus_demand' && hasConfiguredCompensation(comp)) {
          const hourlyPart =
            comp.monthly_fixed_value > 0 || comp.hourly_rate_override
              ? (mMins / 60) * deriveEffectiveHourlyRate(comp, m?.weekly_capacity_hours || 30, effectiveClients, fallbackRate)
              : 0;
          perCostRaw += comp.per_demand_value + hourlyPart;
          hourlyOnlyCost += hourlyPart;
          hourlyOnlyMins += mMins;
          hasFixedPlusDemand = true;
          allPerDemandOnly = false;
        } else {
          const effRate =
            comp && (hasConfiguredCompensation(comp) || (comp.hourly_rate_override && comp.hourly_rate_override > 0))
              ? deriveEffectiveHourlyRate(comp, m?.weekly_capacity_hours || 30, effectiveClients, fallbackRate)
              : fallbackRate;
          const contrib = (mMins / 60) * effRate;
          perCostRaw += contrib;
          hourlyOnlyCost += contrib;
          hourlyOnlyMins += mMins;
          allPerDemandOnly = false;
        }
      }

      const perCost = Math.round(perCostRaw * 100) / 100;
      const effectiveRate =
        hourlyOnlyMins > 0
          ? hourlyOnlyCost / (hourlyOnlyMins / 60)
          : d.period_minutes > 0
            ? perCostRaw / (d.period_minutes / 60)
            : DEFAULT_FALLBACK_HOURLY_COST;
      const allTimeCost =
        allPerDemandOnly && hasPerDemand
          ? perCost
          : actualMins > d.period_minutes
            ? Math.round((perCostRaw + ((actualMins - d.period_minutes) / 60) * effectiveRate) * 100) / 100
            : perCost;

      const costBasisLabel =
        allPerDemandOnly && hasPerDemand
          ? 'Por demanda'
          : hasFixedPlusDemand
            ? 'Fixo + demanda'
            : hasPerDemand
              ? 'Misto (por demanda)'
              : undefined;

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
        ...(isManager ? { total_cost: allTimeCost, ...(costBasisLabel ? { cost_basis_label: costBasisLabel } : {}) } : {}),
        completed_at: d.completed_at,
      };
    })
    .sort((a, b) => (b.period_minutes - a.period_minutes) || (b.actual_minutes - a.actual_minutes));

  const roundedTotalCost = Math.round(
    byMember.reduce((sum, m) => sum + Number(m.total_cost || 0), 0) * 100,
  ) / 100;
  const demandsCount = distinctTasks.size;

  return {
    is_manager: isManager,
    can_view_salaries: canViewSalaries,
    totals: {
      total_minutes: totalMinutes,
      total_hours: Math.round((totalMinutes / 60) * 10) / 10,
      ...(isManager ? { total_cost: roundedTotalCost, avg_cost_per_demand: demandsCount > 0 ? Math.round((roundedTotalCost / demandsCount) * 100) / 100 : 0 } : {}),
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
