import { describe, expect, it } from 'vitest';
import { resolveOperationalPolicy } from '@/lib/tessera/operationalPolicy';
import { evaluateOperationalReadiness } from '@/lib/tessera/operationalReadiness';

describe('operational readiness', () => {
  it('falls back safely when the saved policy is incomplete', () => {
    const policy = resolveOperationalPolicy({ sustainable_utilization_min_pct: 90, sustainable_utilization_max_pct: 20 });
    expect(policy.sustainable_utilization_min_pct).toBe(90);
    expect(policy.sustainable_utilization_max_pct).toBe(90);
    expect(policy.minimum_completed_items_for_prediction).toBe(30);
  });

  it('only enables prediction with sufficient historical labels and calibrated capacity', () => {
    const result = evaluateOperationalReadiness({
      active_items: 20,
      active_without_estimate: 1,
      active_execution_without_owner: 0,
      active_due_without_internal_due: 0,
      blocked_without_reason: 0,
      completed_in_history: 40,
      completed_with_actual_minutes: 36,
      completed_with_estimate: 35,
      internal_members: 4,
      members_without_capacity: 0,
      members_without_skills: 0,
    });

    expect(result.prediction_ready).toBe(true);
    expect(result.level).toBe('ready');
  });

  it('blocks prediction when time tracking coverage is insufficient', () => {
    const result = evaluateOperationalReadiness({
      active_items: 10,
      active_without_estimate: 5,
      active_execution_without_owner: 2,
      active_due_without_internal_due: 2,
      blocked_without_reason: 1,
      completed_in_history: 40,
      completed_with_actual_minutes: 12,
      completed_with_estimate: 38,
      internal_members: 4,
      members_without_capacity: 1,
      members_without_skills: 2,
    });

    expect(result.prediction_ready).toBe(false);
    expect(result.checks.find(check => check.id === 'actual-time')?.status).toBe('blocked');
  });
});
