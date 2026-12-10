import { describe, expect, it } from 'vitest';
import type { HistoricalWorkSample } from '@/lib/tessera/forecastFeatures';
import {
  fitDelayRiskModel,
  fitDurationModel,
  predictDelayRisk,
  predictDuration,
} from '@/lib/tessera/forecastModels';
import { evaluateTemporalBacktest } from '@/lib/tessera/forecastValidation';
import { DEFAULT_OPERATIONAL_POLICY } from '@/lib/tessera/operationalPolicy';

function buildSyntheticHistory(count = 60): HistoricalWorkSample[] {
  const startMs = Date.parse('2026-07-01T12:00:00Z');
  const samples: HistoricalWorkSample[] = [];

  for (let i = 0; i < count; i++) {
    const isVideo = i % 2 === 0;
    const isLateCase = i % 4 === 0;
    const createdMs = startMs + i * 2 * 86_400_000;
    const leadDays = isVideo ? (isLateCase ? 6 : 3) : (isLateCase ? 3 : 1.5);
    const completedMs = createdMs + leadDays * 86_400_000;
    const dueDays = isLateCase ? leadDays - 1 : leadDays + 2;
    const dueMs = createdMs + dueDays * 86_400_000;

    // Estimativa humana fixa otimista (60m) vs duração real distinta por tipo
    const actualMinutes = isVideo ? 230 + (i % 5) * 10 : 40 + (i % 4) * 5;

    samples.push({
      id: `hist-${i}`,
      type: isVideo ? 'video' : 'copy',
      service_type: isVideo ? 'instagram' : 'idv',
      priority: isLateCase ? 'high' : 'medium',
      estimate_minutes: 60,
      actual_minutes: actualMinutes,
      created_at: new Date(createdMs).toISOString(),
      completed_at: new Date(completedMs).toISOString(),
      due_at: new Date(dueMs).toISOString(),
      internal_due_at: new Date(dueMs).toISOString(),
      was_blocked: isLateCase,
      revision_rounds: isLateCase ? 3 : 0,
      owner_utilization_pct: isLateCase ? 92 : 65,
    });
  }

  return samples;
}

describe('phase 3 forecast models & temporal backtest', () => {
  it('learns distinct durations by work type, keeps p85 >= p50, and handles unseen categories safely', () => {
    const samples = buildSyntheticHistory(60);
    const refDate = new Date('2026-12-01T12:00:00Z');
    const model = fitDurationModel(samples, refDate);

    const copyPred = predictDuration(
      model,
      {
        type: 'copy',
        service_type: 'idv',
        priority: 'medium',
        estimate_minutes: 60,
        due_at: null,
        internal_due_at: null,
        owner_utilization_pct: 65,
      },
      refDate,
    );
    const videoPred = predictDuration(
      model,
      {
        type: 'video',
        service_type: 'instagram',
        priority: 'high',
        estimate_minutes: 60,
        due_at: null,
        internal_due_at: null,
        owner_utilization_pct: 65,
      },
      refDate,
    );
    const unknownPred = predictDuration(
      model,
      {
        type: 'categoria_inexistente',
        service_type: 'desconhecido',
        priority: 'medium',
        estimate_minutes: null,
        due_at: null,
        internal_due_at: null,
        owner_utilization_pct: 60,
      },
      refDate,
    );

    expect(videoPred.predicted_minutes_p50).toBeGreaterThan(copyPred.predicted_minutes_p50 * 2);
    expect(copyPred.predicted_minutes_p85).toBeGreaterThanOrEqual(copyPred.predicted_minutes_p50);
    expect(videoPred.predicted_minutes_p85).toBeGreaterThanOrEqual(videoPred.predicted_minutes_p50);
    expect(Number.isFinite(unknownPred.predicted_minutes_p50)).toBe(true);
    expect(Number.isFinite(unknownPred.predicted_minutes_p85)).toBe(true);
  });

  it('assigns higher delay probability to blocked tight-deadline items with clear explanations', () => {
    const samples = buildSyntheticHistory(60);
    const now = new Date('2026-12-01T12:00:00Z');
    const durModel = fitDurationModel(samples, now);
    const riskModel = fitDelayRiskModel(samples, durModel);

    const videoDur = predictDuration(
      durModel,
      {
        type: 'video',
        service_type: 'instagram',
        priority: 'high',
        estimate_minutes: 180,
        due_at: null,
        internal_due_at: null,
        owner_utilization_pct: 92,
      },
      now,
    );

    const risky = predictDelayRisk(
      riskModel,
      videoDur,
      {
        due_at: new Date(now.getTime() + 0.5 * 86_400_000).toISOString(),
        internal_due_at: new Date(now.getTime() + 0.5 * 86_400_000).toISOString(),
        created_at: new Date(now.getTime() - 4 * 86_400_000).toISOString(),
        is_blocked: true,
        is_unassigned: false,
        owner_utilization_pct: 92,
        priority: 'high',
        revision_rounds: 3,
      },
      now,
    );

    const safe = predictDelayRisk(
      riskModel,
      videoDur,
      {
        due_at: new Date(now.getTime() + 14 * 86_400_000).toISOString(),
        internal_due_at: new Date(now.getTime() + 14 * 86_400_000).toISOString(),
        created_at: now.toISOString(),
        is_blocked: false,
        is_unassigned: false,
        owner_utilization_pct: 55,
        priority: 'low',
        revision_rounds: 0,
      },
      now,
    );

    expect(riskModel.source).toBe('logistic_calibrated');
    expect(risky.delay_probability_pct).toBeGreaterThan(safe.delay_probability_pct);
    expect(risky.risk_level).toBe('high');
    expect(safe.risk_level).toBe('low');
    expect(risky.factors.length).toBeGreaterThan(0);
  });

  it('passes strict temporal backtest when beating optimistic human estimates and covering P85', () => {
    const samples = buildSyntheticHistory(60);
    const report = evaluateTemporalBacktest(samples, DEFAULT_OPERATIONAL_POLICY);

    expect(report.evaluated).toBe(true);
    expect(report.train_size).toBe(45);
    expect(report.test_size).toBe(15);
    expect(report.beats_human_estimate).toBe(true);
    expect(report.p85_coverage_pct).toBeGreaterThanOrEqual(65);
    expect(report.should_publish).toBe(true);
  });

  it('blocks publication when historical sample count is below minimum policy threshold', () => {
    const smallSamples = buildSyntheticHistory(18);
    const report = evaluateTemporalBacktest(smallSamples, DEFAULT_OPERATIONAL_POLICY);

    expect(report.evaluated).toBe(false);
    expect(report.should_publish).toBe(false);
  });
});
