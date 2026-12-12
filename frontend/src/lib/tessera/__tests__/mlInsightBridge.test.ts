import { describe, expect, it } from 'vitest';
import {
  buildTeamAssistedInsights,
  getItemMlSignal,
  summarizeTypeReferenceRow,
} from '../mlInsightBridge';
import type { OperationalMemberLoad } from '../operationalDesk';
import type { OperationalForecastPayload } from '../operationalForecast';
import { DEFAULT_MEMBER_WORK_PROFILE } from '../workProfile';

describe('tessera/mlInsightBridge', () => {
  it('simplifica Reference Class em 4 colunas tratando ruído sem cronômetro e gerando vereditos corretos', () => {
    const noTimer = summarizeTypeReferenceRow({
      type: 'copy',
      completed_count: 56,
      timed_count: 1,
      avg_estimated_minutes: 71,
      p50_actual_minutes: 1,
      p85_actual_minutes: 1,
      p50_lead_days: 6.6,
      p85_lead_days: 23.5,
    });
    expect(noTimer.executionText).toBe('Sem cronômetro confiável');
    expect(noTimer.verdict).toBe('calibrating');

    const bottleneck = summarizeTypeReferenceRow({
      type: 'design',
      completed_count: 247,
      timed_count: 80,
      avg_estimated_minutes: 66,
      p50_actual_minutes: 13,
      p85_actual_minutes: 30,
      p50_lead_days: 14.2,
      p85_lead_days: 27.3,
    });
    expect(bottleneck.verdict).toBe('queue_bottleneck');
    expect(bottleneck.verdictLabel).toBe('Gargalo de fila');

    const overestimated = summarizeTypeReferenceRow({
      type: 'setup',
      completed_count: 246,
      timed_count: 60,
      avg_estimated_minutes: 60,
      p50_actual_minutes: 17,
      p85_actual_minutes: 35,
      p50_lead_days: 2.6,
      p85_lead_days: 6.4,
    });
    expect(overestimated.verdict).toBe('overestimated');

    const underestimated = summarizeTypeReferenceRow({
      type: 'video',
      completed_count: 20,
      timed_count: 10,
      avg_estimated_minutes: 30,
      p50_actual_minutes: 75,
      p85_actual_minutes: 110,
      p50_lead_days: 4.5,
      p85_lead_days: 7.0,
    });
    expect(underestimated.verdict).toBe('underestimated');
  });

  it('extrai badge ML de item e gera insights assistidos para equipe', () => {
    const forecast = {
      status: 'published',
      status_message: 'Modelo calibrado',
      readiness: { score: 88, prediction_ready: true, checks: [] },
      backtest: {
        evaluated: true,
        train_size: 40,
        test_size: 12,
        model_mae_minutes: 14,
        human_mae_minutes: 25,
        baseline_mae_minutes: 28,
        model_mape_pct: 18,
        p85_coverage_pct: 84,
        risk_brier_score: 0.14,
        beats_human_estimate: true,
        should_publish: true,
        gate_reason: 'ok',
      },
      category_benchmarks: [],
      item_forecasts: [
        {
          work_item_id: 'w1',
          title: 'Carrossel 1',
          project_id: 'p1',
          project_title: 'Cliente A',
          owner_name: 'Maria',
          due_at: '2026-12-20T12:00:00Z',
          duration: {
            predicted_minutes_p50: 45,
            predicted_minutes_p85: 70,
            predicted_lead_days_p50: 3,
            predicted_lead_days_p85: 6,
            recommended_internal_due_at: null,
            confidence: 'high',
            sample_size: 40,
            basis_label: 'Base histórica',
          },
          risk: {
            delay_probability_pct: 78,
            risk_level: 'high',
            factors: ['Carga alta da responsável'],
            model_source: 'logistic_calibrated',
          },
        },
      ],
      generated_at: '2026-12-12T00:00:00Z',
    } as unknown as OperationalForecastPayload;

    const signal = getItemMlSignal('w1', forecast);
    expect(signal).toMatchObject({ riskPct: 78, riskLevel: 'high', predictedMinutes: 45 });
    expect(signal?.label).toBe('Risco 78% · ~45m');

    const team: OperationalMemberLoad[] = [
      {
        id: 'm1', name: 'Maria', role: 'colaborador', cargo: null, avatar_url: null,
        skills: [], weekly_capacity_hours: 30, deadline_buffer_days: 0, planned_minutes: 1700,
        utilization_pct: 94, active_wip: 4, max_wip: 3, open_items_count: 6, overdue_items_count: 1,
        is_absent_today: false, absence_label: null, work_profile: DEFAULT_MEMBER_WORK_PROFILE,
        assigned_projects: [], assigned_clients: [],
      },
      {
        id: 'm2', name: 'João', role: 'colaborador', cargo: null, avatar_url: null,
        skills: [], weekly_capacity_hours: 30, deadline_buffer_days: 0, planned_minutes: 600,
        utilization_pct: 33, active_wip: 1, max_wip: 3, open_items_count: 2, overdue_items_count: 0,
        is_absent_today: false, absence_label: null, work_profile: DEFAULT_MEMBER_WORK_PROFILE,
        assigned_projects: [], assigned_clients: [],
      },
    ];

    const insights = buildTeamAssistedInsights(team, forecast, 85);
    expect(insights.length).toBe(3);
    expect(insights[0].title).toContain('Maria');
    expect(insights[1].title).toContain('João');
  });
});
