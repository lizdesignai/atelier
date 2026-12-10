import { describe, expect, it } from 'vitest';
import {
  summarizeAcceptanceTelemetry,
  summarizeCalibrationTrend,
  type ForecastSnapshotRecord,
  type GovernanceAuditEventRow,
} from '@/lib/tessera/operationalGovernance';

function makeSnapshot(overrides: Partial<ForecastSnapshotRecord>): ForecastSnapshotRecord {
  return {
    id: 'snap-1',
    snapshot_date: '2026-12-01',
    status: 'published',
    readiness_score: 85,
    train_size: 40,
    test_size: 14,
    model_mae_minutes: 30,
    human_mae_minutes: 45,
    baseline_mae_minutes: 50,
    model_mape_pct: 22,
    p85_coverage_pct: 80,
    risk_brier_score: 0.16,
    should_publish: true,
    gate_reason: 'ok',
    updated_at: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

describe('operational governance telemetry', () => {
  it('returns null acceptance rate and zero counts when there are no audit events', () => {
    const result = summarizeAcceptanceTelemetry([], 60);

    expect(result).toEqual({
      window_days: 60,
      accepted_count: 0,
      rejected_count: 0,
      total_decisions: 0,
      acceptance_rate_pct: null,
      nudges_sent_count: 0,
      top_rejection_reasons: [],
    });
  });

  it('aggregates accepted, rejected, nudges and normalized rejection reasons at studio level', () => {
    const events: GovernanceAuditEventRow[] = [
      { entity_type: 'operational_recommendation', action: 'accepted', created_at: '2026-12-05T10:00:00Z' },
      { entity_type: 'operational_recommendation', action: 'accepted', created_at: '2026-12-05T11:00:00Z' },
      { entity_type: 'operational_recommendation', action: 'accepted', created_at: '2026-12-05T12:00:00Z' },
      {
        entity_type: 'operational_recommendation',
        action: 'rejected',
        changes: { reason: 'Carga em outro cliente' },
        created_at: '2026-12-05T13:00:00Z',
      },
      {
        entity_type: 'operational_recommendation',
        action: 'rejected',
        changes: { reason: '  carga   em outro cliente  ' },
        created_at: '2026-12-05T14:00:00Z',
      },
      {
        entity_type: 'operational_recommendation',
        action: 'rejected',
        changes: { reason: 'Falta contexto técnico' },
        created_at: '2026-12-05T15:00:00Z',
      },
      { entity_type: 'operational_nudge', action: 'nudge_sent', created_at: '2026-12-05T16:00:00Z' },
      { entity_type: 'operational_nudge', action: 'nudge_sent', created_at: '2026-12-05T17:00:00Z' },
    ];

    const result = summarizeAcceptanceTelemetry(events, 60);

    expect(result.accepted_count).toBe(3);
    expect(result.rejected_count).toBe(3);
    expect(result.total_decisions).toBe(6);
    expect(result.acceptance_rate_pct).toBe(50);
    expect(result.nudges_sent_count).toBe(2);
    expect(result.top_rejection_reasons).toEqual([
      { reason: 'Carga em outro cliente', count: 2 },
      { reason: 'Falta contexto técnico', count: 1 },
    ]);
  });

  it('summarizes calibration trends across empty, single, improving, worsening and stable snapshots', () => {
    expect(summarizeCalibrationTrend([]).trend_label).toBe('Coletando histórico');

    const single = summarizeCalibrationTrend([makeSnapshot({ snapshot_date: '2026-12-01', model_mae_minutes: 32 })]);
    expect(single.trend_label).toBe('Primeiro registro salvo');
    expect(single.mae_delta_minutes).toBeNull();
    expect(single.latest_mae_minutes).toBe(32);

    const improving = summarizeCalibrationTrend([
      makeSnapshot({ snapshot_date: '2026-12-02', model_mae_minutes: 24 }),
      makeSnapshot({ snapshot_date: '2026-12-01', model_mae_minutes: 34 }),
    ]);
    expect(improving.trend_label).toBe('Precisão melhorando');
    expect(improving.mae_delta_minutes).toBe(-10);

    const worsening = summarizeCalibrationTrend([
      makeSnapshot({ snapshot_date: '2026-12-01', model_mae_minutes: 20 }),
      makeSnapshot({ snapshot_date: '2026-12-02', model_mae_minutes: 28 }),
    ]);
    expect(worsening.trend_label).toBe('Atenção: erro subiu');
    expect(worsening.mae_delta_minutes).toBe(8);

    const stable = summarizeCalibrationTrend([
      makeSnapshot({ snapshot_date: '2026-12-01', model_mae_minutes: 25 }),
      makeSnapshot({ snapshot_date: '2026-12-02', model_mae_minutes: 23 }),
    ]);
    expect(stable.trend_label).toBe('Precisão estável');
    expect(stable.mae_delta_minutes).toBe(-2);
    expect(stable.published_days_count).toBe(2);
  });
});
