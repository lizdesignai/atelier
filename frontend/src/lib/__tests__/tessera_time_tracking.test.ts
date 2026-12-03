import { describe, expect, it } from 'vitest';
import {
  aggregateTimesheetRows,
  formatYearMonthLabel,
  isValidYearMonth,
  resolveTimesheetPeriodLabel,
  type RawTimesheetRow,
} from '@/lib/tessera/tesseraIntelligence';

const MOCK_STAFF = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Liz Oliveira',
    role: 'admin',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 80,
    min_today: 90,
    min_week: 360,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Júlia Gabrielly',
    role: 'colaborador',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 50,
    min_today: 120,
    min_week: 480,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Henrik Gois',
    role: 'colaborador',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 45,
    min_today: 0,
    min_week: 60,
  },
];

const MOCK_SESSIONS: RawTimesheetRow[] = [
  {
    id: 'sess-1',
    work_item_id: 'item-a',
    task_title: 'Identidade Visual Marca X',
    task_type: 'design',
    status_id: 'done',
    estimate_minutes: 120,
    item_actual_minutes: 180,
    completed_at: '2026-11-12T18:00:00Z',
    project_id: 'proj-1',
    project_title: 'Marca X',
    client_name: 'Cliente X',
    user_id: '11111111-1111-4111-8111-111111111111',
    user_name: 'Liz Oliveira',
    user_role: 'admin',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 80, // 60m -> R$ 80.00
    started_at: '2026-11-10T13:00:00Z',
    ended_at: '2026-11-10T14:00:00Z',
    source: 'focus_timer',
    duration_minutes: 60,
    session_date: '2026-11-10',
    week_start: '2026-11-09',
  },
  {
    id: 'sess-2',
    work_item_id: 'item-a',
    task_title: 'Identidade Visual Marca X',
    task_type: 'design',
    status_id: 'done',
    estimate_minutes: 120,
    item_actual_minutes: 180,
    completed_at: '2026-11-12T18:00:00Z',
    project_id: 'proj-1',
    project_title: 'Marca X',
    client_name: 'Cliente X',
    user_id: '22222222-2222-4222-8222-222222222222',
    user_name: 'Júlia Gabrielly',
    user_role: 'colaborador',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 50, // 120m -> R$ 100.00
    started_at: '2026-11-11T14:00:00Z',
    ended_at: '2026-11-11T16:00:00Z',
    source: 'tessera_focus',
    duration_minutes: 120,
    session_date: '2026-11-11',
    week_start: '2026-11-09',
  },
  {
    id: 'sess-3',
    work_item_id: 'item-b',
    task_title: 'Carrossel Feed Dra. Ana',
    task_type: 'carrossel',
    status_id: 'in_progress',
    estimate_minutes: 60,
    item_actual_minutes: 90, // 30m logged in an earlier month + 60m in this period
    completed_at: null,
    project_id: 'proj-2',
    project_title: 'Dra. Ana',
    client_name: 'Dra. Ana',
    user_id: '22222222-2222-4222-8222-222222222222',
    user_name: 'Júlia Gabrielly',
    user_role: 'colaborador',
    avatar_url: null,
    weekly_capacity_hours: 30,
    hourly_rate: 50, // 60m -> R$ 50.00
    started_at: '2026-11-18T10:00:00Z',
    ended_at: '2026-11-18T11:00:00Z',
    source: 'legacy_backfill',
    duration_minutes: 60,
    session_date: '2026-11-18',
    week_start: '2026-11-16',
  },
];

describe('Tessera Time Tracking & Unit Economics (Custo/Demanda)', () => {
  it('valida períodos YYYY-MM e rótulos em português', () => {
    expect(isValidYearMonth('2026-11')).toBe(true);
    expect(isValidYearMonth('2026-13')).toBe(false);
    expect(isValidYearMonth('month')).toBe(false);
    expect(formatYearMonthLabel('2026-11')).toBe('Novembro 2026');
    expect(resolveTimesheetPeriodLabel('prev_month')).toBe('Mês Anterior');
    expect(resolveTimesheetPeriodLabel('2026-10')).toBe('Outubro 2026');
  });

  it('consolida horas e custo/demanda por dia, semana e colaborador para Admin', () => {
    const res = aggregateTimesheetRows(MOCK_SESSIONS, MOCK_STAFF, 'admin', {
      includeZeroHourMembers: true,
    });

    expect(res.is_manager).toBe(true);
    expect(res.can_view_salaries).toBe(true);

    // Totais: 60 + 120 + 60 = 240 min (4h); Custo: 80 + 100 + 50 = R$ 230.00; 2 demandas -> R$ 115.00/demanda
    expect(res.totals.total_minutes).toBe(240);
    expect(res.totals.total_hours).toBe(4);
    expect(res.totals.total_cost).toBe(230);
    expect(res.totals.avg_cost_per_demand).toBe(115);
    expect(res.totals.active_collaborators).toBe(2);
    expect(res.totals.demands_worked_count).toBe(2);

    // Membros (inclui Henrik com 0h no período)
    expect(res.by_member).toHaveLength(3);
    const julia = res.by_member.find(m => m.user_name === 'Júlia Gabrielly')!;
    expect(julia.total_hours).toBe(3); // 180m
    expect(julia.total_cost).toBe(150);
    expect(julia.hourly_rate).toBe(50);
    expect(julia.hours_today).toBe(2);
    expect(julia.hours_week).toBe(8);

    const henrik = res.by_member.find(m => m.user_name === 'Henrik Gois')!;
    expect(henrik.total_hours).toBe(0);
    expect(henrik.total_cost).toBe(0);

    // Semanas ordenadas cronologicamente
    expect(res.by_week).toHaveLength(2);
    expect(res.by_week[0].week_start).toBe('2026-11-09');
    expect(res.by_week[0].total_hours).toBe(3); // 60m + 120m
    expect(res.by_week[0].total_cost).toBe(180); // 80 + 100
    expect(res.by_week[1].week_start).toBe('2026-11-16');
    expect(res.by_week[1].total_hours).toBe(1);

    // Demandas: item-a teve Liz (80) + Júlia (100) = R$ 180.00 e 3h reais vs 2h est (+1h)
    const demandA = res.by_demand.find(d => d.work_item_id === 'item-a')!;
    expect(demandA.actual_hours).toBe(3);
    expect(demandA.estimate_hours).toBe(2);
    expect(demandA.variance_hours).toBe(1);
    expect(demandA.period_cost).toBe(180);
    expect(demandA.total_cost).toBe(180);
    expect(demandA.collaborators).toHaveLength(2);

    // item-b tinha 30m de mês anterior + 60m neste mês = 90m total -> custo proporcional total R$ 75.00
    const demandB = res.by_demand.find(d => d.work_item_id === 'item-b')!;
    expect(demandB.period_hours).toBe(1);
    expect(demandB.period_cost).toBe(50);
    expect(demandB.actual_hours).toBe(1.5);
    expect(demandB.total_cost).toBe(75);
  });

  it('preserva custo operacional para Gestor sem expor taxa-hora salarial individual', () => {
    const res = aggregateTimesheetRows(MOCK_SESSIONS, MOCK_STAFF, 'gestor', {
      includeZeroHourMembers: true,
    });

    expect(res.is_manager).toBe(true);
    expect(res.can_view_salaries).toBe(false);
    expect(res.totals.total_cost).toBe(230);
    expect(res.by_demand[0].total_cost).toBeDefined();
    expect(res.by_member[0].total_cost).toBeDefined();
    expect(res.by_member[0].hourly_rate).toBeUndefined();
    expect(res.by_day[0].sessions[0].hourly_rate).toBeUndefined();
  });

  it('oculta custos financeiros para Colaborador exibindo apenas tempos e sessões', () => {
    const res = aggregateTimesheetRows(
      MOCK_SESSIONS.filter(s => s.user_id === '22222222-2222-4222-8222-222222222222'),
      MOCK_STAFF.filter(m => m.id === '22222222-2222-4222-8222-222222222222'),
      'colaborador',
    );

    expect(res.is_manager).toBe(false);
    expect(res.can_view_salaries).toBe(false);
    expect(res.totals.total_hours).toBe(3);
    expect(res.totals.total_cost).toBeUndefined();
    expect(res.by_member[0].total_cost).toBeUndefined();
    expect(res.by_demand[0].total_cost).toBeUndefined();
    expect(res.by_day[0].total_cost).toBeUndefined();
    expect(res.by_day[0].sessions[0].session_cost).toBeUndefined();
  });
});
