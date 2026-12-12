// src/lib/tessera/intelligenceMetrics.ts
// Transformadores puros do painel de inteligência: fluxo semanal, classes de referência e equipe.
import { computePercentiles, evaluateUtilizationZone } from './flowMetrics';
import type { MemberRateInfo } from './intelligenceEconomics';
import { formatCompensationSummary } from './memberCompensation';
import type {
  ReferenceClassRow,
  WeeklyFlowPoint,
  WorkforceMemberRow,
} from './intelligenceTypes';
import type { OrgTeamMemberSnapshot } from './operationalSnapshot';

export function buildWeeklyFlow(weeklyRows: any[]): WeeklyFlowPoint[] {
  return weeklyRows.map(r => {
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
}

export function buildReferenceClasses(completedSampleRows: any[]): ReferenceClassRow[] {
  const byType = new Map<string, { est: number[]; act: number[]; lead: number[] }>();
  for (const r of completedSampleRows) {
    const t = String(r.type || 'task');
    const g = byType.get(t) ?? { est: [], act: [], lead: [] };
    g.est.push(Number(r.estimate_minutes || 60));
    if (Number(r.actual_minutes) > 0) g.act.push(Number(r.actual_minutes));
    g.lead.push(Number(r.lead_days || 0));
    byType.set(t, g);
  }

  return Array.from(byType.entries())
    .filter(([, g]) => g.est.length >= 3)
    .map(([type, g]) => {
      const actStats = computePercentiles(g.act);
      const leadTypeStats = computePercentiles(g.lead);
      return {
        type,
        completed_count: g.est.length,
        timed_count: g.act.length,
        avg_estimated_minutes: Math.round(g.est.reduce((a, b) => a + b, 0) / g.est.length),
        p50_actual_minutes: Math.round(actStats.p50),
        p85_actual_minutes: Math.round(actStats.p85),
        p50_lead_days: leadTypeStats.p50,
        p85_lead_days: leadTypeStats.p85,
      };
    })
    .sort((a, b) => b.completed_count - a.completed_count);
}

export function buildWorkforceRows(params: {
  teamSnapshot: OrgTeamMemberSnapshot[];
  deliveryMap: Map<string, any>;
  sessMap: Map<string, any>;
  memberRateMap: Map<string, MemberRateInfo>;
  businessDays: number;
  canViewSalaries: boolean;
}): WorkforceMemberRow[] {
  const { teamSnapshot, deliveryMap, sessMap, memberRateMap, businessDays, canViewSalaries } = params;
  return teamSnapshot.map(m => {
    const periodCapHours = Number(((m.weekly_capacity_hours / 5) * businessDays).toFixed(1));
    const sess = sessMap.get(m.id) || {};
    const dStats = deliveryMap.get(m.id) || {};
    const hoursPeriod = Number((Number(sess.min_period || 0) / 60).toFixed(1));
    const utilizationPct = periodCapHours > 0 ? Math.round((hoursPeriod / periodCapHours) * 100) : 0;
    const zone = evaluateUtilizationZone(utilizationPct);
    const withDue = Number(dStats.with_due || 0);
    const onTime = Number(dStats.on_time || 0);
    const rateInfo = memberRateMap.get(m.id)!;
    const activeClientsCount =
      m.work_profile.assigned_client_ids.length || m.work_profile.assigned_project_ids.length;

    return {
      id: m.id,
      name: m.name,
      role: m.role,
      cargo: m.cargo,
      avatar_url: m.avatar_url,
      skills: m.skills,
      weekly_capacity_hours: m.weekly_capacity_hours,
      deadline_buffer_days: m.deadline_buffer_days,
      hours_today: Number((Number(sess.min_today || 0) / 60).toFixed(1)),
      hours_week: Number((Number(sess.min_week || 0) / 60).toFixed(1)),
      hours_period: hoursPeriod,
      period_capacity_hours: periodCapHours,
      utilization_pct: utilizationPct,
      utilization_zone: zone.zone,
      utilization_label: zone.label,
      completed_period: Number(dStats.completed_period || 0),
      on_time_pct: withDue > 0 ? Math.round((onTime / withDue) * 100) : null,
      open_assigned: m.open_items_count,
      overdue_assigned: m.overdue_items_count,
      in_progress_now: m.in_progress_now,
      cost_source: rateInfo.source,
      active_clients_count: activeClientsCount,
      ...(canViewSalaries
        ? {
            hourly_cost_rate: rateInfo.rate,
            monthly_base_salary: rateInfo.baseSalary,
            compensation: m.compensation,
            compensation_summary: formatCompensationSummary(m.compensation),
          }
        : {}),
    };
  });
}
