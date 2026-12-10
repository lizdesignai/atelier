/**
 * Contrato versionado das regras operacionais do Tessera.
 *
 * Esta política não altera demandas automaticamente. Ela torna explícitos os
 * limites que sustentam as leituras de capacidade, risco e qualidade de dados.
 */
export const OPERATIONAL_POLICY_VERSION = '1.0';

export interface OperationalPolicy {
  version: string;
  daily_capacity_hours: number;
  capacity_warning_pct: number;
  sustainable_utilization_min_pct: number;
  sustainable_utilization_max_pct: number;
  burnout_utilization_pct: number;
  minimum_completed_items_for_prediction: number;
  prediction_history_days: number;
  max_wip_per_member: number;
  blocked_alert_days: number;
  review_alert_days: number;
  client_approval_alert_days: number;
  rejection_cooldown_days: number;
}

export const DEFAULT_OPERATIONAL_POLICY: OperationalPolicy = {
  version: OPERATIONAL_POLICY_VERSION,
  daily_capacity_hours: 6,
  capacity_warning_pct: 85,
  sustainable_utilization_min_pct: 60,
  sustainable_utilization_max_pct: 75,
  burnout_utilization_pct: 85,
  minimum_completed_items_for_prediction: 30,
  prediction_history_days: 90,
  max_wip_per_member: 3,
  blocked_alert_days: 2,
  review_alert_days: 2,
  client_approval_alert_days: 3,
  rejection_cooldown_days: 7,
};

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

/** Resolve dados legados ou parciais sem permitir que configuração inválida quebre a operação. */
export function resolveOperationalPolicy(raw: unknown): OperationalPolicy {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};

  const sustainableMin = boundedNumber(
    value.sustainable_utilization_min_pct,
    DEFAULT_OPERATIONAL_POLICY.sustainable_utilization_min_pct,
    0,
    100,
  );
  const sustainableMax = Math.max(
    sustainableMin,
    boundedNumber(
      value.sustainable_utilization_max_pct,
      DEFAULT_OPERATIONAL_POLICY.sustainable_utilization_max_pct,
      sustainableMin,
      100,
    ),
  );

  return {
    version: typeof value.version === 'string' && value.version.trim()
      ? value.version.trim().slice(0, 20)
      : OPERATIONAL_POLICY_VERSION,
    daily_capacity_hours: boundedNumber(value.daily_capacity_hours, DEFAULT_OPERATIONAL_POLICY.daily_capacity_hours, 1, 12),
    capacity_warning_pct: boundedNumber(value.capacity_warning_pct, DEFAULT_OPERATIONAL_POLICY.capacity_warning_pct, 1, 200),
    sustainable_utilization_min_pct: sustainableMin,
    sustainable_utilization_max_pct: sustainableMax,
    burnout_utilization_pct: boundedNumber(value.burnout_utilization_pct, DEFAULT_OPERATIONAL_POLICY.burnout_utilization_pct, sustainableMax, 200),
    minimum_completed_items_for_prediction: Math.round(boundedNumber(
      value.minimum_completed_items_for_prediction,
      DEFAULT_OPERATIONAL_POLICY.minimum_completed_items_for_prediction,
      10,
      1000,
    )),
    prediction_history_days: Math.round(boundedNumber(
      value.prediction_history_days,
      DEFAULT_OPERATIONAL_POLICY.prediction_history_days,
      30,
      730,
    )),
    max_wip_per_member: Math.round(boundedNumber(
      value.max_wip_per_member,
      DEFAULT_OPERATIONAL_POLICY.max_wip_per_member,
      1,
      10,
    )),
    blocked_alert_days: Math.round(boundedNumber(
      value.blocked_alert_days,
      DEFAULT_OPERATIONAL_POLICY.blocked_alert_days,
      1,
      30,
    )),
    review_alert_days: Math.round(boundedNumber(
      value.review_alert_days,
      DEFAULT_OPERATIONAL_POLICY.review_alert_days,
      1,
      30,
    )),
    client_approval_alert_days: Math.round(boundedNumber(
      value.client_approval_alert_days,
      DEFAULT_OPERATIONAL_POLICY.client_approval_alert_days,
      1,
      30,
    )),
    rejection_cooldown_days: Math.round(boundedNumber(
      value.rejection_cooldown_days,
      DEFAULT_OPERATIONAL_POLICY.rejection_cooldown_days,
      1,
      60,
    )),
  };
}
