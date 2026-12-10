import { computeWasLate, type HistoricalWorkSample, type TemporalBacktestReport } from './forecastFeatures';
import { fitDelayRiskModel, fitDurationModel, predictDelayRisk, predictDuration } from './forecastModels';
import { DEFAULT_OPERATIONAL_POLICY, type OperationalPolicy } from './operationalPolicy';

function median(values: number[]): number {
  if (values.length === 0) return 60;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Avaliação temporal estrita (passado -> futuro) sem data leakage:
 * treina exclusivamente nos primeiros 75% das entregas ordenadas por `completed_at`
 * e mede erro real (MAE), cobertura P85 e Brier score nos 25% mais recentes.
 */
export function evaluateTemporalBacktest(
  samples: HistoricalWorkSample[],
  policy: Pick<OperationalPolicy, 'minimum_completed_items_for_prediction'> = DEFAULT_OPERATIONAL_POLICY,
): TemporalBacktestReport {
  const ordered = samples
    .filter(
      s =>
        s.completed_at
        && Number.isFinite(Date.parse(s.completed_at))
        && Number.isFinite(s.actual_minutes)
        && s.actual_minutes >= 5
        && s.actual_minutes <= 4800,
    )
    .sort((a, b) => Date.parse(a.completed_at) - Date.parse(b.completed_at));

  const minRequired = Math.max(20, policy.minimum_completed_items_for_prediction);
  if (ordered.length < minRequired) {
    return {
      evaluated: false,
      train_size: ordered.length,
      test_size: 0,
      model_mae_minutes: null,
      human_mae_minutes: null,
      baseline_mae_minutes: null,
      model_mape_pct: null,
      p85_coverage_pct: null,
      risk_brier_score: null,
      beats_human_estimate: false,
      should_publish: false,
      gate_reason: `Coletando histórico: ${ordered.length} de ${minRequired} entregas concluídas com tempo registrado.`,
    };
  }

  const splitIdx = Math.min(ordered.length - 8, Math.floor(ordered.length * 0.75));
  const train = ordered.slice(0, splitIdx);
  const test = ordered.slice(splitIdx);
  const trainCutoffDate = new Date(train[train.length - 1].completed_at);

  const durationModel = fitDurationModel(train, trainCutoffDate);
  const riskModel = fitDelayRiskModel(train, durationModel);
  const trainMedian = median(train.map(t => t.actual_minutes));

  let modelAeSum = 0;
  let baselineAeSum = 0;
  let apeSum = 0;
  let p85Hits = 0;

  let humanAeSum = 0;
  let humanCount = 0;

  let brierSum = 0;
  let brierCount = 0;

  for (const item of test) {
    const dur = predictDuration(
      durationModel,
      {
        type: item.type,
        service_type: item.service_type,
        priority: item.priority,
        estimate_minutes: item.estimate_minutes,
        due_at: item.due_at,
        internal_due_at: item.internal_due_at,
        owner_utilization_pct: item.owner_utilization_pct ?? 70,
      },
      new Date(item.created_at),
    );

    modelAeSum += Math.abs(dur.predicted_minutes_p50 - item.actual_minutes);
    baselineAeSum += Math.abs(trainMedian - item.actual_minutes);
    apeSum += Math.min(2, Math.abs(dur.predicted_minutes_p50 - item.actual_minutes) / Math.max(15, item.actual_minutes));
    if (item.actual_minutes <= dur.predicted_minutes_p85) p85Hits++;

    if (item.estimate_minutes && item.estimate_minutes > 0) {
      humanAeSum += Math.abs(item.estimate_minutes - item.actual_minutes);
      humanCount++;
    }

    const wasLate = computeWasLate(item.completed_at, item.due_at, item.internal_due_at);
    if (wasLate !== null) {
      const risk = predictDelayRisk(
        riskModel,
        dur,
        {
          due_at: item.due_at,
          internal_due_at: item.internal_due_at,
          created_at: item.created_at,
          is_blocked: item.was_blocked,
          is_unassigned: false,
          owner_utilization_pct: item.owner_utilization_pct ?? 70,
          priority: item.priority,
          revision_rounds: item.revision_rounds,
        },
        new Date(item.created_at),
      );
      const p = risk.delay_probability_pct / 100;
      const y = wasLate ? 1 : 0;
      brierSum += (p - y) ** 2;
      brierCount++;
    }
  }

  const modelMae = Math.round(modelAeSum / test.length);
  const baselineMae = Math.round(baselineAeSum / test.length);
  const humanMae = humanCount >= 5 ? Math.round(humanAeSum / humanCount) : null;
  const mapePct = Math.round((apeSum / test.length) * 100);
  const p85CoveragePct = Math.round((p85Hits / test.length) * 100);
  const brier = brierCount >= 5 ? Number((brierSum / brierCount).toFixed(3)) : null;

  const beatsHuman = humanMae === null || modelMae <= humanMae * 1.05;
  const shouldPublish = test.length >= 8 && p85CoveragePct >= 65 && (beatsHuman || modelMae <= baselineMae);

  const gateReason = shouldPublish
    ? `Validado em ${test.length} entregas recentes: erro médio de ±${modelMae} min e ${p85CoveragePct}% dentro do prazo seguro.`
    : `Aguardando melhor precisão: cobertura de prazo seguro em ${p85CoveragePct}% (mínimo 65%) ou erro acima da estimativa manual.`;

  return {
    evaluated: true,
    train_size: train.length,
    test_size: test.length,
    model_mae_minutes: modelMae,
    human_mae_minutes: humanMae,
    baseline_mae_minutes: baselineMae,
    model_mape_pct: mapePct,
    p85_coverage_pct: p85CoveragePct,
    risk_brier_score: brier,
    beats_human_estimate: beatsHuman,
    should_publish: shouldPublish,
    gate_reason: gateReason,
  };
}
