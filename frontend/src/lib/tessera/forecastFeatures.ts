/**
 * Contratos e extração determinística de features para previsão de duração e risco de atraso.
 * Módulo puro sem acesso a banco ou efeitos colaterais (paridade treino ↔ inferência).
 */

export interface HistoricalWorkSample {
  id: string;
  type: string;
  service_type: string;
  priority: string;
  estimate_minutes: number | null;
  actual_minutes: number;
  created_at: string;
  completed_at: string;
  due_at: string | null;
  internal_due_at: string | null;
  was_blocked: boolean;
  revision_rounds: number;
  owner_utilization_pct?: number;
}

export interface ActiveItemForecastInput {
  id: string;
  title: string;
  type: string;
  service_type: string;
  project_id: string | null;
  project_title: string;
  priority: string;
  status_id: string;
  estimate_minutes: number | null;
  created_at: string;
  due_at: string | null;
  internal_due_at: string | null;
  is_blocked: boolean;
  is_unassigned: boolean;
  revision_rounds: number;
  owner_name: string | null;
  owner_utilization_pct: number;
}

export interface DurationPrediction {
  predicted_minutes_p50: number;
  predicted_minutes_p85: number;
  predicted_lead_days_p50: number;
  predicted_lead_days_p85: number;
  recommended_internal_due_at: string | null;
  confidence: 'high' | 'medium' | 'low';
  sample_size: number;
  basis_label: string;
}

export interface DelayRiskPrediction {
  delay_probability_pct: number;
  risk_level: 'low' | 'medium' | 'high';
  factors: string[];
  model_source: 'logistic_calibrated' | 'empirical_rules';
}

export interface ItemForecastEntry {
  work_item_id: string;
  title: string;
  project_id: string | null;
  project_title: string;
  owner_name: string | null;
  due_at: string | null;
  duration: DurationPrediction;
  risk: DelayRiskPrediction;
}

export interface CategoryBenchmark {
  work_type: string;
  label: string;
  sample_size: number;
  p50_minutes: number;
  p85_minutes: number;
  p50_lead_days: number;
  p85_lead_days: number;
  human_bias_pct: number | null;
  confidence: 'high' | 'medium' | 'low';
}

export interface TemporalBacktestReport {
  evaluated: boolean;
  train_size: number;
  test_size: number;
  model_mae_minutes: number | null;
  human_mae_minutes: number | null;
  baseline_mae_minutes: number | null;
  model_mape_pct: number | null;
  p85_coverage_pct: number | null;
  risk_brier_score: number | null;
  beats_human_estimate: boolean;
  should_publish: boolean;
  gate_reason: string;
}

const DAY_MS = 86_400_000;

export function normalizeCategory(raw: unknown, fallback = 'task'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().toLowerCase();
  return cleaned || fallback;
}

export function priorityNumeric(priority: string): number {
  switch ((priority || '').toLowerCase()) {
    case 'low':
      return 0;
    case 'high':
      return 2;
    case 'urgent':
      return 3;
    default:
      return 1;
  }
}

export function computeLeadDays(createdAt: string, completedAt: string): number {
  const start = Date.parse(createdAt);
  const end = Date.parse(completedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  const days = (end - start) / DAY_MS;
  return Math.max(0.25, Math.min(120, Number(days.toFixed(2))));
}

export function computeWasLate(
  completedAt: string,
  dueAt: string | null,
  internalDueAt: string | null,
): boolean | null {
  const targetIso = internalDueAt || dueAt;
  if (!targetIso) return null;
  const doneMs = Date.parse(completedAt);
  const dueMs = Date.parse(targetIso);
  if (!Number.isFinite(doneMs) || !Number.isFinite(dueMs)) return null;
  return doneMs > dueMs;
}

export function addBusinessDaysIso(fromDate: Date, businessDays: number): string {
  const cursor = new Date(fromDate.getTime());
  let remaining = Math.max(0, Math.round(businessDays));
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) remaining--;
  }
  return cursor.toISOString();
}

export function extractRiskVector(input: {
  slackRatio: number;
  utilizationPct: number;
  isBlocked: boolean;
  isUnassigned: boolean;
  ageRatio: number;
  priorityWeight: number;
  revisionRounds: number;
}): number[] {
  return [
    Math.max(-2, Math.min(2, input.slackRatio)),
    Math.max(0, Math.min(2, input.utilizationPct / 100)),
    input.isBlocked ? 1 : 0,
    input.isUnassigned ? 1 : 0,
    Math.max(0, Math.min(3, input.ageRatio)),
    Math.max(0, Math.min(1, input.priorityWeight)),
    Math.max(0, Math.min(2, input.revisionRounds / 3)),
  ];
}
