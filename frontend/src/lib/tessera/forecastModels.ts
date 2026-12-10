import { computePercentiles } from './flowMetrics';
import {
  addBusinessDaysIso,
  computeLeadDays,
  computeWasLate,
  extractRiskVector,
  normalizeCategory,
  priorityNumeric,
  type ActiveItemForecastInput,
  type CategoryBenchmark,
  type DelayRiskPrediction,
  type DurationPrediction,
  type HistoricalWorkSample,
} from './forecastFeatures';
import { WORK_ITEM_TYPE_LABELS, type WorkItemType } from './types';

export interface FittedDurationModel {
  sampleCount: number;
  globalLogMean: number;
  globalMedianMinutes: number;
  globalLeadDaysP50: number;
  globalLeadDaysP85: number;
  meanLogEstimate: number;
  betaEstimate: number;
  conformalQ85: number;
  typeDeltas: Record<string, number>;
  serviceDeltas: Record<string, number>;
  priorityDeltas: Record<string, number>;
  benchmarks: CategoryBenchmark[];
  benchmarkByType: Record<string, CategoryBenchmark>;
}

export interface FittedDelayRiskModel {
  source: 'logistic_calibrated' | 'empirical_rules';
  sampleCount: number;
  weights: number[];
  bias: number;
  means: number[];
  stds: number[];
}

const DAY_MS = 86_400_000;
const roundTo5 = (minutes: number) => Math.max(15, Math.min(2400, Math.round(minutes / 5) * 5));

function recencyWeight(completedAt: string, refDateMs: number): number {
  const ts = Date.parse(completedAt);
  if (!Number.isFinite(ts)) return 0.5;
  const ageDays = Math.max(0, (refDateMs - ts) / DAY_MS);
  return Math.max(0.25, Math.pow(0.5, ageDays / 60));
}

function weightedMean(values: number[], weights: number[]): number {
  let num = 0;
  let den = 0;
  for (let i = 0; i < values.length; i++) {
    num += values[i] * weights[i];
    den += weights[i];
  }
  return den > 0 ? num / den : 0;
}

function fitShrinkageGroupDeltas(
  groups: string[],
  residuals: number[],
  weights: number[],
  shrinkageK = 5,
): Record<string, number> {
  const acc = new Map<string, { sum: number; w: number; count: number }>();
  for (let i = 0; i < groups.length; i++) {
    const key = groups[i];
    const entry = acc.get(key) ?? { sum: 0, w: 0, count: 0 };
    entry.sum += residuals[i] * weights[i];
    entry.w += weights[i];
    entry.count += 1;
    acc.set(key, entry);
  }
  const out: Record<string, number> = {};
  for (const [key, entry] of acc.entries()) {
    if (entry.w <= 0) continue;
    const rawMean = entry.sum / entry.w;
    const shrink = entry.count / (entry.count + shrinkageK);
    out[key] = Math.max(-1.2, Math.min(1.2, rawMean * shrink));
  }
  return out;
}

export function fitDurationModel(
  rawSamples: HistoricalWorkSample[],
  refDate = new Date(),
): FittedDurationModel {
  const samples = rawSamples.filter(
    s => Number.isFinite(s.actual_minutes) && s.actual_minutes >= 5 && s.actual_minutes <= 4800,
  );

  if (samples.length === 0) {
    return {
      sampleCount: 0,
      globalLogMean: Math.log(60),
      globalMedianMinutes: 60,
      globalLeadDaysP50: 2,
      globalLeadDaysP85: 4,
      meanLogEstimate: Math.log(60),
      betaEstimate: 0.5,
      conformalQ85: 0.45,
      typeDeltas: {},
      serviceDeltas: {},
      priorityDeltas: {},
      benchmarks: [],
      benchmarkByType: {},
    };
  }

  const refMs = refDate.getTime();
  const weights = samples.map(s => recencyWeight(s.completed_at, refMs));
  const logActuals = samples.map(s => Math.log(Math.max(5, s.actual_minutes)));
  const globalLogMean = weightedMean(logActuals, weights);

  const estPairs = samples
    .map((s, idx) => ({
      logEst: Math.log(Math.max(5, s.estimate_minutes && s.estimate_minutes > 0 ? s.estimate_minutes : 60)),
      logAct: logActuals[idx],
      w: weights[idx],
      hasEst: Boolean(s.estimate_minutes && s.estimate_minutes > 0),
    }))
    .filter(p => p.hasEst);

  const meanLogEstimate = estPairs.length > 0
    ? weightedMean(estPairs.map(p => p.logEst), estPairs.map(p => p.w))
    : globalLogMean;

  // Regressão Ridge 1D fechada (lambda = 5) relacionando log(estimate) -> log(actual)
  let cov = 0;
  let varX = 5;
  for (const p of estPairs) {
    const dx = p.logEst - meanLogEstimate;
    const dy = p.logAct - globalLogMean;
    cov += p.w * dx * dy;
    varX += p.w * dx * dx;
  }
  const rawSlope = varX > 0 ? cov / varX : 0.45;
  const betaEstimate = Math.max(0.25, Math.min(1.15, rawSlope));

  const baseResiduals = samples.map((s, i) => {
    const logEst = Math.log(Math.max(5, s.estimate_minutes && s.estimate_minutes > 0 ? s.estimate_minutes : Math.exp(meanLogEstimate)));
    return logActuals[i] - (globalLogMean + betaEstimate * (logEst - meanLogEstimate));
  });

  const types = samples.map(s => normalizeCategory(s.type, 'task'));
  const typeDeltas = fitShrinkageGroupDeltas(types, baseResiduals, weights, 5);

  const afterTypeRes = baseResiduals.map((r, i) => r - (typeDeltas[types[i]] ?? 0));
  const services = samples.map(s => normalizeCategory(s.service_type, 'geral'));
  const serviceDeltas = fitShrinkageGroupDeltas(services, afterTypeRes, weights, 6);

  const afterSvcRes = afterTypeRes.map((r, i) => r - (serviceDeltas[services[i]] ?? 0));
  const priorities = samples.map(s => String(priorityNumeric(s.priority)));
  const priorityDeltas = fitShrinkageGroupDeltas(priorities, afterSvcRes, weights, 6);

  const finalResiduals = afterSvcRes.map((r, i) => r - (priorityDeltas[priorities[i]] ?? 0));
  const q85Raw = computePercentiles(finalResiduals.map(r => Math.max(0, r))).p85;
  const conformalQ85 = Math.max(0.15, Math.min(0.95, q85Raw || 0.35));

  const allMinutesStats = computePercentiles(samples.map(s => s.actual_minutes));
  const allLeadStats = computePercentiles(samples.map(s => computeLeadDays(s.created_at, s.completed_at)));

  const groupedByType = new Map<string, HistoricalWorkSample[]>();
  for (const s of samples) {
    const t = normalizeCategory(s.type, 'task');
    const arr = groupedByType.get(t) ?? [];
    arr.push(s);
    groupedByType.set(t, arr);
  }

  const benchmarks: CategoryBenchmark[] = [];
  const benchmarkByType: Record<string, CategoryBenchmark> = {};

  for (const [workType, list] of groupedByType.entries()) {
    const minStats = computePercentiles(list.map(i => i.actual_minutes));
    const leadStats = computePercentiles(list.map(i => computeLeadDays(i.created_at, i.completed_at)));
    const withEst = list.filter(i => i.estimate_minutes && i.estimate_minutes > 0);
    const humanBiasPct = withEst.length >= 3
      ? Math.round(
          (withEst.reduce((acc, i) => acc + (i.actual_minutes - (i.estimate_minutes || 0)) / Math.max(15, i.estimate_minutes || 60), 0)
            / withEst.length) * 100,
        )
      : null;

    const entry: CategoryBenchmark = {
      work_type: workType,
      label: WORK_ITEM_TYPE_LABELS[workType as WorkItemType] || workType,
      sample_size: list.length,
      p50_minutes: roundTo5(minStats.p50),
      p85_minutes: roundTo5(minStats.p85),
      p50_lead_days: Math.max(0.5, Number(leadStats.p50.toFixed(1))),
      p85_lead_days: Math.max(1, Number(leadStats.p85.toFixed(1))),
      human_bias_pct: humanBiasPct,
      confidence: list.length >= 15 ? 'high' : list.length >= 6 ? 'medium' : 'low',
    };
    benchmarks.push(entry);
    benchmarkByType[workType] = entry;
  }

  benchmarks.sort((a, b) => b.sample_size - a.sample_size);

  return {
    sampleCount: samples.length,
    globalLogMean,
    globalMedianMinutes: roundTo5(allMinutesStats.p50),
    globalLeadDaysP50: Math.max(0.5, Number(allLeadStats.p50.toFixed(1))),
    globalLeadDaysP85: Math.max(1, Number(allLeadStats.p85.toFixed(1))),
    meanLogEstimate,
    betaEstimate,
    conformalQ85,
    typeDeltas,
    serviceDeltas,
    priorityDeltas,
    benchmarks,
    benchmarkByType,
  };
}

export function predictDuration(
  model: FittedDurationModel,
  input: Pick<ActiveItemForecastInput, 'type' | 'service_type' | 'priority' | 'estimate_minutes' | 'due_at' | 'internal_due_at' | 'owner_utilization_pct'>,
  now = new Date(),
): DurationPrediction {
  const workType = normalizeCategory(input.type, 'task');
  const service = normalizeCategory(input.service_type, 'geral');
  const prioKey = String(priorityNumeric(input.priority));
  const estMin = input.estimate_minutes && input.estimate_minutes > 0
    ? input.estimate_minutes
    : Math.exp(model.meanLogEstimate);

  const logPred =
    model.globalLogMean
    + model.betaEstimate * (Math.log(Math.max(5, estMin)) - model.meanLogEstimate)
    + (model.typeDeltas[workType] ?? 0)
    + (model.serviceDeltas[service] ?? 0)
    + (model.priorityDeltas[prioKey] ?? 0);

  const p50 = roundTo5(Math.exp(logPred));
  const p85 = Math.max(p50, roundTo5(Math.exp(logPred + model.conformalQ85)));

  const bench = model.benchmarkByType[workType];
  const sampleSize = bench?.sample_size ?? 0;
  const baseLeadP50 = bench && sampleSize >= 4 ? bench.p50_lead_days : model.globalLeadDaysP50;
  const baseLeadP85 = bench && sampleSize >= 4 ? bench.p85_lead_days : model.globalLeadDaysP85;

  const queueFactor = input.owner_utilization_pct > 85 ? 1 + (input.owner_utilization_pct - 85) / 100 : 1;
  const leadP50 = Math.max(0.5, Number((baseLeadP50 * queueFactor).toFixed(1)));
  const leadP85 = Math.max(leadP50, Number((baseLeadP85 * queueFactor).toFixed(1)));

  const confidence: DurationPrediction['confidence'] = sampleSize >= 15 ? 'high' : sampleSize >= 6 ? 'medium' : 'low';
  const label = WORK_ITEM_TYPE_LABELS[workType as WorkItemType] || workType;
  const basisLabel = sampleSize >= 4
    ? `Baseado em ${sampleSize} entregas anteriores de ${label}`
    : `Referência geral do estúdio (${model.sampleCount} entregas analisadas)`;

  const safeDueByHistory = addBusinessDaysIso(now, Math.ceil(leadP85));
  let recommendedInternalDueAt = safeDueByHistory;
  const externalDue = input.due_at || input.internal_due_at;
  if (externalDue && Number.isFinite(Date.parse(externalDue))) {
    const oneDayBefore = new Date(Date.parse(externalDue) - DAY_MS).toISOString();
    if (Date.parse(oneDayBefore) > now.getTime() && Date.parse(oneDayBefore) < Date.parse(safeDueByHistory)) {
      recommendedInternalDueAt = oneDayBefore;
    }
  }

  return {
    predicted_minutes_p50: p50,
    predicted_minutes_p85: p85,
    predicted_lead_days_p50: leadP50,
    predicted_lead_days_p85: leadP85,
    recommended_internal_due_at: recommendedInternalDueAt,
    confidence,
    sample_size: sampleSize,
    basis_label: basisLabel,
  };
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));

export function fitDelayRiskModel(
  samples: HistoricalWorkSample[],
  durationModel: FittedDurationModel,
): FittedDelayRiskModel {
  const labeled: Array<{ vec: number[]; y: number }> = [];
  for (const s of samples) {
    const late = computeWasLate(s.completed_at, s.due_at, s.internal_due_at);
    if (late === null) continue;
    const dueMs = Date.parse(s.internal_due_at || s.due_at || '');
    const createdMs = Date.parse(s.created_at);
    const availableDays = Number.isFinite(dueMs) && Number.isFinite(createdMs) ? Math.max(0.25, (dueMs - createdMs) / DAY_MS) : 3;
    const dur = predictDuration(durationModel, {
      type: s.type,
      service_type: s.service_type,
      priority: s.priority,
      estimate_minutes: s.estimate_minutes,
      due_at: s.due_at,
      internal_due_at: s.internal_due_at,
      owner_utilization_pct: s.owner_utilization_pct ?? 70,
    });
    const slackRatio = (availableDays - dur.predicted_lead_days_p85) / Math.max(1, dur.predicted_lead_days_p85);
    labeled.push({
      vec: extractRiskVector({
        slackRatio,
        utilizationPct: s.owner_utilization_pct ?? 70,
        isBlocked: s.was_blocked,
        isUnassigned: false,
        ageRatio: 0.5,
        priorityWeight: priorityNumeric(s.priority) / 3,
        revisionRounds: s.revision_rounds,
      }),
      y: late ? 1 : 0,
    });
  }

  const positives = labeled.filter(r => r.y === 1).length;
  const negatives = labeled.length - positives;
  if (labeled.length < 20 || positives < 4 || negatives < 4) {
    return {
      source: 'empirical_rules',
      sampleCount: labeled.length,
      weights: [-1.15, 0.75, 1.35, 0.9, 0.6, 0.35, 0.5],
      bias: -0.7,
      means: [0, 0.7, 0, 0, 0.5, 0.33, 0],
      stds: [1, 0.3, 1, 1, 0.5, 0.33, 0.5],
    };
  }

  const dims = labeled[0].vec.length;
  const means = new Array<number>(dims).fill(0);
  const stds = new Array<number>(dims).fill(1);
  for (let j = 0; j < dims; j++) {
    means[j] = labeled.reduce((acc, r) => acc + r.vec[j], 0) / labeled.length;
    const variance = labeled.reduce((acc, r) => acc + (r.vec[j] - means[j]) ** 2, 0) / labeled.length;
    const sd = Math.sqrt(variance);
    stds[j] = sd < 1e-6 ? 1 : sd;
  }

  const weights = new Array<number>(dims).fill(0);
  let bias = Math.log(positives / negatives);
  const lambda = 2.0;
  const lr = 0.25;

  for (let iter = 0; iter < 30; iter++) {
    const gradW = new Array<number>(dims).fill(0);
    let gradB = 0;
    for (const row of labeled) {
      let z = bias;
      for (let j = 0; j < dims; j++) {
        z += weights[j] * ((row.vec[j] - means[j]) / stds[j]);
      }
      const err = sigmoid(z) - row.y;
      gradB += err;
      for (let j = 0; j < dims; j++) {
        gradW[j] += err * ((row.vec[j] - means[j]) / stds[j]);
      }
    }
    bias -= lr * (gradB / labeled.length);
    for (let j = 0; j < dims; j++) {
      weights[j] -= lr * ((gradW[j] + lambda * weights[j]) / labeled.length);
    }
  }

  return { source: 'logistic_calibrated', sampleCount: labeled.length, weights, bias, means, stds };
}

export function predictDelayRisk(
  riskModel: FittedDelayRiskModel,
  durationPred: DurationPrediction,
  input: Pick<ActiveItemForecastInput, 'due_at' | 'internal_due_at' | 'created_at' | 'is_blocked' | 'is_unassigned' | 'owner_utilization_pct' | 'priority' | 'revision_rounds'>,
  now = new Date(),
): DelayRiskPrediction {
  const targetDue = input.internal_due_at || input.due_at;
  const nowMs = now.getTime();
  const dueMs = targetDue ? Date.parse(targetDue) : NaN;
  const createdMs = Date.parse(input.created_at);
  const daysLeft = Number.isFinite(dueMs) ? (dueMs - nowMs) / DAY_MS : durationPred.predicted_lead_days_p85;
  const ageDays = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / DAY_MS) : 0;

  const slackRatio = Number.isFinite(dueMs)
    ? (daysLeft - durationPred.predicted_lead_days_p85) / Math.max(1, durationPred.predicted_lead_days_p85)
    : 0.4;
  const ageRatio = ageDays / Math.max(1, durationPred.predicted_lead_days_p85);

  const vec = extractRiskVector({
    slackRatio,
    utilizationPct: input.owner_utilization_pct,
    isBlocked: input.is_blocked,
    isUnassigned: input.is_unassigned,
    ageRatio,
    priorityWeight: priorityNumeric(input.priority) / 3,
    revisionRounds: input.revision_rounds,
  });

  let z = riskModel.bias;
  for (let j = 0; j < vec.length; j++) {
    z += riskModel.weights[j] * ((vec[j] - riskModel.means[j]) / riskModel.stds[j]);
  }
  const probPct = Math.max(5, Math.min(95, Math.round(sigmoid(z) * 100)));
  const risk_level: DelayRiskPrediction['risk_level'] = probPct >= 65 ? 'high' : probPct >= 35 ? 'medium' : 'low';

  const factors: string[] = [];
  if (Number.isFinite(dueMs) && daysLeft < 0) factors.push('Prazo interno já vencido');
  else if (Number.isFinite(dueMs) && daysLeft < durationPred.predicted_lead_days_p85) {
    factors.push(`Prazo curto frente ao histórico (${durationPred.predicted_lead_days_p85}d seguros)`);
  }
  if (input.is_blocked) factors.push('Demanda atualmente bloqueada');
  if (input.is_unassigned) factors.push('Sem responsável definido');
  if (input.owner_utilization_pct >= 85) factors.push(`Responsável em carga alta (${input.owner_utilization_pct}%)`);
  if (input.revision_rounds >= 2) factors.push(`${input.revision_rounds} rodadas de revisão registradas`);
  if (factors.length === 0) factors.push('Prazo e carga dentro do padrão histórico');

  return {
    delay_probability_pct: probPct,
    risk_level,
    factors: factors.slice(0, 3),
    model_source: riskModel.source,
  };
}
