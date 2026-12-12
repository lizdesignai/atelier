// src/lib/tessera/intelligenceEconomics.ts
// Cálculos financeiros e econômicos do Tessera: cascata de taxa-hora,
// retainers MRR (Instagram + Agências WL) e projetos de escopo fechado.
import {
  computeEmpiricalProjectHealth,
  evaluateAccountEconomics,
  forecastRemainingBacklogDays,
} from './flowMetrics';
import {
  DEFAULT_FALLBACK_HOURLY_COST,
  OVERHEAD_DEFAULT,
  type FixedScopeProjectRow,
  type RetainerAccountRow,
} from './intelligenceTypes';
import { deriveEffectiveHourlyRate, hasConfiguredCompensation } from './memberCompensation';
import type { ActiveProjectSnapshot, OrgTeamMemberSnapshot } from './operationalSnapshot';

export interface MemberRateInfo {
  rate: number;
  source: 'fin_cost_rates' | 'base_salary' | 'studio_default' | 'contract_model';
  baseSalary: number | null;
}

export interface ProjectStatsAggregate {
  project_id: string;
  total_completed_items: number;
  completed_period: number;
  open_items: number;
  overdue_items: number;
  blocked_items: number;
  unassigned_items: number;
  waiting_client_items: number;
  max_rev_rounds: number;
}

export function buildMemberRateMap(
  teamSnapshot: OrgTeamMemberSnapshot[],
  finRateRows: Array<{
    user_id: string;
    hourly_rate: number | null;
    monthly_base_salary: number | null;
    overhead_multiplier: number | null;
  }>,
): { memberRateMap: Map<string, MemberRateInfo>; referenceStudioRate: number } {
  const finByUser = new Map(finRateRows.map(r => [String(r.user_id), r]));
  const memberRateMap = new Map<string, MemberRateInfo>();

  for (const s of teamSnapshot) {
    const capWeek = s.weekly_capacity_hours || 30;
    const monthlyHours = capWeek * 4.333;
    const fin = finByUser.get(s.id);
    const finHourly = Number(fin?.hourly_rate || 0);
    const finSalary = Number(fin?.monthly_base_salary || 0);
    const finOverhead = Number(fin?.overhead_multiplier || OVERHEAD_DEFAULT);
    const profSalary = Number(s.base_salary || 0);

    if (s.compensation && hasConfiguredCompensation(s.compensation)) {
      const activeClientsCount =
        s.work_profile.assigned_client_ids.length || s.work_profile.assigned_project_ids.length;
      const derived = deriveEffectiveHourlyRate(
        s.compensation,
        capWeek,
        activeClientsCount,
        finHourly > 0 ? finHourly : DEFAULT_FALLBACK_HOURLY_COST,
      );
      memberRateMap.set(s.id, {
        rate: derived,
        source: 'contract_model',
        baseSalary: s.compensation.monthly_fixed_value > 0 ? s.compensation.monthly_fixed_value : finSalary > 0 ? finSalary : null,
      });
    } else if (finHourly > 0) {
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

  return { memberRateMap, referenceStudioRate };
}

export function buildAccountsAndProjectsEconomics(params: {
  projects: ActiveProjectSnapshot[];
  projectStatsMap: Map<string, ProjectStatsAggregate>;
  agenciesRows: any[];
  periodSessionsRows: any[];
  allTimeProjectSessionsRows: any[];
  memberRateMap: Map<string, MemberRateInfo>;
  referenceStudioRate: number;
  throughputSamples: number[];
  nowMs: number;
}) {
  const {
    projects,
    projectStatsMap,
    agenciesRows,
    periodSessionsRows,
    allTimeProjectSessionsRows,
    memberRateMap,
    referenceStudioRate,
    throughputSamples,
    nowMs,
  } = params;

  const projPeriodAcc = new Map<string, { minutes: number; cost: number }>();
  const agencyPeriodAcc = new Map<string, { minutes: number; cost: number }>();

  for (const s of periodSessionsRows) {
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

  const projAllTimeAcc = new Map<string, { minutes: number; cost: number }>();
  for (const s of allTimeProjectSessionsRows) {
    const mins = Number(s.minutes || 0);
    if (mins <= 0 || !s.project_id) continue;
    const rate = memberRateMap.get(s.user_id)?.rate ?? referenceStudioRate;
    const cur = projAllTimeAcc.get(s.project_id) || { minutes: 0, cost: 0 };
    cur.minutes += mins;
    cur.cost += (mins / 60) * rate;
    projAllTimeAcc.set(s.project_id, cur);
  }

  const retainerAccounts: RetainerAccountRow[] = [];
  const fixedProjects: FixedScopeProjectRow[] = [];

  for (const pr of projects) {
    const stats = projectStatsMap.get(pr.id);
    const svc = `${pr.service_type} ${pr.package_label}`.toLowerCase();
    const isRetainer = svc.includes('instagram') || svc.includes('gestão') || svc.startsWith('pacote');
    const fee = pr.financial_value;

    if (isRetainer) {
      const acc = projPeriodAcc.get(pr.id) || { minutes: 0, cost: 0 };
      const hoursWorked = Number((acc.minutes / 60).toFixed(1));
      const opCost = Number(acc.cost.toFixed(2));
      const completedPeriod = stats?.completed_period ?? 0;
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
        name: pr.title,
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
        open_items: stats?.open_items ?? 0,
        overdue_items: stats?.overdue_items ?? 0,
        diagnosis: econ.diagnosis,
        tone: econ.tone,
      });
    } else {
      const acc = projAllTimeAcc.get(pr.id) || { minutes: 0, cost: 0 };
      const totalHours = Number((acc.minutes / 60).toFixed(1));
      const totalCost = Number(acc.cost.toFixed(2));
      const totalDone = stats?.total_completed_items ?? 0;
      const openItems = stats?.open_items ?? 0;
      const overdueItems = stats?.overdue_items ?? 0;
      const blockedItems = stats?.blocked_items ?? 0;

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
        unassignedItems: stats?.unassigned_items ?? 0,
        waitingClientItems: stats?.waiting_client_items ?? 0,
        maxRevisionRounds: stats?.max_rev_rounds ?? 0,
        budgetBurnPct: econ.appetiteHours > 0 ? econ.burnPct : null,
        isContractPastDue: Boolean(dueMs && dueMs < nowMs),
      });

      const mc = forecastRemainingBacklogDays(openItems, throughputSamples);
      const totalScope = totalDone + openItems;
      const progressPct = totalScope > 0 ? Math.round((totalDone / totalScope) * 100) : 0;

      fixedProjects.push({
        id: pr.id,
        name: pr.title,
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
        target_due_date: pr.target_due_date,
        forecast_p50_days: mc.p50Days,
        forecast_p85_days: mc.p85Days,
      });
    }
  }

  for (const ag of agenciesRows) {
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

  return {
    retainers: {
      total_mrr: totalMrr,
      total_cost: totalRetainerCost,
      blended_margin_pct: blendedMarginPct,
      accounts: retainerAccounts,
    },
    fixed_projects: fixedProjects,
  };
}
