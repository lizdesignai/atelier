import { describe, expect, it } from 'vitest';
import type { RawTimesheetRow } from '../intelligenceTypes';
import {
  computeMemberPeriodCost,
  deriveEffectiveHourlyRate,
  formatCompensationSummary,
  resolveMemberCompensation,
  resolvePeriodMonthRatio,
  sanitizeMemberCompensation,
} from '../memberCompensation';
import { aggregateTimesheetRows } from '../timesheetAggregator';

function makeSessionRow(overrides: Partial<RawTimesheetRow> = {}): RawTimesheetRow {
  return {
    id: 'sess-1',
    work_item_id: 'item-1',
    task_title: 'Logo Concept',
    task_type: 'design',
    status_id: 'in_progress',
    estimate_minutes: 60,
    item_actual_minutes: 60,
    completed_at: null,
    project_id: 'proj-1',
    project_title: 'Marca A',
    client_name: 'Cliente A',
    user_id: 'u1',
    user_name: 'Maria',
    user_role: 'colaborador',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 80,
    started_at: '2026-12-10T10:00:00Z',
    ended_at: '2026-12-10T12:00:00Z',
    source: 'focus_timer',
    duration_minutes: 120,
    session_date: '2026-12-10',
    week_start: '2026-12-07',
    ...overrides,
  };
}

describe('tessera/memberCompensation', () => {
  it('sanitiza entradas inválidas e aplica fallback seguro de base_salary', () => {
    const cleaned = sanitizeMemberCompensation({
      contract_model: 'invalid_model',
      monthly_fixed_value: -100,
      per_demand_value: '250.5',
      per_client_value: 'abc',
      hourly_rate_override: 0,
    });

    expect(cleaned).toEqual({
      contract_model: 'fixed',
      monthly_fixed_value: 0,
      per_demand_value: 250.5,
      per_client_value: 0,
      hourly_rate_override: null,
    });

    const fromFallback = resolveMemberCompensation({}, 3200, 95);
    expect(fromFallback).toEqual({
      contract_model: 'fixed',
      monthly_fixed_value: 3200,
      per_demand_value: 0,
      per_client_value: 0,
      hourly_rate_override: 95,
    });
  });

  it('calcula corretamente os 4 modelos contratuais nos períodos mensais, semanais e trimestrais', () => {
    const monthRatio = resolvePeriodMonthRatio('month');
    const weekRatio = resolvePeriodMonthRatio('week');
    const qRatio = resolvePeriodMonthRatio('90d');

    expect(monthRatio).toBe(1);
    expect(weekRatio).toBeCloseTo(5 / 22, 4);
    expect(qRatio).toBe(3);

    const fixed = computeMemberPeriodCost(
      { contract_model: 'fixed', monthly_fixed_value: 4400, per_demand_value: 0, per_client_value: 0, hourly_rate_override: null },
      { hoursWorked: 20, demandsCount: 5, activeClientsCount: 3, periodRatio: weekRatio, fallbackHourlyRate: 65 },
    );
    expect(fixed.totalCost).toBe(1000);
    expect(fixed.usedContractModel).toBe(true);

    const perDemand = computeMemberPeriodCost(
      { contract_model: 'per_demand', monthly_fixed_value: 0, per_demand_value: 120, per_client_value: 0, hourly_rate_override: null },
      { hoursWorked: 12, demandsCount: 7, activeClientsCount: 2, periodRatio: 1, fallbackHourlyRate: 65 },
    );
    expect(perDemand.totalCost).toBe(840);
    expect(perDemand.usedContractModel).toBe(true);

    const fixedPlusClient = computeMemberPeriodCost(
      { contract_model: 'fixed_plus_client', monthly_fixed_value: 2500, per_demand_value: 0, per_client_value: 400, hourly_rate_override: null },
      { hoursWorked: 40, demandsCount: 10, activeClientsCount: 3, periodRatio: 1, fallbackHourlyRate: 65 },
    );
    expect(fixedPlusClient.totalCost).toBe(3700);
    expect(fixedPlusClient.usedContractModel).toBe(true);

    const fixedPlusDemand = computeMemberPeriodCost(
      { contract_model: 'fixed_plus_demand', monthly_fixed_value: 1800, per_demand_value: 90, per_client_value: 0, hourly_rate_override: null },
      { hoursWorked: 30, demandsCount: 8, activeClientsCount: 2, periodRatio: 1, fallbackHourlyRate: 65 },
    );
    expect(fixedPlusDemand.totalCost).toBe(2520);
    expect(fixedPlusDemand.usedContractModel).toBe(true);
  });

  it('deriva custo-hora efetivo e resume contrato de forma legível', () => {
    const comp = {
      contract_model: 'fixed_plus_client' as const,
      monthly_fixed_value: 2000,
      per_demand_value: 0,
      per_client_value: 500,
      hourly_rate_override: null,
    };
    expect(formatCompensationSummary(comp)).toBe('Fixo + Cliente · R$ 2.000 + R$ 500/cli');
    expect(deriveEffectiveHourlyRate(comp, 30, 2, 65)).toBeCloseTo(3000 / (30 * 4.333), 2);
  });

  it('aggregateTimesheetRows aplica o modelo contratual de cada colaborador e soma o total', () => {
    const rows = [
      makeSessionRow({ id: 's1', user_id: 'u1', user_name: 'Ana', work_item_id: 'w1', duration_minutes: 120, hourly_rate: 70 }),
      makeSessionRow({ id: 's2', user_id: 'u1', user_name: 'Ana', work_item_id: 'w2', duration_minutes: 60, hourly_rate: 70 }),
      makeSessionRow({ id: 's3', user_id: 'u2', user_name: 'Bruno', work_item_id: 'w3', duration_minutes: 180, hourly_rate: 100 }),
    ];

    const staff = [
      {
        id: 'u1',
        name: 'Ana',
        role: 'colaborador',
        avatar_url: null,
        weekly_capacity_hours: 30,
        hourly_rate: 70,
        compensation: {
          contract_model: 'per_demand' as const,
          monthly_fixed_value: 0,
          per_demand_value: 150,
          per_client_value: 0,
          hourly_rate_override: null,
        },
        active_clients_count: 1,
      },
      {
        id: 'u2',
        name: 'Bruno',
        role: 'colaborador',
        avatar_url: null,
        weekly_capacity_hours: 30,
        hourly_rate: 100,
      },
    ];

    const result = aggregateTimesheetRows(rows, staff, 'admin', {
      includeZeroHourMembers: true,
      periodRatio: 1,
    });

    const bruno = result.by_member.find(m => m.user_id === 'u2')!;
    const ana = result.by_member.find(m => m.user_id === 'u1')!;

    expect(ana.total_cost).toBe(300); // 2 demandas * R$ 150
    expect(ana.compensation_summary).toContain('Por Demanda');
    expect(bruno.total_cost).toBe(300); // 3h * R$ 100/h fallback sem modelo configurado
    expect(result.totals.total_cost).toBe(600);

    const w1 = result.by_demand.find(d => d.work_item_id === 'w1')!;
    const w2 = result.by_demand.find(d => d.work_item_id === 'w2')!;
    const w3 = result.by_demand.find(d => d.work_item_id === 'w3')!;

    expect(w1.total_cost).toBe(150);
    expect(w1.period_cost).toBe(150);
    expect(w1.cost_basis_label).toBe('Por demanda');
    expect(w2.total_cost).toBe(150);
    expect(w2.period_cost).toBe(150);
    expect(w3.total_cost).toBe(300);
    expect(w3.cost_basis_label).toBeUndefined();
  });

  it('calcula by_demand para fixed_plus_demand e demanda mista (per_demand + fixed)', () => {
    const rows = [
      // Carla (fixed_plus_demand: R$ 1300/mês em 30h/sem -> ~R$ 10/h + R$ 80/dem) trabalha 2h em w-fpd
      makeSessionRow({
        id: 's-fpd',
        user_id: 'u-carla',
        user_name: 'Carla',
        work_item_id: 'w-fpd',
        duration_minutes: 120,
        item_actual_minutes: 120,
      }),
      // Demanda mista: Ana (per_demand R$ 150) 1h + Bruno (fixed R$ 100/h override) 2h
      makeSessionRow({
        id: 's-mix-1',
        user_id: 'u-ana',
        user_name: 'Ana',
        work_item_id: 'w-mix',
        duration_minutes: 60,
        item_actual_minutes: 180,
      }),
      makeSessionRow({
        id: 's-mix-2',
        user_id: 'u-bruno',
        user_name: 'Bruno',
        work_item_id: 'w-mix',
        duration_minutes: 120,
        item_actual_minutes: 180,
      }),
    ];

    const staff = [
      {
        id: 'u-carla',
        name: 'Carla',
        role: 'colaborador',
        avatar_url: null,
        weekly_capacity_hours: 30,
        hourly_rate: 65,
        compensation: {
          contract_model: 'fixed_plus_demand' as const,
          monthly_fixed_value: 1299.9,
          per_demand_value: 80,
          per_client_value: 0,
          hourly_rate_override: null,
        },
      },
      {
        id: 'u-ana',
        name: 'Ana',
        role: 'colaborador',
        avatar_url: null,
        weekly_capacity_hours: 30,
        hourly_rate: 70,
        compensation: {
          contract_model: 'per_demand' as const,
          monthly_fixed_value: 0,
          per_demand_value: 150,
          per_client_value: 0,
          hourly_rate_override: null,
        },
      },
      {
        id: 'u-bruno',
        name: 'Bruno',
        role: 'colaborador',
        avatar_url: null,
        weekly_capacity_hours: 30,
        hourly_rate: 100,
        compensation: {
          contract_model: 'fixed' as const,
          monthly_fixed_value: 0,
          per_demand_value: 0,
          per_client_value: 0,
          hourly_rate_override: 100,
        },
      },
    ];

    const result = aggregateTimesheetRows(rows, staff, 'admin', { periodRatio: 1 });
    const dFpd = result.by_demand.find(d => d.work_item_id === 'w-fpd')!;
    const dMix = result.by_demand.find(d => d.work_item_id === 'w-mix')!;

    expect(dFpd.cost_basis_label).toBe('Fixo + demanda');
    expect(dFpd.period_cost).toBeCloseTo(100, 1); // R$ 80 + 2h * (1299.9 / (30 * 4.333)) = 80 + 20 = 100

    expect(dMix.cost_basis_label).toBe('Misto (por demanda)');
    expect(dMix.period_cost).toBe(350); // R$ 150 + 2h * R$ 100
  });
});
